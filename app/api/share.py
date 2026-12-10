"""Slice B routes for the signed-in user: the shortlist, the views a reviewer may see, who checks, links, "Needs you",
confirm, the notification feed (DONE steps 12 to 16; defaults 67 and 73). The shapes are api.md, with the
additions under "Added in round 003". Every write is one operation of app/core/ops/share.py.
"""

from __future__ import annotations

from typing import Any

import httpx
from fastapi import APIRouter, Depends, Request
from pydantic import BaseModel

from app.api.common import page, uid
from app.api.errors import NOT_FOUND, ApiError
from app.api.screening import APP_SQL, _cards, _rows
from app.api.session import box_of, current, user_tx
from app.core import config
from app.core.ops import share as ops

router = APIRouter()


class ShortlistIn(BaseModel):
    on: Any = None


class HideIn(BaseModel):
    level: str | None = None


class LinkIn(BaseModel):
    reviewer_id: str | None = None
    level: str | None = None
    expires_in_days: Any = None


class RecipientIn(BaseModel):
    reviewer_id: str | None = None
    level: str | None = None
    expires_in_days: Any = None


class SendIn(BaseModel):
    recipients: list[RecipientIn] | None = None
    expires_in_days: Any = None


class StatusIn(BaseModel):
    status: str | None = None
    reason: Any = None


POST_SECONDS = 8  # the longest wait for the message box (mocks.md)
DOWN = ApiError(
    503, "outside_system_down", "The message service is not answering. No link was sent. Try again in a minute."
)


# ---------------------------------------------------------------- step 12
@router.put("/api/applications/{app_id}/shortlist")
def shortlist(app_id: str, body: ShortlistIn, facts: dict = Depends(current)):
    with user_tx(facts) as cur:
        ops.set_shortlist(cur, facts, app_id, body.on)
        cur.execute(APP_SQL + " where a.id = %s", (uid(app_id),))
        return _rows(cur, facts, [cur.fetchone()])[0]


def prepare(cur, facts: dict, job_id, levels: list[str] | None, st: dict) -> dict:
    """Make the views of the shortlisted people at these levels (all the client offers when none is named)."""
    shown = ops.shortlisted(cur, job_id)
    cards = _cards(cur, [str(p["cv_id"]) for p in shown])
    return ops.build_views(cur, facts, job_id, cards, levels or ops.offered(st), st)


@router.post("/api/jobs/{job_id}/shortlist/hide-identity")
def hide_identity(job_id: str, body: HideIn | None = None, facts: dict = Depends(current)):
    level = body.level if body else None
    with user_tx(facts) as cur:
        job = ops.job_of(cur, job_id)
        st = ops.settings(cur)
        levels = [ops.check_level(st, level)] if level else ops.offered(st)
        res = prepare(cur, facts, job["id"], levels, st)
    made = max((v["made"] for v in res.values()), default=0)
    held = max((v["held"] for v in res.values()), default=0)
    held_people: dict = {}
    for v in res.values():
        for h in v["held_people"]:
            held_people.setdefault(str(h["application_id"]), {**h, "levels": []})["levels"].append(v["level"])
    counts: dict = {}
    for v in res.values():
        for k, n in v["counts"].items():
            counts[k] = counts.get(k, 0) + n
    return {
        "job_id": job["id"],
        "default_level": ops.default_level(st),
        "levels": list(res.values()),
        "people": made + held,
        "made": made,
        "held": held,
        "held_people": list(held_people.values()),  # who was kept back, at which levels, and why
        "counts": counts,
        "ai_calls": 0,
    }


@router.get("/api/jobs/{job_id}/shortlist")
def shortlist_view(job_id: str, level: str | None = None, facts: dict = Depends(current)):
    """What a reviewer would see at this level, from the views already made. `missing` counts shortlisted people with
    no view yet at this level: hide identity first."""
    with user_tx(facts) as cur:
        job = ops.job_of(cur, job_id)
        st = ops.settings(cur)
        lv = ops.check_level(st, level)
        cur.execute(
            """select a.id as application_id, a.shortlisted_at, sv.label, sv.card, sv.results, sv.counts,
                              sv.body is not null as has_view
                       from applications a left join current_shared_views sv on sv.application_id = a.id and sv.level = %s
                       where a.job_id = %s and a.shortlisted
                       order by a.shortlisted_at nulls last, a.created_at, a.id""",
            (lv, job["id"]),
        )
        rows = cur.fetchall()
    items = [
        {
            "application_id": r["application_id"],
            "label": r["label"],
            "card": r["card"],
            "results": r["results"],
            "counts": r["counts"],
        }
        for r in rows
        if r["has_view"]
    ]
    return {
        "job": {"id": job["id"], "title": job["title"]},
        "level": lv,
        "items": items,
        "total": len(rows),
        "missing": len(rows) - len(items),
    }


