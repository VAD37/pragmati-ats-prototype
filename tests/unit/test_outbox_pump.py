"""The outbox pump (gate 3, next 3): one listener failing never stops the others, a failing event is counted and set
aside at the bound, the loop survives any error. No database: db.tx is a stand-in."""
from __future__ import annotations

import contextlib

import pytest

from app.core import outbox


class Cur:
    def __init__(self, world):
        self.w, self.row = world, None

    def execute(self, sql, args=None):
        if "outbox_take" in sql:
            self.row = list(self.w["events"]) if self.w["events"] else []
        elif "outbox_fail" in sql:
            ev, code = args[1], args[2]
            self.w["tries"][ev] = self.w["tries"].get(ev, 0) + 1
            aside = self.w["tries"][ev] >= args[3]
            if aside:
                self.w["set_aside"].append((ev, code))
                self.w["events"] = [e for e in self.w["events"] if e["id"] != ev]
            self.row = {"aside": aside}

    def fetchall(self):
        return self.row

    def fetchone(self):
        return self.row


@pytest.fixture
def world(monkeypatch):
    w = {"events": [], "tries": {}, "set_aside": [], "tx_open": 0}

    @contextlib.contextmanager
    def tx(*a, **k):
        w["tx_open"] += 1
        yield Cur(w)
        w["tx_open"] -= 1

    monkeypatch.setattr(outbox.db, "tx", tx)
    monkeypatch.setattr(outbox, "LISTENERS", {})
    return w


def test_failing_event_is_counted_then_set_aside_with_a_code(world):
    world["events"] = [{"id": 7, "name": "x"}]

    @outbox.listener("bad", ["x"], atomic=True)
    def bad(events, cur):
        raise ValueError("boom")

    for _ in range(outbox.TRIES_MAX - 1):
        assert outbox.pump("bad") == 0
    assert world["set_aside"] == []
    outbox.pump("bad")
    assert world["set_aside"] == [(7, "ValueError")]
    assert world["tries"][7] == outbox.TRIES_MAX


def test_one_listener_failing_does_not_stop_the_others(world):
    world["events"] = [{"id": 1, "name": "x"}]
    seen = []

    @outbox.listener("bad", ["x"], atomic=True)
    def bad(events, cur):
        raise RuntimeError

    @outbox.listener("good", ["x"], atomic=True)
    def good(events, cur):
        seen.append(len(events))

    outbox.pump_all()
    assert seen == [1]


def test_a_listener_error_outside_the_pump_is_caught_by_pump_all(world, monkeypatch):
    @outbox.listener("l", ["x"])
    def l(events, cur): ...

    monkeypatch.setattr(outbox, "pump", lambda n, limit=100: (_ for _ in ()).throw(OSError("gone")))
    assert outbox.pump_all() == 0
