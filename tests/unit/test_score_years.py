"""Rule score.v3: a years must-have is judged from the dates in the CV, never from the AI reply. No AI call."""
from __future__ import annotations

from datetime import date

from app.ai import scoring

TODAY = date(2026, 12, 9)


def run(roles, facts=()):
    from tests.unit import test_score as ts
    crit = [{"id": "c1", "must": True, "kind": "years", "tag": "java", "level": "16", "any_of": []}]
    return scoring.score(crit, roles, list(facts), ts.TL, ts.ALL, today=TODAY)


def role(start, end, **kw):
    return {"id": "r1", "start": start, "end": end, "tags": ["java"], "lines": ["p1.12", "p1.13"], **kw}


def test_junior_3_2_of_16_years_is_not_met_and_low_with_the_plain_reason() -> None:
    res = run([role("2023-11", "present")])
    v = res["verdicts"][0]
    assert v["result"] == "not_found" and res["band"] == "low"
    assert v["reason"] == "3.2 of 16 years" and v["years"] == 3.17 and v["lines"] == ["p1.12", "p1.13"]
    assert res["rule_version"] == "score.v3"


def test_the_ai_saying_partly_cannot_lift_a_junior() -> None:
    judged = {"id": "f1", "tag": "java", "kind": "skill", "source": "judge", "judged": "met", "lines": ["p1.13"]}
    res = run([role("2023-11", "present")], [judged])
    assert res["verdicts"][0]["result"] == "not_found" and res["band"] == "low"


def test_just_under_half_is_not_met_and_half_is_partly() -> None:
    low = run([role("2019-02", "present")])    # 7.9 of 16
    assert low["verdicts"][0]["result"] == "not_found" and low["band"] == "low"
    half = run([role("2018-11", "present")])   # 8.2 of 16
    assert half["verdicts"][0]["result"] == "partly" and half["band"] == "partial"
    assert low["verdicts"][0]["reason"] == "7.9 of 16 years" and half["verdicts"][0]["reason"] == "8.2 of 16 years"


def test_16_5_of_16_years_is_met() -> None:
    res = run([role("2010-07", "present")])
    assert res["verdicts"][0]["result"] == "met" and res["band"] == "strong"
    assert res["verdicts"][0]["reason"] == "16.5 of 16 years"


def test_no_dates_is_not_met_and_quotes_no_line() -> None:
    judged = {"id": "f1", "tag": "java", "kind": "skill", "source": "judge", "judged": "met", "lines": ["p1.13"]}
    undated = [{"id": "r1", "start": "", "end": "", "tags": ["java"], "lines": ["p1.12"]}]
    for facts in ([], [judged]):
        v = run(undated, facts)["verdicts"][0]
        assert v["result"] == "not_found" and v["reason"] == "No line found" and v["lines"] == []
