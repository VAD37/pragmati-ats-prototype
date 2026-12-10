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
ST = {"level_hides": {"masked": ["email", "phone", "id_number", "link", "pay"], "anonymous": list(floors.LEVEL_FLOOR["anonymous"])}}


@pytest.fixture
def events(monkeypatch):
    got = []
    monkeypatch.setattr(ops, "event", lambda cur, name, details, **kw: got.append((name, details)))
    monkeypatch.setattr(ops, "shortlisted", lambda cur, job_id: [PERSON])
    return got


def test_person_with_no_identity_step_is_held_and_logged(events):
    cur = Cur(None)
    out = ops.build_views(cur, {}, "j1", {}, ["anonymous"], ST)["anonymous"]
    assert out["made"] == 0 and out["held"] == 1
    assert "delete from shared_views where application_id = %s and level = %s" in cur.sql
    h = out["held_people"][0]
    assert h["application_id"] == "a1" and h["reason"] == "identity_step_missing" and h["reason_text"]
    assert events == [("share.held", {"level": "anonymous", "reason": "identity_step_missing", "count": 0})]


def test_person_with_details_left_is_held_with_the_kinds(events, monkeypatch):
    monkeypatch.setattr(ops, "lines_at", lambda cur, cv, hidden: ([{"id": "l1", "page": 1, "text": "x"}], {}))
    monkeypatch.setattr(ops, "left_over", lambda lines, person, hidden, employers=None: ["phone", "email"])
    out = ops.build_views(Cur({"masking_version": 1, "scan_ok": True}), {}, "j1", {}, ["masked"], ST)["masked"]
    assert out["held"] == 1 and out["held_people"][0]["reason"] == "identity_left"
    assert out["held_people"][0]["kinds"] == ["phone", "email"]
    assert events[0][1]["count"] == 2


def test_held_now_writes_nothing(events, monkeypatch):
    got = ops.held_now(Cur(None), "j1", "masked", ST)
    assert [h["reason"] for h in got] == ["identity_step_missing"] and events == []


def test_hides_never_goes_under_the_floor():
    assert {"email", "phone", "id_number", "link", "pay"} <= ops.hides({"level_hides": {"masked": []}}, "masked")
    assert set(floors.LEVEL_FLOOR["anonymous"]) <= ops.hides({"level_hides": {"anonymous": ["name"]}}, "anonymous")
    assert ops.hides({"level_hides": {"masked": ["name"]}}, "masked") >= {"name", "email", "phone", "id_number", "link", "pay"}


@pytest.mark.parametrize("value", [{"masked": [], "anonymous": []}, {"masked": ["name"], "anonymous": ["name"]}])
def test_setting_below_the_floor_is_refused_naming_the_kinds(value, monkeypatch):
    monkeypatch.setattr(sops, "values", lambda cur: {"link_levels_offered": ["masked", "anonymous"]})
    with pytest.raises(Refused) as e:
        sops.set_value(Cur(None), {"client_id": "k"}, "level_hides", value)
    assert e.value.code == "level_below_floor" and e.value.field == "value" and e.value.extra["missing"]
    assert any(w in e.value.message for w in ("phone", "ID number", "pay"))


# Gate 3 r2 row 50: the employer is in the anonymous floor, and a person whose employer is still in the text is held.
def test_employer_is_in_the_anonymous_floor_only():
    assert "employer" in floors.LEVEL_FLOOR["anonymous"] and "employer" not in floors.LEVEL_FLOOR["masked"]
    assert "employer" in ops.hides({"level_hides": {"anonymous": ["name"]}}, "anonymous")
    assert floors.level_missing("anonymous", [k for k in floors.LEVEL_FLOOR["anonymous"] if k != "employer"]) == ["employer"]


def test_a_person_whose_employer_is_left_in_the_text_is_held():
    lines = [{"id": "p1.02", "page": 1, "text": "Backend Engineer - Tidepool VN"}]
    hidden = ops.hides({}, "anonymous")
    assert ops.left_over(lines, {"name": None}, hidden, ["Tidepool VN"]) == ["employer"]
    assert ops.left_over(lines, {"name": None}, hidden, []) == []
    assert ops.left_over(lines, {"name": None}, hidden - {"employer"}, ["Tidepool VN"]) == []


def test_judge_holds_a_person_whose_employer_is_left(monkeypatch):
    class C:
        def execute(self, sql, args=None):
            self.q = sql

        def fetchone(self):
            return {"masking_version": "mask.v6", "scan_ok": True}

        def fetchall(self):
            if "from cv_text" in self.q:
                return [{"page": 1, "line": 1, "text": "Nguyen"}, {"page": 1, "line": 2, "text": "Backend Engineer - Tidepool VN   Mar 2020 - Jan 2022"}]
            return []
    monkeypatch.setattr(ops, "lines_at", lambda cur, cv, hidden: ([{"id": "p1.02", "page": 1, "text": "Tidepool VN"}], {}))
    _, reason, kinds, _, _ = ops.judge(C(), {"cv_id": "c1", "name": None}, ops.hides({}, "anonymous") - {"name"})
    assert reason == "identity_left" and kinds == ["employer"]