@router.get("/api/applications/{app_id}/shared-view")
def shared_view(app_id: str, level: str | None = None, facts: dict = Depends(current)):
    """One person at one level, with the body (full): the before and after of "hide identity"."""
    with user_tx(facts) as cur:
        st = ops.settings(cur)
        lv = ops.check_level(st, level)
        cur.execute(
            """select sv.level, sv.label, sv.card, sv.body, sv.results, sv.counts, sv.masking_version
                       from current_shared_views sv where sv.application_id = %s and sv.level = %s""",
            (uid(app_id), lv),
        )
        r = cur.fetchone()
        if not r:
            raise NOT_FOUND
    return dict(r)


# ---------------------------------------------------------------- default 67: who checks
@router.get("/api/reviewers")
def reviewers(unit_id: str | None = None, facts: dict = Depends(current)):
    """Who can be sent a link: the client's reviewers, each with the unit they sign for."""
    with user_tx(facts) as cur:
        words = ops.role_words(ops.settings(cur))
        want = uid(unit_id) if unit_id else None
        cur.execute(
            """select rv.id, rv.label, rv.role, rv.unit_id, un.name as unit_name from reviewers rv
                        left join units un on un.id = rv.unit_id
                        where (%s::uuid is null or rv.unit_id = %s::uuid) order by rv.label""",
            (want, want),
        )
        items = [ops.reviewer_item(r, words) for r in cur.fetchall()]
    return {"items": items, "total": len(items)}


@router.get("/api/jobs/{job_id}/recipients")
def recipients(job_id: str, facts: dict = Depends(current)):
    """The people the job's unit names to check its shortlists (the review route), already filled in for "Send
    shortlist", each with the link already sent to them for this job, if any. A unit with nobody named: no items."""
    with user_tx(facts) as cur:
        job = ops.job_of(cur, job_id)
        st = ops.settings(cur)
        words = ops.role_words(st)
        route = ops.route_of(cur, job["unit_id"])
        sent = {str(x["reviewer"]["id"]): x for x in reversed(ops.links(cur, str(job["id"]))) if x["reviewer"]}
        cur.execute("select id, name from units where id = %s", (job["unit_id"],))
        unit = cur.fetchone()
        shortlisted = len(ops.shortlisted(cur, job["id"]))
        held_people = ops.held_now(cur, job["id"], ops.default_level(st), st) if ops.default_level(st) else []
    items = []
    for r in route:
        link = sent.get(str(r["reviewer_id"]))
        items.append(
            {
                "step": r["step"],
                "level": r["level"] if r["level"] in ops.offered(st) else ops.default_level(st),
                "reviewer": ops.reviewer_item(r, words),
                "link": {k: link[k] for k in ("id", "status", "state", "sent_at", "ends_at")} if link else None,
            }
        )
    return {
        "job": {"id": job["id"], "title": job["title"]},
        "unit": {"id": unit["id"], "name": unit["name"]},
        "shortlisted": shortlisted,
        "held_people": held_people,  # kept back at the default level: shown here before anything is sent
        "items": items,
        "total": len(items),
        "levels": ops.offered(st),
        "default_level": ops.default_level(st),
    }


# ---------------------------------------------------------------- step 13: links
def _post(box: str | None, to: str, kind: str, body: str) -> None:
    """One message to the caller's own box. Never inside a transaction. A box that does not answer: no link."""
    if not box:
        raise ApiError(409, "bad_request", "Your browser has no message box yet. Sign in again and retry.")
    try:
        r = httpx.post(
            f"{config.MOCKS_URL}/mock/messages",
            json={"box": box, "to": to, "kind": kind, "body": body},
            timeout=POST_SECONDS,
        )
    except httpx.HTTPError:
        raise DOWN
    if r.status_code >= 500:
        raise DOWN
    if r.status_code >= 400:
        raise ApiError(502, "outside_system_down", "The message service refused the message. No link was sent.")


