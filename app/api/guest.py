"""Routes for a reviewer with no account (DONE steps 14 and 15). The link code and the password open a guest session
(cookie `gid`, a random token that scripts cannot read; the database holds only its hash). From then on the database
functions of the `r_guest` role decide what shows: the shortlisted people of the link's job at the link's level, and
nothing above it. Wrong password five times locks the link; it ends at 72 hours; the recruiter can take it back. Every
refusal is one stored event (`link.refused`) and one plain message.
"""

from __future__ import annotations

import secrets
import threading
import time
from collections import defaultdict, deque
from typing import Any

import psycopg
from fastapi import APIRouter, Depends, Request, Response
from pydantic import BaseModel

from app.api.errors import ApiError
from app.api.session import token_hash
from app.core import db, pageview
from app.core.ops import share as ops

router = APIRouter()


class OpenIn(BaseModel):
    code: str | None = None
    password: str | None = None


class AnswerIn(BaseModel):
    value: Any = None
    comment: Any = None


COOKIE = "gid"
NIL = "00000000-0000-0000-0000-000000000000"
OPENS_PER_MINUTE = 60  # per visitor address, per api process: stops a flood of guesses at unknown codes
WRONG_CODES_MAX = 20  # per visitor address: unknown codes tried in WRONG_CODES_WINDOW seconds (security design, logged)
WRONG_CODES_WINDOW = 600
HASHES_AT_ONCE = 1  # per api process; the api runs 2 processes, so at most 2 hashes (16 MiB each) at once in all
_hashing = threading.BoundedSemaphore(HASHES_AT_ONCE)
_lock = threading.Lock()

REFUSED = {
    "wrong": "The link or the password is wrong. Check both and try again.",
    "unknown": "The link or the password is wrong. Check both and try again.",
    "locked": "This link is locked after too many wrong passwords. Ask the sender for a new one.",
    "ended": "This link has ended. Ask the sender for a new one.",
    "taken_back": "The sender took this link back. Ask them for a new one.",
}
# `reason` is a code for the screen, no more than the page already says: a wrong password and a code that does not
# exist are the same `wrong`, so a guesser learns nothing from it.
REASONS = {"wrong": "wrong", "unknown": "wrong", "locked": "locked", "ended": "ended", "taken_back": "taken_back"}
SESSION_ENDED = ApiError(
    403,
    "link_refused",
    "This page has ended. Open the link again with its password.",
    extra={"reason": "session_ended"},
)
_recent: dict[str, deque] = defaultdict(deque)
_wrong: dict[str, deque] = defaultdict(deque)


def _refused(state: str) -> ApiError:
    return ApiError(
        403, "link_refused", REFUSED.get(state) or REFUSED["wrong"], extra={"reason": REASONS.get(state, "wrong")}
    )


def _visitor(request: Request) -> str:
    return request.headers.get("cf-connecting-ip") or (request.client.host if request.client else "?")


def _throttle(request: Request) -> None:
    who, now = _visitor(request), time.monotonic()
    with _lock:
        q, w = _recent[who], _wrong[who]
        while q and now - q[0] > 60:
            q.popleft()
        while w and now - w[0] > WRONG_CODES_WINDOW:
            w.popleft()
        if len(w) >= WRONG_CODES_MAX:
            raise ApiError(
                429,
                "slow_down",
                "Too many wrong links from this address. Wait 10 minutes and try again.",
                headers={"Retry-After": str(WRONG_CODES_WINDOW)},
            )
        if len(q) >= OPENS_PER_MINUTE:
            raise ApiError(
                429,
                "slow_down",
                "Too many tries from this address. Wait a minute and try again.",
                headers={"Retry-After": "60"},
            )
        q.append(now)
        if len(_recent) > 5000:  # forget addresses that have been quiet
            for k in [k for k, v in _recent.items() if not v or now - v[-1] > 60]:
                _recent.pop(k, None)
        if len(_wrong) > 5000:
            for k in [k for k, v in _wrong.items() if not v or now - v[-1] > WRONG_CODES_WINDOW]:
                _wrong.pop(k, None)


def _wrong_code(request: Request) -> None:
    with _lock:
        _wrong[_visitor(request)].append(time.monotonic())


def _secure(request: Request) -> bool:
    return request.url.hostname not in ("localhost", "127.0.0.1")


@router.post("/api/guest/open", status_code=204)
def open_link(body: OpenIn, request: Request, response: Response):
    code, password = str(body.code or "").strip(), str(body.password or "")
    if not code or not password:
        raise ApiError(422, "bad_request", "Type the password you were sent.", "password")
    if len(code) > 64 or len(password) > 128:
        raise _refused("wrong")
    _throttle(request)
    token = secrets.token_urlsafe(32)
    with db.tx("r_gate") as cur:
        cur.execute("select * from link_gate(%s)", (ops.code_hash(code),))
        gate = cur.fetchone()
    if not _hashing.acquire(blocking=False):  # never wait: a full gate answers at once and keeps the api alive
        raise ApiError(
            429,
            "slow_down",
            "Too many people are opening links just now. Wait a few seconds and try again.",
            headers={"Retry-After": "5"},
        )
    try:
        if gate:
            ok, link_id = ops.pw_ok(password, gate["pw_salt"], gate["pw_hash"]), gate["link_id"]
        else:
            ops.pw_hash(password, "00" * 16)  # the same time for a code that does not exist
            ok, link_id = False, NIL
    finally:
        _hashing.release()
    if not gate:
        _wrong_code(request)
    with db.tx("r_gate") as cur:
        cur.execute("select link_result(%s::uuid, %s, %s) as r", (link_id, ok, token_hash(token)))
        res = cur.fetchone()["r"]
    if res != "opened":
        raise _refused(res)
    response.set_cookie(
        COOKIE, token, httponly=True, secure=_secure(request), samesite="strict", path="/", max_age=24 * 3600
    )
    response.status_code = 204
    return None


