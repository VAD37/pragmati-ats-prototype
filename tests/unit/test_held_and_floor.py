"""A person who cannot be hidden is listed and logged, never dropped silently (gate 1 fail 6); a level never hides
less than the platform's floor (gate 3 fix 2). No database: a cursor stand-in."""
from __future__ import annotations

import pytest

from app.core import floors
from app.core.errors import Refused
from app.core.ops import settings as sops
from app.core.ops import share as ops


class Cur:
    """Answers `select ... from cv_masked` with the given row and records every statement."""

    def __init__(self, masked) -> None:
        self.masked, self.sql = masked, []

    def execute(self, sql, args=None):
        self.sql.append(sql)

    def fetchone(self):
        return self.masked

    def fetchall(self):
        return []


PERSON = {"id": "a1", "cv_id": "c1", "person_id": "p1", "job_id": "j1", "client_id": "k1", "event_key": "e1",
          "name": "Lương Hữu Hải", "email": "h@example.test", "phone": "0901234567"}
ST = {"level_hides": {"masked": ["id_number", "phone", "pay"], "anonymous": list(floors.LEVEL_FLOOR["anonymous"])}}


@pytest.fixture
def events(monkeypatch):
    got = []
    monkeypatch.setattr(ops, "event", lambda cur, name, details, **kw: got.append((name, details)))
    monkeypatch.setattr(ops, "shortlisted", lambda cur, job_id: [PERSON])
    return got


def test_person_with_no_identity_step_is_held_and_logged(events):
    out = ops.build_views(Cur(None), {}, "j1", {}, ["anonymous"], ST)["anonymous"]
    assert out["made"] == 0 and out["held"] == 1
    h = out["held_people"][0]
    assert h["application_id"] == "a1" and h["reason"] == "identity_step_missing" and h["reason_text"]
    assert events == [("share.held", {"level": "anonymous", "reason": "identity_step_missing", "count": 0})]


def test_person_with_details_left_is_held_with_the_kinds(events, monkeypatch):
    monkeypatch.setattr(ops, "lines_at", lambda cur, cv, hidden: ([{"id": "l1", "page": 1, "text": "x"}], {}))
    monkeypatch.setattr(ops, "left_over", lambda lines, person, hidden: ["phone", "email"])
    out = ops.build_views(Cur({"masking_version": 1, "scan_ok": True}), {}, "j1", {}, ["masked"], ST)["masked"]
    assert out["held"] == 1 and out["held_people"][0]["reason"] == "identity_left"
    assert out["held_people"][0]["kinds"] == ["phone", "email"]
    assert events[0][1]["count"] == 2


def test_held_now_writes_nothing(events, monkeypatch):
    got = ops.held_now(Cur(None), "j1", "masked", ST)
    assert [h["reason"] for h in got] == ["identity_step_missing"] and events == []


def test_hides_never_goes_under_the_floor():
    assert {"id_number", "phone", "pay"} <= ops.hides({"level_hides": {"masked": []}}, "masked")
    assert set(floors.LEVEL_FLOOR["anonymous"]) <= ops.hides({"level_hides": {"anonymous": ["name"]}}, "anonymous")
    assert ops.hides({"level_hides": {"masked": ["name"]}}, "masked") >= {"name", "id_number", "phone", "pay"}


@pytest.mark.parametrize("value", [{"masked": [], "anonymous": []}, {"masked": ["name"], "anonymous": ["name"]}])
def test_setting_below_the_floor_is_refused_naming_the_kinds(value, monkeypatch):
    monkeypatch.setattr(sops, "values", lambda cur: {"link_levels_offered": ["masked", "anonymous"]})
    with pytest.raises(Refused) as e:
        sops.set_value(Cur(None), {"client_id": "k"}, "level_hides", value)
    assert e.value.code == "level_below_floor" and e.value.field == "value" and e.value.extra["missing"]
    assert any(w in e.value.message for w in ("phone", "ID number", "pay"))
