"""The scoring rule (app/ai/scoring.py, AI contract 3.4): the band a recruiter sees is code, never the AI."""
from __future__ import annotations

from datetime import date

import pytest

from app.ai import scoring
from app.ai.tags import TagList

TODAY = date(2026, 12, 4)
TL = TagList([
    {"id": "java", "kind": "skill", "names": ["Java"], "implies": []},
    {"id": "spring", "kind": "skill", "names": ["Spring"], "implies": ["java"]},
    {"id": "spring_boot", "kind": "skill", "names": ["Spring Boot"], "implies": ["spring"]},
    {"id": "aws", "kind": "skill", "names": ["AWS"], "implies": []},
    {"id": "docker", "kind": "skill", "names": ["Docker"], "implies": []},
    {"id": "english", "kind": "language", "names": ["English"], "implies": []},
    {"id": "backend", "kind": "field", "names": ["Backend"], "implies": []},
])
ALL = set(TL.tags)


def crit(cid: str, tag: str, must: bool = True, kind: str = "skill", level: str = "") -> dict:
    return {"id": cid, "tag": tag, "must": must, "kind": kind, "level": level, "any_of": []}


def fact(tag: str, **kw) -> dict:
    return {"id": f"f-{tag}", "tag": tag, "kind": "skill", "source": "read", "status": "found", "lines": ["p1.05"], **kw}


def results(res: dict) -> list[str]:
    return [v["result"] for v in res["verdicts"]]


def test_every_must_met_and_no_nice_to_have_is_strong() -> None:
    res = scoring.score([crit("c1", "java"), crit("c2", "aws")], [], [fact("java"), fact("aws")], TL, ALL, today=TODAY)
    assert res["band"] == "strong" and results(res) == ["met", "met"]
    assert res["missing_musts"] == 0 and res["open"] == [] and res["rule_version"] == "score.v3"


def test_a_core_must_not_found_is_low_whatever_else_is_met() -> None:
    # score.v2: only a core must-have (years, field, licence, language) not found gives Low
    cs = [crit("c1", "java"), crit("c2", "backend", kind="field"), crit("c3", "docker", must=False)]
    res = scoring.score(cs, [], [fact("java"), fact("docker")], TL, ALL, today=TODAY)
    assert res["band"] == "low" and results(res) == ["met", "not_found", "met"]
    assert res["missing_musts"] == 1


def test_a_tool_must_not_found_is_partial() -> None:
    # score.v2 (was Low under score.v1): a tool must-have not found and not likely
    cs = [crit("c1", "java"), crit("c2", "aws"), crit("c3", "docker", must=False)]
    res = scoring.score(cs, [], [fact("java"), fact("docker")], TL, ALL, today=TODAY)
    assert res["band"] == "partial" and results(res) == ["met", "not_found", "met"]
    assert res["missing_musts"] == 1


def test_a_must_partly_met_is_partial() -> None:
    res = scoring.score([crit("c1", "java"), crit("c2", "aws")], [],
                        [fact("java"), fact("aws", level="partial")], TL, ALL, today=TODAY)
    assert res["band"] == "partial" and results(res) == ["met", "partly"]


def test_not_found_wins_over_partly() -> None:
    res = scoring.score([crit("c1", "java"), crit("c2", "backend", kind="field")], [], [fact("java", level="partial")],
                        TL, ALL, today=TODAY)
    assert res["band"] == "low"


def test_a_must_not_checked_yet_gives_no_band() -> None:
    # the CV was read with a tag list that did not hold "aws": nobody asked, so nobody may say "not found"
    res = scoring.score([crit("c1", "java"), crit("c2", "aws")], [], [fact("java")], TL, ALL - {"aws"}, today=TODAY)
    assert res["band"] is None and results(res) == ["met", "not_checked"]
    assert res["open"] == ["c2"] and res["not_checked"] == 1 and res["missing_musts"] == 1


@pytest.mark.parametrize("nice_met, band", [(0, "good"), (1, "good"), (2, "strong"), (3, "strong"), (4, "strong")])
def test_half_of_the_nice_to_haves_makes_strong(nice_met: int, band: str) -> None:
    nices = ["aws", "docker", "english", "backend"]
    cs = [crit("m", "java")] + [crit(f"n{i}", t, must=False) for i, t in enumerate(nices)]
    facts = [fact("java")] + [fact(t) for t in nices[:nice_met]]
    res = scoring.score(cs, [], facts, TL, ALL, nice_half=0.5, today=TODAY)
    assert res["band"] == band
    assert res["order_key"][0] == nice_met