def send_one(
    facts: dict, request: Request, job_id: str, reviewer_id: str, level: str | None, days: object = None
) -> dict:
    """One link for one reviewer. 1) check and make the views (a transaction); 2) post the two mock messages, link
    first, then password (no transaction open); 3) make the link and its events (a transaction). If the box does not
    answer, no link exists."""
    box = box_of(request)
    hours = ops.link_hours(days)
    with user_tx(facts) as cur:
        job = ops.job_of(cur, job_id)
        st = ops.settings(cur)
        lv = ops.check_level(st, level)
        rv = ops.reviewer_of(cur, reviewer_id)
        ops.check_ready(cur, job["id"])
        res = prepare(cur, facts, job["id"], [lv], st)
    # Commit withdrawal of old views even when everyone is now held.
    if not res[lv]["made"]:
        raise ApiError(
            422,
            "nothing_to_send",
            "No one on the shortlist can be shown at this level yet. Open the list and check them.",
        )
    code, password = ops.new_code(), ops.new_password()
    origin = str(request.base_url).rstrip("/")
    url = f"{origin}/r/#{code}"
    _post(
        box,
        rv["mock_address"],
        "link",
        f"Open {url} to see the shortlist for {job['title']}. The password comes in a separate message.",
    )
    _post(box, rv["mock_address"], "password", f"Password for the link: {password}")
    with user_tx(facts) as cur:
        made = ops.make(cur, facts, job["id"], rv["id"], lv, code, password, box, hours)
        n = res[lv]["made"]
    return {
        "id": made["id"],
        "url": url,
        "password": password,
        "level": lv,
        "ends_at": made["ends_at"],
        "sent_at": made["sent_at"],
        "people": n,
        "held": res[lv]["held"],
        "held_people": res[lv]["held_people"],
        "reviewer": {"id": rv["id"], "label": rv["label"]},
    }


@router.post("/api/jobs/{job_id}/links", status_code=201)
def make_link(job_id: str, body: LinkIn, request: Request, facts: dict = Depends(current)):
    """{reviewer_id, level?, expires_in_days?}: one link for one reviewer. `expires_in_days` (1 to 60) is when it ends;
    without it the client's own setting (72 hours). The level defaults to the client's own. The password is in
    this answer only."""
    reviewer_id = body.reviewer_id
    if not reviewer_id:
        raise ApiError(422, "bad_request", "Pick who should check the shortlist.", "reviewer_id")
    return send_one(facts, request, job_id, reviewer_id, body.level, body.expires_in_days)


@router.post("/api/jobs/{job_id}/send", status_code=201)
def send(job_id: str, request: Request, body: SendIn | None = None, facts: dict = Depends(current)):
    """Sends the shortlist to the people the unit names (the review route, default 67), or to `recipients`
    [{reviewer_id, level?}] when the recruiter changed them for this send. One link each. With no recipients and a
    route of several steps, the lowest step with nobody sent yet goes out; `more` says whether a later step waits."""
    given = body.recipients if body else None
    more = False
    with user_tx(facts) as cur:
        job = ops.job_of(cur, job_id)
        if given is None:
            route = ops.route_of(cur, job["unit_id"])
            if not route:
                raise ApiError(
                    422,
                    "no_reviewers",
                    "This unit names nobody to check its shortlists. Add them in Settings, or pick someone.",
                )
            sent = {
                str(x["reviewer"]["id"])
                for x in ops.links(cur, str(job["id"]))
                if x["reviewer"] and x["state"] != "taken_back"
            }
            open_steps = sorted({r["step"] for r in route if str(r["reviewer_id"]) not in sent})
            if not open_steps:
                raise ApiError(409, "already_sent", "The shortlist already went to everyone named for this unit.")
            step = open_steps[0]
            more = len(open_steps) > 1
            given = [
                RecipientIn(reviewer_id=str(r["reviewer_id"]), level=r["level"])
                for r in route
                if r["step"] == step and str(r["reviewer_id"]) not in sent
            ]
    if not given:
        raise ApiError(422, "bad_request", "Pick at least one person to send to.", "recipients")
    if len(given) > 20:
        raise ApiError(422, "bad_request", "That is too many people for one send. Pick 20 at most.", "recipients")
    every = body.expires_in_days if body else None
    items = [
        send_one(
            facts,
            request,
            job_id,
            g.reviewer_id or "",
            g.level,
            every if g.expires_in_days is None else g.expires_in_days,
        )
        for g in given
    ]
    return {"items": items, "total": len(items), "more": more}


@router.get("/api/links")
def list_links(job_id: str | None = None, facts: dict = Depends(current)):
    """The "Waiting" list, newest first: per link, the reviewer, the level, sent, opened, answered of the people, when it
    ends. `status`: sent, opened, answered, confirmed, ended, locked or taken_back."""
    with user_tx(facts) as cur:
        items = ops.links(cur, job_id)
    return {"items": items, "total": len(items)}


@router.get("/api/links/{link_id}")
def one_link(link_id: str, facts: dict = Depends(current)):
    """One link with the reviewer's answers and comments, for the recruiter's check before Confirm. The comment is the
    reviewer's own words, read from the row tied to the person; it is in no event."""
    with user_tx(facts) as cur:
        found = ops.links(cur, link_id=link_id)
        if not found:
            raise NOT_FOUND
        rows = ops.link_answers(cur, link_id)
        cards = _cards(cur, [str(r["cv_id"]) for r in rows])
    answers = []
    for r in rows:
        c = cards.get(str(r["cv_id"])) or {}
        answers.append(
            {
                "application_id": r["application_id"],
                "name": r["name"] or "Name not found",
                "title": c.get("title"),
                "years": c.get("years"),
                "value": r["value"],
                "comment": r["comment"],
                "at": r["created_at"],
                "confirmed": r["confirmed_at"] is not None,
            }
        )
    return {**found[0], "answers": answers}


