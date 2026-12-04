"""Mock sign-in and our own sessions (decision 007; api.md "Session").

The sign-in mock says who a user is. The database functions session_start / session_get / session_end
(run as r_gate) hold the session rows; the cookie `sid` holds a random token, the database only its hash.
"""
from __future__ import annotations

import hashlib
import re
import secrets

import httpx
import psycopg
from fastapi import APIRouter, Depends, Request, Response

from app.api.errors import NOT_FOUND, NOT_SIGNED_IN, ApiError
from app.core import config, db, limits, modules, words

router = APIRouter()
COOKIE = "sid"
BOX = "box"
BOX_RE = re.compile(r"^[0-9a-f]{32}$")
SIGNIN_DOWN = ApiError(503, "outside_system_down", "Sign-in is not answering. Try again in a minute.")
NOT_READY = ApiError(503, "not_ready", "The database is not ready yet. Try again in a minute.")


def token_hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def _secure(request: Request) -> bool:
    return request.url.hostname not in ("localhost", "127.0.0.1")


def _mock(method: str, path: str, **kw) -> httpx.Response:
    try:
        r = httpx.request(method, f"{config.MOCKS_URL}{path}", timeout=8, **kw)
    except httpx.HTTPError:
        raise SIGNIN_DOWN
    if r.status_code >= 500:
        raise SIGNIN_DOWN
    return r


def facts_for(token: str, renew: bool = True) -> dict:
    """The facts of a live session, or 401. session_get ends an idle session itself."""
    try:
        with db.tx("r_gate") as cur:
            cur.execute("select * from session_get(%s, %s)", (token_hash(token), renew))
            row = cur.fetchone()
    except (psycopg.errors.UndefinedFunction, psycopg.errors.InvalidParameterValue, psycopg.OperationalError):
        raise NOT_READY  # no schema yet (no role, no function) or the database is down
    if not row or not row.get("user_id"):
        raise NOT_SIGNED_IN
    return row


def current(request: Request) -> dict:
    token = request.cookies.get(COOKIE)
    if not token:
        raise NOT_SIGNED_IN
    # A background poll (X-Background: 1) does not keep an idle session alive.
    return facts_for(token, renew=request.headers.get("x-background") != "1")


def user_tx(facts: dict):
    """A transaction as r_user with this session's facts."""
    return db.tx("r_user", client_id=facts.get("client_id"), user_id=facts.get("user_id"), role=facts.get("role"),
                 unit_ids=facts.get("unit_ids"), pay_rank=facts.get("pay_rank"))


def session_body(facts: dict) -> dict:
    """The Session shape of api.md, read as the user. Every word for a unit comes from the client's settings."""
    with user_tx(facts) as cur:
        cur.execute("select code, name, role, coalesce(title, '') as title from users where id = %s",
                    (facts["user_id"],))
        user = cur.fetchone()
        cur.execute("select code, name from clients where id = %s", (facts["client_id"],))
        client = cur.fetchone() or {}
        cur.execute("select key, value from settings where client_id = %s", (facts["client_id"],))
        settings = {r["key"]: r["value"] for r in cur.fetchall()}
        cur.execute("select id, name, kind, parent_id from units where id = any(%s::uuid[]) order by name",
                    (list(facts.get("unit_ids") or []),))
        raw_kinds = settings.get("unit_kinds")
        kinds: list[dict] = [k for k in raw_kinds if isinstance(k, dict)] if isinstance(raw_kinds, list) else []
        order = {k.get("kind"): i for i, k in enumerate(kinds)}
        units = sorted(({**u, "kind_label": words.label(kinds, u["kind"]),
                         "kind_label_plural": words.label(kinds, u["kind"], True)} for u in cur.fetchall()),
                       key=lambda u: (order.get(u["kind"], 999), u["name"]))
        cur.execute("select code from pay_bands where rank <= %s order by rank desc limit 1", (facts.get("pay_rank") or 0,))
        pay = cur.fetchone()
        ui = modules.ui_of(cur, facts)
    raw_ref, raw_conn = settings.get("job_ref"), settings.get("connectors")
    ref: dict | None = raw_ref if isinstance(raw_ref, dict) else None
    connectors: dict = raw_conn if isinstance(raw_conn, dict) else {}
    return {
        "user": user,
        "client": {**client, "next_stage_label": settings.get("next_stage_label"),
                   "link_levels": settings.get("link_levels_offered") or [],
                   # data from the client's settings row `brand`
                   "accent": (settings.get("brand") or {}).get("accent"),
                   "logo": (settings.get("brand") or {}).get("logo"),
                   # the job's id in the client's own system: its label, whether a job needs one, and whether
                   # GET /api/job-refs has a list to pick from. None: the client keeps no such id
                   "job_ref": ({"label": ref.get("label"), "required": bool(ref.get("required")),
                                "lookup": "job_refs" in connectors} if ref else None),
                   "unit_kinds": kinds, "ui": ui,
                   # the one source of the upload numbers: the screens word "10 MB a CV" from these
                   "upload_limits": limits.upload_limits_of(settings.get("upload_limits")),
                   "link_limits": limits.link_limits()},
        "units": units,
        "pay_top": pay["code"] if pay else None,
        "idle_minutes": settings.get("session_idle_minutes"),
    }


