"""A database function that refuses (not found, not allowed) is an answer, not a crash: 404 or 403 with the plain
body, and no traceback in the log (round 003, gate 2: a plain 404 on an unknown guest token logged one)."""
from __future__ import annotations

import logging

import psycopg
from fastapi.testclient import TestClient

from app.api.server import app


@app.get("/api/_test/gone")
def _gone():
    raise psycopg.errors.NoDataFound("person_not_found")


@app.get("/api/_test/denied")
def _denied():
    raise psycopg.errors.InsufficientPrivilege("permission denied")


def test_not_found_is_404_and_logs_nothing(caplog):
    # raise_server_exceptions=True (the default) re-raises what the server-error layer handled: so this fails on a
    # handler for Exception, which the server logs again after answering
    with caplog.at_level(logging.INFO), TestClient(app) as c:
        r = c.get("/api/_test/gone")
    assert r.status_code == 404 and r.json()["error"]["code"] == "not_found"
    assert not [x for x in caplog.records if x.exc_info]


def test_denied_is_403_and_logs_nothing(caplog):
    with caplog.at_level(logging.INFO), TestClient(app) as c:
        r = c.get("/api/_test/denied")
    assert r.status_code == 403 and r.json()["error"]["code"] == "role_not_allowed"
    assert not [x for x in caplog.records if x.exc_info]
