"""The outbox: core events reach the listeners that subscribed (Week 2 big picture; DONE defaults 59 and 73).

The events table is the outbox: an event is stored in the transaction that did the thing (events.md), and each
listener has a cursor, one row in `outbox_cursors`. `pump(name)` takes the next events after the listener's cursor
that carry a name it subscribed to, moves the cursor past everything it looked at, and hands the events to the
listener's handler. Two workers pumping the same listener never take the same event (the cursor row is locked).

    @listener("feed", ["run.finished", ...], atomic=True)
    def feed(events, cur): ...        atomic: the handler runs in the same transaction as the cursor move, so a crash
                                      leaves the cursor where it was and the events come again (the handler must not
                                      mind a repeat: `notifications.event_id` is unique)
    @listener("mail", [...], replay=False)
    def mail(events, cur): ...        not atomic: cur is None, the cursor is already moved (at most once). A listener
                                      that talks to an outside system works this way: no outside call is made inside
                                      a transaction. replay=False: a new listener starts at the newest event

A listener holds no personal data to hand on: an event holds none (events.md). A secret never rides here: the link
code and the password are made, hashed and posted inside the request that makes a link, and are in no event.
"""

from __future__ import annotations

import logging
from dataclasses import dataclass
from typing import Callable

from app.core import db

log = logging.getLogger("outbox")


@dataclass
class Listener:
    name: str
    events: tuple[str, ...]
    handle: Callable
    atomic: bool = False
    replay: bool = True


LISTENERS: dict[str, Listener] = {}


def listener(name: str, events: list[str] | tuple[str, ...], atomic: bool = False, replay: bool = True):
    def wrap(fn):
        LISTENERS[name] = Listener(name, tuple(events), fn, atomic, replay)
        return fn

    return wrap


def _take(cur, ls: Listener, limit: int) -> list[dict]:
    cur.execute("select * from outbox_take(%s, %s::text[], %s, %s)", (ls.name, list(ls.events), limit, ls.replay))
    return cur.fetchall()


TRIES_MAX = 5  # a failing event is tried this many times, then set aside with a code the operations page shows


class _Failed(Exception):
    """Carries one event's failure out of its transaction, so the transaction (cursor move included) rolls back."""

    def __init__(self, event_id: int, code: str):
        self.event_id, self.code = event_id, code


def _one_by_one(ls: Listener, limit: int) -> int:
    """After a batch failed (and was rolled back): the events again one at a time, each in its own transaction. An
    event that fails is counted, outside its own transaction; at TRIES_MAX tries it is set aside and the cursor moves
    past it. The loop stops at the first failure (the next pass tries again). -> events done."""
    done = 0
    for _ in range(limit):
        try:
            with db.tx("r_jobs") as cur:
                events = _take(cur, ls, 1)
                if not events:
                    return done
                try:
                    ls.handle(events, cur)
                except Exception as e:
                    raise _Failed(events[0]["id"], type(e).__name__) from e
            done += 1
        except _Failed as f:
            with db.tx("r_jobs") as cur:
                cur.execute("select outbox_fail(%s, %s, %s, %s) as aside", (ls.name, f.event_id, f.code, TRIES_MAX))
                if cur.fetchone()["aside"]:
                    log.error(
                        "listener %s set event %s aside after %d tries (%s)", ls.name, f.event_id, TRIES_MAX, f.code
                    )
            return done
    return done


def pump(name: str, limit: int = 100) -> int:
    """Hand the next events to one listener. -> how many it was given."""
    ls = LISTENERS[name]
    if ls.atomic:
        try:
            with db.tx("r_jobs") as cur:
                events = _take(cur, ls, limit)
                if events:
                    ls.handle(events, cur)
            return len(events)
        except Exception:
            log.warning("listener %s failed on a batch; trying its events one at a time", name)
            return _one_by_one(ls, limit)
    with db.tx("r_jobs") as cur:
        events = _take(cur, ls, limit)
    if events:
        try:
            ls.handle(events, None)
        except Exception:  # a listener that fails never stops the others; its events are not retried
            log.exception("listener %s failed on %d events", name, len(events))
    return len(events)


def pump_all(limit: int = 100) -> int:
    """Every listener, each on its own: one that fails never stops the others."""
    total = 0
    for n in list(LISTENERS):
        try:
            total += pump(n, limit)
        except Exception:
            log.exception("listener %s failed", n)
    return total
