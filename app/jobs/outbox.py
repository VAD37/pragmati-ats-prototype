"""The listeners of the outbox, and the loop that pumps them (jobs part). See app/core/outbox.py.

Both belong to one module of every client that has it, `mock_notify` ("mock email and notification", DONE default
83: a message on screen and a line in the log; nothing is really sent). A client without the module gets neither.

feed  Events become the notification feed: the bell and "Recent" (DONE default 73). Built from stored events by this
      listener, not by a second log.
mail  A mock notice in the sender's own message box when a reviewer opens a link for the first time and when a link is
      fully answered. It carries no link code and no password: those are posted once, by the request that makes
      the link, and are in no event. The box is the one named when the link was made.
"""

from __future__ import annotations

import logging
import threading

import httpx
import psycopg
from psycopg.types.json import Jsonb

from app.core import config, db, outbox

log = logging.getLogger("outbox")
EVERY_SECONDS = 2
MODULE = "mock_notify"  # the name `GET /api/modules` lists this listener under

# event name -> the kind the feed shows. Only events a person may want to look at, newest first.
FEED = {
    "job.made": "job_made",
    "criteria.drafted": "criteria_ready",
    "run.finished": "run_done",
    "link.made": "link_sent",
    "link.opened": "link_opened",
    "review.answered": "answer",
    "review.confirmed": "confirmed",
    "link.refused": "link_refused",
    "link.taken_back": "link_taken_back",
}


def has_module(cur, client_id, seen: dict) -> bool:
    if client_id not in seen:
        cur.execute("select outbox_module_on(%s, %s) as on", (client_id, MODULE))
        seen[client_id] = bool(cur.fetchone()["on"])
    return seen[client_id]


@outbox.listener("feed", list(FEED), atomic=True)
def feed(events: list[dict], cur) -> None:
    seen: dict = {}
    for e in events:
        if e["client_id"] is None or not has_module(cur, e["client_id"], seen):
            continue
        details = e["details"] or {}
        if e["name"] == "link.opened" and not details.get("first"):
            continue  # only the first open is news
        cur.execute(
            "select feed_put(%s, %s, %s, %s, %s, %s, %s, %s, %s::jsonb)",
            (
                e["id"],
                FEED[e["name"]],
                e["client_id"],
                e["unit_id"],
                e["job_id"],
                e["run_id"],
                e["link_id"],
                e["at"],
                Jsonb(details),
            ),
        )


@outbox.listener("mail", ["link.opened", "review.answered"], replay=False)
def mail(events: list[dict], _cur) -> None:
    seen: dict = {}
    for e in events:
        if not e["link_id"]:
            continue
        try:
            with db.tx("r_jobs") as cur:
                if not has_module(cur, e["client_id"], seen):
                    continue
            send_notice(e)
        except Exception:  # one notice that fails never stops the next
            log.exception("notice for event %s failed", e["id"])


def send_notice(e: dict) -> None:
    with db.tx("r_jobs", client_id=e["client_id"]) as cur:
        cur.execute("select * from outbox_link_info(%s)", (e["link_id"],))
        info = cur.fetchone()
    if not info or not info["sender_box"]:
        return
    if e["name"] == "link.opened":
        if not (e["details"] or {}).get("first") or info["notified_opened"]:
            return
        kind = "notice_opened"
        text = f"{info['reviewer_label']} opened the shortlist for {info['job_title']}."
    else:
        if not info["people"] or info["answered"] < info["people"] or info["notified_answered"]:
            return  # only once, when the last person is answered
        kind = "notice_answered"
        text = (
            f"{info['reviewer_label']} answered all {info['people']} people on the shortlist for "
            f'{info["job_title"]}. Open the home page, "Needs you", to check and confirm.'
        )
    r = httpx.post(
        f"{config.MOCKS_URL}/mock/messages",
        timeout=8,
        json={"box": info["sender_box"], "to": "you", "kind": "notice", "body": text},
    )
    if r.status_code >= 400:
        log.warning("the message box refused a notice (%s)", r.status_code)
        return
    with db.tx("r_jobs", client_id=e["client_id"]) as cur:
        cur.execute(
            "select event_add('message.sent', %s::jsonb, %s::uuid, null, %s::uuid)",
            (f'{{"kind": "{kind}"}}', e["job_id"], e["link_id"]),
        )


def loop(stop: threading.Event) -> None:
    while not stop.is_set():
        try:
            n = outbox.pump_all()
        except (psycopg.errors.UndefinedFunction, psycopg.errors.UndefinedTable):
            stop.wait(30)  # the schema has no outbox yet
            continue
        except psycopg.Error as e:
            log.warning("outbox pump failed: %s", type(e).__name__)
            stop.wait(5)
            continue
        stop.wait(0.2 if n else EVERY_SECONDS)


def start(stop: threading.Event) -> threading.Thread:
    t = threading.Thread(target=loop, args=(stop,), daemon=True, name="outbox")
    t.start()
    return t