def guest(request: Request) -> str:
    """The link of this guest session, or a refusal in plain words."""
    token = request.cookies.get(COOKIE)
    if not token:
        raise SESSION_ENDED
    with db.tx("r_gate") as cur:
        cur.execute("select * from guest_session_get(%s)", (token_hash(token),))
        row = cur.fetchone()
    if not row or not row.get("link_id"):
        raise SESSION_ENDED
    if row["state"] != "live":
        raise _refused(row["state"])
    return str(row["link_id"])


def _tx(link_id: str):
    return db.tx("r_guest", link_id=link_id)


def _guarded(fn):
    """Run fn(cur) as the guest. The database refuses a link that stopped being live since the session began."""

    def run(link_id: str):
        try:
            with _tx(link_id) as cur:
                return fn(cur)
        except psycopg.errors.InsufficientPrivilege as e:
            msg = str(e)
            state = next((s for s in ("locked", "ended", "taken_back") if f"link_{s}" in msg), None)
            if "link_level_refused" in msg:
                raise ApiError(403, "level_not_offered", "This level is not offered any more. Ask the sender.")
            raise _refused(state) if state else SESSION_ENDED

    return run


@router.get("/api/guest/shortlist")
def shortlist(link_id: str = Depends(guest)):
    def read(cur):
        cur.execute("select * from guest_info()")
        info = cur.fetchone()
        cur.execute("select * from guest_shortlist()")
        return info, cur.fetchall()

    info, rows = _guarded(read)(link_id)
    brand = info["brand"] if isinstance(info["brand"], dict) else {}
    return {
        "job": {"title": info["job_title"]},
        "level": info["level"],
        "ends_at": info["ends_at"],
        "client": {"name": info["client_name"], "accent": brand.get("accent"), "logo": brand.get("logo")},
        "reviewer": {"label": info["reviewer_label"]},
        "items": [
            {"token": r["token"], "label": r["label"], "card": r["card"], "counts": r["counts"], "answer": r["answer"]}
            for r in rows
        ],
        "total": len(rows),
        "answered": sum(1 for r in rows if r["answer"]),
    }


@router.get("/api/guest/people/{token}")
def person(token: str, link_id: str = Depends(guest)):
    def read(cur):
        cur.execute("select * from guest_person(%s)", (token[:64],))
        row = cur.fetchone()
        cur.execute("select page, state from guest_pages(%s)", (token[:64],))  # round 004: the CV's pages
        return row, [{"page": p["page"], "state": p["state"]} for p in cur.fetchall()]

    r, pages = _guarded(read)(link_id)
    return {
        "pages": pages,
        "token": r["token"],
        "label": r["label"],
        "card": r["card"],
        "body": r["body"],
        "results": r["results"],
        "counts": r["counts"],
        "answer": r["answer"],
        "comment": r["comment"],
    }


@router.post("/api/guest/people/{token}/answer", status_code=201)
def answer(token: str, body: AnswerIn, link_id: str = Depends(guest)):
    value = body.value
    comment = str(body.comment or "").strip()
    if value not in ("yes", "hold", "no"):
        raise ApiError(422, "bad_request", "Answer yes, hold or no.", "value")
    if len(comment) > ops.COMMENT_MAX:
        raise ApiError(422, "bad_request", "The comment is over 2,000 characters. Shorten it.", "comment")

    def write(cur):
        cur.execute("select guest_answer(%s, %s, %s)", (token[:64], value, comment or None))

    try:
        _guarded(write)(link_id)
    except psycopg.errors.UniqueViolation:
        raise ApiError(409, "already_answered", "This person was already answered. The first answer stands.")
    return {"token": token, "answer": value}


@router.get("/api/guest/people/{token}/pages/{n}")
def page(token: str, n: int, link_id: str = Depends(guest)):
    """Round 004: one page of the person's CV at the link's level, identity hidden in place. Made when the views were
    made and checked then (app/core/pageview.py); a page that did not pass is never stored, so never sent."""

    if n < 1 or n > 1000:
        raise ApiError(404, "not_found", "Nothing found. Check the search, or go back to the list.")

    def read(cur):
        cur.execute("select state, png from guest_page(%s, %s)", (token[:64], n))
        return cur.fetchone()

    r = _guarded(read)(link_id)
    if not r:
        raise ApiError(404, "not_found", "Nothing found. Check the search, or go back to the list.")
    if r["state"] == "pending":
        raise ApiError(
            409, "page_pending", "This page is being prepared. Try again in a moment.", headers={"Retry-After": "3"}
        )
    png = bytes(r["png"]) if r["state"] == "ready" and r["png"] else b""
    if not png.startswith(b"\x89PNG\r\n\x1a\n"):  # bytes only for a ready page that is a PNG
        raise ApiError(403, "page_withheld", "This page cannot be shown with identity hidden. Read the text below.")
    return Response(png, media_type="image/png", headers=pageview.PNG_HEADERS)


@router.get("/api/guest/people/{token}/original")
def original(token: str, link_id: str = Depends(guest)):
    raise ApiError(403, "level_not_offered", "The original CV is not offered on this link.")
