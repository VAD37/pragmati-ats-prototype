"""A burst of guest opens cannot take the api down (gate 3 fix 1): at most one password hash at once in a process,
the next answer 429 with Retry-After at once; 20 wrong codes in 10 minutes from one address are refused. No database."""
from __future__ import annotations

import contextlib
import threading
import time

import pytest
from fastapi.testclient import TestClient

from app.api import guest
from app.api.errors import ApiError
from app.api.server import app


class Req:
    headers = {"cf-connecting-ip": "10.0.0.9"}
    client = None


def test_a_full_hash_gate_answers_429_with_retry_after_and_never_waits(monkeypatch):
    class Tx:
        def __enter__(self):
            return self

        def __exit__(self, *a):
            return False

        last = ""

        def execute(self, sql, *a):
            self.last = sql

        def fetchone(self):
            return None if "link_gate" in self.last else {"r": "unknown"}

    monkeypatch.setattr(guest.db, "tx", lambda *a, **k: Tx())
    inside, release = threading.Event(), threading.Event()

    def slow(password, salt):
        inside.set()
        release.wait(5)
        return "x"

    monkeypatch.setattr(guest.ops, "pw_hash", slow)
    guest._recent.clear()
    guest._wrong.clear()
    first = threading.Thread(target=lambda: _try(Req(), guest.OpenIn(code="abc", password="pw")))
    first.start()
    assert inside.wait(3)
    t0 = time.monotonic()
    with pytest.raises(ApiError) as e:
        guest.open_link(guest.OpenIn(code="abd", password="pw"), Req(), _Resp())
    assert time.monotonic() - t0 < 0.5, "a full gate must answer at once"
    assert e.value.status == 429 and e.value.code == "slow_down" and e.value.headers.get("Retry-After")
    release.set()
    first.join(5)


class _Resp:
    status_code = 204

    def set_cookie(self, *a, **k):
        pass


def _try(request, body):
    with contextlib.suppress(ApiError):
        guest.open_link(body, request, _Resp())


def test_20_wrong_codes_in_10_minutes_are_refused_with_a_10_minute_wait():
    guest._recent.clear()
    guest._wrong.clear()
    for _ in range(guest.WRONG_CODES_MAX):
        guest._throttle(Req())
        guest._wrong_code(Req())
    with pytest.raises(ApiError) as e:
        guest._throttle(Req())
    assert e.value.status == 429 and e.value.headers["Retry-After"] == str(guest.WRONG_CODES_WINDOW)
    other = type("R", (), {"headers": {"cf-connecting-ip": "10.0.0.10"}, "client": None})()
    guest._throttle(other)  # another address is not affected


def test_429_carries_retry_after_header_in_the_answer():
    guest._recent.clear()
    guest._wrong.clear()
    guest._wrong["testclient"].extend([time.monotonic()] * guest.WRONG_CODES_MAX)
    r = TestClient(app).post("/api/guest/open", json={"code": "abcdefghij", "password": "x" * 12},
                             headers={"X-Requested-With": "app"})
    assert r.status_code == 429 and r.headers.get("retry-after") == str(guest.WRONG_CODES_WINDOW)
    assert r.json()["error"]["code"] == "slow_down"
    guest._wrong.clear()
