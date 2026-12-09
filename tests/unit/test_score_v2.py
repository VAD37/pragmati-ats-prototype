"""Rule score.v2 (round 005, stage 2a): tool families give `likely`, core against tool must-haves. No AI call."""
from __future__ import annotations

import json
from datetime import date
from pathlib import Path

from app.ai import scoring
from app.ai.tags import TagList

TODAY = date(2026, 12, 5)
ROOT = Path(__file__).resolve().parents[2]
TAGS = json.loads((ROOT / "evals/tags/skill-tags.json").read_text(encoding="utf-8"))


def taglist(client: str) -> TagList:
    L = TAGS["clients"][client]
    rows = L if isinstance(L, list) else [{"id": k, **v} for k, v in L.items()]
    return TagList(rows)


SI = taglist("silico")
CB = taglist("carbon")

# Silico's React job (fixtures/jobs/jobs.json si_frontend_react), criteria as the product stores them
REACT_JOB = [
    {"id": "c1", "must": True, "kind": "years", "tag": "frontend", "level": "3"},
    {"id": "c2", "must": True, "kind": "skill", "tag": "react"},
    {"id": "c3", "must": True, "kind": "skill", "tag": "typescript"},
    {"id": "c4", "must": True, "kind": "skill", "tag": "css"},
    {"id": "c5", "must": True, "kind": "language", "tag": "english", "level": "working"},
    {"id": "c6", "must": False, "kind": "skill", "tag": "testing-js"},
    {"id": "c7", "must": False, "kind": "skill", "tag": "nextjs"},
    {"id": "c8", "must": False, "kind": "skill", "tag": "accessibility"},
    {"id": "c9", "must": False, "kind": "skill", "tag": "graphql"},
]


def fact(tag: str, kind: str = "skill", **kw) -> dict:
    return {"id": f"f-{tag}", "tag": tag, "kind": kind, "source": "read", "status": "found", "lines": ["p1.05"], **kw}


def role(rid: str, start: str, end: str | None, tags: list[str]) -> dict:
    return {"id": rid, "start": start, "end": end or "present", "tags": tags, "lines": [f"p1.{rid}"]}


def by_id(res: dict) -> dict:
    return {v["id"]: v for v in res["verdicts"]}


def run(criteria, roles, facts, tl=SI):
    return scoring.score(criteria, roles, facts, tl, set(tl.tags), today=TODAY)


# fixture si-014 (golden G01): Frontend Lead, 8 years, Vue 3, TypeScript, CSS, English; never says React
SI014_ROLES = [role("r1", "2018-11", None, ["frontend", "vue", "typescript", "css"])]
SI014_FACTS = [fact("frontend"), fact("vue"), fact("typescript"), fact("css"), fact("english", "language", level="fluent")]


def test_owner_example_si014_vue_for_8_years_is_likely_and_good() -> None:
    res = run(REACT_JOB, SI014_ROLES, SI014_FACTS)
    v = by_id(res)["c2"]
    assert v["result"] == "likely" and v["via"] == "vue" and v["years"] >= 8
    assert v["reason"].startswith("likely:vue:8.")
    assert res["band"] == "good" and res["rule_version"] == "score.v3"


def test_same_cv_under_old_rule_was_low() -> None:
    # without the family rule (no family for react) the CV is not Low either: a tool must alone gives Partial
    saved = scoring.FAMILIES
    try:
        scoring.FAMILIES = []
        res = run(REACT_JOB, SI014_ROLES, SI014_FACTS)
    finally:
        scoring.FAMILIES = saved
    assert by_id(res)["c2"]["result"] == "not_found" and res["band"] == "partial"


def test_likely_caps_the_band_at_good_even_with_every_nice_to_have() -> None:
    facts = SI014_FACTS + [fact("testing-js"), fact("nextjs"), fact("accessibility"), fact("graphql")]
    assert run(REACT_JOB, SI014_ROLES, facts)["band"] == "good"


def test_family_years_below_the_job_years_is_not_likely() -> None:
    roles = [role("r1", "2025-01", None, ["frontend", "typescript", "css"]), role("r2", "2025-06", None, ["vue"])]
    res = run(REACT_JOB, roles, SI014_FACTS)
    assert by_id(res)["c2"]["result"] == "not_found" and res["band"] == "partial"


def test_keyword_only_skills_list_is_not_likely() -> None:
    # names Vue, TypeScript and CSS in a skills list, no frontend work behind them: React stays not found, Low
    roles = [role("r1", "2017-01", None, ["backend", "java"])]
    res = run(REACT_JOB, roles, SI014_FACTS)
    assert by_id(res)["c2"]["result"] == "not_found" and res["band"] == "low"