@router.post("/api/links/{link_id}/take-back")
def take_back(link_id: str, facts: dict = Depends(current)):
    with user_tx(facts) as cur:
        ops.take_back(cur, facts, link_id)
        return ops.links(cur, link_id=link_id)[0]


@router.get("/api/shortlists")
def shortlists(job_id: str | None = None, state: str | None = None, facts: dict = Depends(current)):
    """Every shortlist across jobs (default 91): who is on it, to whom it was sent, what still waits. `state` filters:
    not_sent, waiting, answered, ended or confirmed. With no `state`, a confirmed shortlist is left out."""
    if state not in (None, "not_sent", "waiting", "answered", "ended", "confirmed"):
        raise ApiError(422, "bad_request", "State is not_sent, waiting, answered, ended or confirmed.", "state")
    with user_tx(facts) as cur:
        items = ops.shortlists(cur, job_id)
        cards = _cards(cur, [str(p["cv_id"]) for x in items for p in x["people"]])
    for x in items:
        for p in x["people"]:
            c = cards.get(str(p.pop("cv_id"))) or {}
            p["title"], p["years"] = c.get("title"), c.get("years")
    items = [x for x in items if (x["state"] == state if state else x["state"] != "confirmed")]
    return {"items": items, "total": len(items)}


# ---------------------------------------------------------------- step 16
@router.get("/api/needs-you")
def needs_you(job_id: str | None = None, kind: str | None = None, facts: dict = Depends(current)):
    if kind not in (None, "answer", "criteria"):
        raise ApiError(422, "bad_request", "Kind is answer or criteria.", "kind")
    with user_tx(facts) as cur:
        items = ops.needs_you(cur, job_id, kind)
    return {"items": items, "total": len(items)}


@router.post("/api/links/{link_id}/confirm")
def confirm(link_id: str, facts: dict = Depends(current)):
    with user_tx(facts) as cur:
        res = ops.confirm(cur, facts, link_id)
        link = ops.links(cur, link_id=link_id)[0]
        label = ops.settings(cur).get("next_stage_label")
    return {**res, "link": link, "next_stage_label": label}


@router.post("/api/applications/{app_id}/status")
def application_status(app_id: str, body: StatusIn, facts: dict = Depends(current)):
    """Moves one CV to a stage by hand, with a reason. `{status?: moved_on (default) | in_review | screened | rejected |
    withdrawn, reason}` -> ApplicationRow."""
    with user_tx(facts) as cur:
        ops.set_status(cur, facts, app_id, body.status, body.reason)
        cur.execute(APP_SQL + " where a.id = %s", (uid(app_id),))
        return _rows(cur, facts, [cur.fetchone()], all_quotes=True)[0]


# ---------------------------------------------------------------- default 73: the bell and "Recent"
@router.get("/api/notifications")
def notifications(limit: int = 30, offset: int = 0, facts: dict = Depends(current)):
    """What happened lately, newest first, built from stored events by the outbox listener `feed`. `unread` counts
    the items after the user's last `seen`."""
    limit, offset = page(limit, offset)
    with user_tx(facts) as cur:
        cur.execute(
            "select coalesce(max(seen_upto), 0) as s from notification_seen where user_id = %s", (facts["user_id"],)
        )
        seen = cur.fetchone()["s"]
        cur.execute(
            """select n.id, n.kind, n.at, n.job_id, j.title, n.link_id, n.run_id, n.details
                       from notifications n left join jobs j on j.id = n.job_id
                       order by n.id desc limit %s offset %s""",
            (limit, offset),
        )
        rows = cur.fetchall()
        cur.execute("select count(*) as n, count(*) filter (where id > %s) as u from notifications", (seen,))
        c = cur.fetchone()
    items = [
        {
            "id": r["id"],
            "kind": r["kind"],
            "at": r["at"],
            "unread": r["id"] > seen,
            "job": {"id": r["job_id"], "title": r["title"]} if r["job_id"] else None,
            "link_id": r["link_id"],
            "run_id": r["run_id"],
            "details": r["details"],
        }
        for r in rows
    ]
    return {"items": items, "total": c["n"], "unread": c["u"]}


@router.post("/api/notifications/seen")
def notifications_seen(facts: dict = Depends(current)):
    with user_tx(facts) as cur:
        cur.execute(
            """insert into notification_seen (user_id, client_id, seen_upto)
                       select %s, %s, coalesce(max(id), 0) from notifications
                       on conflict (user_id) do update set seen_upto = excluded.seen_upto""",
            (facts["user_id"], facts["client_id"]),
        )
    return {"unread": 0}