def can_line(u: dict) -> str:
    """One plain line of what data a user sees, built from the user's rows and the client's own unit words.
    Every user may take every action (DONE default 68); only the data differs."""
    kinds = u.get("units") or []
    if u["unit_count"] and u["unit_count"] >= u["client_unit_count"]:
        sees = "Sees " + words.join([f"all {k['count']} {k['kind_label_plural'] if k['count'] != 1 else k['kind_label']}"
                                     for k in kinds])
    elif u["unit_names"]:
        sees = "Sees only " + words.join(list(u["unit_names"]))
    elif kinds:
        sees = "Sees " + words.join([f"{k['count']} {k['kind_label_plural'] if k['count'] != 1 else k['kind_label']}"
                                     for k in kinds])
    else:
        sees = "Sees no unit yet"
    if u["pay_max"]:
        sees += (", at every pay band." if u["pay_top"] == u["pay_max"]
                 else f". Cannot see pay above {u['pay_top'] or 'any band'}.")
    else:
        sees += "."
    return sees


@router.get("/api/session/users")
def users():
    """The sign-in page: one user per client (the one the client's setting `sign_in_user` names), with what that
    user sees. Each is `primary`. Only users the sign-in mock knows are listed."""
    r = _mock("GET", "/mock/idp/users")
    known = {u.get("code") for u in (r.json().get("items") or [])}
    try:
        with db.tx("r_gate") as cur:
            cur.execute("select * from session_users()")
            rows = cur.fetchall()
    except (psycopg.errors.UndefinedFunction, psycopg.OperationalError):
        raise NOT_READY
    items = [{"code": u["code"], "name": u["name"], "role": u["role"], "title": u["title"],
              "client": {"code": u["client_code"], "name": u["client_name"],
                         "accent": (u["brand"] or {}).get("accent"), "logo": (u["brand"] or {}).get("logo")},
              "units": u["units"] or [], "unit_count": u["unit_count"],
              "primary": True, "can": can_line(u)}
             for u in rows if u["code"] in known]
    return {"items": items, "total": len(items)}


@router.post("/api/session")
def sign_in(body: dict, request: Request, response: Response):
    code = body.get("user_code")
    if not isinstance(code, str) or not code:
        raise ApiError(422, "bad_request", "Pick a user to sign in as.", "user_code")
    r = _mock("POST", "/mock/idp/assert", json={"user_code": code})
    if r.status_code == 404:
        raise NOT_FOUND
    token = secrets.token_urlsafe(32)
    try:
        with db.tx("r_gate") as cur:
            cur.execute("select * from session_start(%s, %s)", (code, token_hash(token)))
            row = cur.fetchone()
    except (psycopg.errors.UndefinedFunction, psycopg.errors.InvalidParameterValue, psycopg.OperationalError):
        raise NOT_READY
    except psycopg.errors.RaiseException:
        raise NOT_FOUND
    if not row or not row.get("user_id"):
        raise NOT_FOUND
    facts = row
    response.set_cookie(COOKIE, token, httponly=True, secure=_secure(request), samesite="strict", path="/")
    if not BOX_RE.match(request.cookies.get(BOX, "")):
        # This browser's mock message box (conflict 2). No end date; kept through sign-out.
        response.set_cookie(BOX, secrets.token_hex(16), httponly=True, secure=_secure(request), samesite="strict",
                            path="/", max_age=10 * 365 * 24 * 3600)
    return session_body(facts)


def box_of(request: Request) -> str | None:
    """The caller's message box id, for POST {MOCKS_URL}/mock/messages {box, to, kind, body}."""
    box = request.cookies.get(BOX, "")
    return box if BOX_RE.match(box) else None


@router.get("/api/session")
def me(facts: dict = Depends(current)):
    return session_body(facts)


@router.delete("/api/session", status_code=204)
def sign_out(request: Request, response: Response):
    token = request.cookies.get(COOKIE)
    if token:
        try:
            with db.tx("r_gate") as cur:
                cur.execute("select session_end(%s)", (token_hash(token),))
        except psycopg.Error:
            pass
    response.delete_cookie(COOKIE, path="/")
    response.status_code = 204
    return None