def test_half_is_rounded_up_on_an_odd_count() -> None:
    cs = [crit("m", "java")] + [crit(f"n{i}", t, must=False) for i, t in enumerate(["aws", "docker", "english"])]
    one = scoring.score(cs, [], [fact("java"), fact("aws")], TL, ALL, today=TODAY)
    two = scoring.score(cs, [], [fact("java"), fact("aws"), fact("docker")], TL, ALL, today=TODAY)
    assert (one["band"], two["band"]) == ("good", "strong")  # 2 of 3 is half or more; 1 of 3 is not


def test_a_tag_that_implies_the_asked_one_meets_it() -> None:
    res = scoring.score([crit("c1", "java")], [], [fact("spring_boot")], TL, ALL, today=TODAY)
    assert results(res) == ["met"] and res["verdicts"][0]["reason"] == "implied_by:spring_boot"
    back = scoring.score([crit("c1", "spring_boot")], [], [fact("java")], TL, ALL, today=TODAY)
    assert results(back) == ["not_found"]  # Java does not imply Spring Boot


def test_a_judge_answer_is_used_when_the_read_found_nothing() -> None:
    judged = {"id": "j1", "tag": "aws", "kind": "skill", "source": "judge", "judged": "met", "lines": ["p2.03"]}
    res = scoring.score([crit("c1", "aws")], [], [judged], TL, set(), today=TODAY)
    assert results(res) == ["met"] and res["verdicts"][0]["reason"] == "judge"
    assert res["verdicts"][0]["lines"] == ["p2.03"]
    no = scoring.score([crit("c1", "aws")], [], [{**judged, "judged": "not_found"}], TL, set(), today=TODAY)
    assert results(no) == ["not_found"] and no["band"] == "partial"  # a tool must-have: Partial under score.v2


def test_years_are_counted_from_the_roles_not_asked_of_the_ai() -> None:
    roles = [{"id": "r1", "start": "2019-01", "end": "2021-12", "tags": ["java"], "lines": ["p1.10"]},
             {"id": "r2", "start": "2021-07", "end": "2023-06", "tags": ["spring"], "lines": ["p1.14"]},  # overlaps 6 months
             {"id": "r3", "start": "2015-01", "end": "2018-12", "tags": ["aws"], "lines": ["p1.20"]}]  # another skill
    c3 = crit("c1", "java", kind="years", level="3")
    res = scoring.score([c3], roles, [], TL, ALL, today=TODAY)
    assert results(res) == ["met"] and res["verdicts"][0]["years"] == 4.5  # 54 months, the overlap once
    assert res["verdicts"][0]["lines"] == ["p1.10", "p1.14"]
    six = scoring.score([crit("c1", "java", kind="years", level="6")], roles, [], TL, ALL, today=TODAY)
    assert results(six) == ["partly"] and six["band"] == "partial"
    none = scoring.score([crit("c1", "docker", kind="years", level="1")], roles, [], TL, ALL, today=TODAY)
    assert results(none) == ["not_found"]


def test_a_language_below_the_asked_level_is_partly() -> None:
    c = crit("c1", "english", kind="language", level="fluent")
    low = scoring.score([c], [], [fact("english", kind="language", level="working")], TL, ALL, today=TODAY)
    high = scoring.score([c], [], [fact("english", kind="language", level="native")], TL, ALL, today=TODAY)
    assert (results(low), results(high)) == (["partly"], ["met"])


def test_the_same_inputs_give_the_same_result() -> None:
    cs = [crit("m", "java"), crit("n", "aws", must=False)]
    a = scoring.score(cs, [], [fact("java"), fact("aws")], TL, ALL, today=TODAY)
    b = scoring.score(cs, [], [fact("aws"), fact("java")], TL, ALL, today=TODAY)
    assert a == b


def test_band_distance() -> None:
    assert scoring.band_distance("strong", "strong") == 0
    assert scoring.band_distance("strong", "low") == 3 and scoring.band_distance("partial", "good") == 1
    assert scoring.band_distance("strong", None) is None and scoring.band_distance("best", "low") is None