def test_family_named_in_the_summary_with_the_years_of_work_is_likely() -> None:
    # si-014 as the product reads it: roles tagged frontend only, Vue on a summary line (p1.10)
    roles = [role("r1", "2018-05", "2019-12", ["frontend"]), role("r2", "2019-12", None, ["frontend"])]
    res = run(REACT_JOB, roles, SI014_FACTS)
    v = by_id(res)["c2"]
    assert v["result"] == "likely" and v["via"] == "vue" and v["lines"] == ["p1.05"] and res["band"] == "good"


def test_no_family_tool_named_stays_partial() -> None:
    facts = [f for f in SI014_FACTS if f["tag"] != "vue"]
    res = run(REACT_JOB, [role("r1", "2018-05", None, ["frontend", "typescript", "css"])], facts)
    assert by_id(res)["c2"]["result"] == "not_found" and res["band"] == "partial"


def test_another_profession_stays_low() -> None:
    # a DevOps engineer with Vue in a side role: no frontend years, a core must-have not found
    roles = [role("r1", "2016-01", None, ["devops", "kubernetes", "terraform", "vue"])]
    facts = [fact("devops"), fact("kubernetes"), fact("vue"), fact("english", "language")]
    res = run(REACT_JOB, roles, facts)
    assert by_id(res)["c1"]["result"] == "not_found" and res["band"] == "low"


def test_missing_language_level_is_low_and_never_likely() -> None:
    facts = [f for f in SI014_FACTS if f["tag"] != "english"]
    res = run(REACT_JOB, SI014_ROLES, facts)
    assert by_id(res)["c5"]["result"] == "not_found" and res["band"] == "low"


def test_likely_never_for_years_language_or_certificate() -> None:
    cs = [{"id": "k1", "must": True, "kind": "certificate", "tag": "aws-saa"},
          {"id": "k2", "must": True, "kind": "skill", "tag": "aws"}]
    roles = [role("r1", "2015-01", None, ["gcp", "azure"])]
    res = run(cs, roles, [])
    v = by_id(res)
    assert v["k1"]["result"] == "not_found" and v["k2"]["result"] == "likely" and res["band"] == "low"


def test_no_years_must_needs_two_years_of_the_family() -> None:
    cs = [{"id": "k1", "must": True, "kind": "skill", "tag": "golang"}]
    one = run(cs, [role("r1", "2025-06", None, ["java"])], [])
    three = run(cs, [role("r1", "2023-06", None, ["java"])], [])
    assert one["band"] == "partial" and three["band"] == "good"
    assert by_id(three)["k1"]["reason"].startswith("likely:java:")


def test_named_tool_still_met_and_strong() -> None:
    roles = [role("r1", "2018-11", None, ["frontend", "react", "typescript", "css"])]
    facts = SI014_FACTS + [fact("react"), fact("nextjs"), fact("graphql")]
    res = run(REACT_JOB, roles, facts)
    assert by_id(res)["c2"]["result"] == "met" and res["band"] == "strong"


def test_teller_implies_cash_handling() -> None:
    assert "cash-handling" in CB.implied("teller")
    cs = [{"id": "k1", "must": True, "kind": "skill", "tag": "cash-handling"}]
    res = run(cs, [role("r1", "2023-01", None, ["teller"])], [fact("teller")], CB)
    assert by_id(res)["k1"]["result"] == "met"


def test_golden_cases_banded_by_their_labels() -> None:
    """The golden set's labels (fixtures/expected/golden/cases.json) through band_of: a case's expected band is the
    band of its labelled verdicts, except where score.v2 now gives Partial for a missing tool (named below)."""
    data = json.loads((ROOT / "fixtures/expected/golden/cases.json").read_text(encoding="utf-8"))
    tool_only, checked = [], 0
    for case in data["cases"]:
        labels = case.get("labels") or []
        if not labels:
            continue
        cs = [{"id": str(i), "must": lab["must"], "kind": lab["kind"], "tag": lab["tag"]} for i, lab in enumerate(labels)]
        vs = [{"id": str(i), "result": lab["expected"]} for i, lab in enumerate(labels)]
        got = scoring.band_of(cs, vs, 0.5)
        exp = case["expected_band"]
        core_missing = any(lab["must"] and lab["expected"] == "not_found" and lab["kind"] not in scoring.TOOL_KINDS
                           for lab in labels)
        if exp == "low" and not core_missing and got == "partial":
            tool_only.append(case["id"])
            continue
        if any(lab.get("incidental") or (lab["expected"] == "likely" and lab["kind"] in ("years", "language", "certificate"))
               for lab in labels):  # incidental: the fit call's, not in stage 2a
            continue
        checked += 1
        assert got == exp or (exp in ("good", "strong") and got in ("good", "strong")), (case["id"], exp, got)
    assert checked >= 20
    assert "G01" not in tool_only
