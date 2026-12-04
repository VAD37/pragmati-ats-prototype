"""The AI check page (gate 3 r2, row 49): a round of the site (no client) shows a client its rates, never its cost or its
what_changed text, and its mode follows its model, not the column's default. No database: a cursor stand-in."""
from __future__ import annotations

from app.core.ops import aicheck

BASE = {"pairs": 10, "same_band": 8, "within_one": 10, "verdicts_total": 20, "verdicts_same": 15, "hidden_total": 2,
        "hidden_kept": 2, "at": "2026-12-04", "prompt_version": "read.v2", "round": 1}


class Cur:
    def __init__(self, rounds) -> None:
        self.rounds, self.q = rounds, ""

    def execute(self, sql, args=None):
        self.q = sql

    def fetchone(self):
        return {"pairs": 0, "model": None, "cost_usd": 0, "stored_at": None}

    def fetchall(self):
        return self.rounds


def test_a_site_round_shows_rates_only_and_the_mode_its_model_says():
    site_real = {**BASE, "client_id": None, "what_changed": "tried the long prompt on Carbon's CVs", "cost_usd": 0.42,
                 "mode": "mock", "model": "claude-haiku-5-5", "round": 1}
    site_mock = {**BASE, "client_id": None, "what_changed": "first mock", "cost_usd": 0, "mode": "mock", "model": "mock",
                 "round": 2}
    own = {**BASE, "client_id": "k1", "what_changed": "A check started by a user", "cost_usd": 0.01, "mode": "real",
           "model": "claude-haiku-5-5", "round": 3}
    got = aicheck.read(Cur([site_real, site_mock, own]))["rounds"]
    a, b, c = got
    assert a["what_changed"] == "" and a["cost_usd"] == 0 and a["mode"] == "real" and a["same_band_pct"] == 80
    assert b["mode"] == "mock" and b["what_changed"] == ""
    assert c["what_changed"] == "A check started by a user" and c["cost_usd"] == 0.01 and c["mode"] == "real"
