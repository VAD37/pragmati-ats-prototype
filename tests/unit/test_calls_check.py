"""The schema check every AI reply passes before it is used (app/ai/calls.py `check`, AI contract 4)."""
from __future__ import annotations

import copy

import pytest

from app.ai import calls

READ_OK = {
    "roles": [{"title": "Accountant", "employer_kind": "commercial bank", "start": "2019-03", "end": "present",
               "tags": ["accounting"], "lines": ["p1.04"]}],
    "facts": [{"kind": "skill", "tag": "excel", "level": "", "lines": ["p1.09"]}],
    "instruction_lines": [],
    "short_line": "Accountant with seven years in banking.",
}
DRAFT_OK = {"criteria": [{"text": "Three years of accounting", "must": True, "kind": "years", "tag": "accounting",
                          "level": "3", "any_of": []}]}
JUDGE_OK = {"results": [{"id": "c1", "result": "met", "lines": ["p1.04"]}]}


@pytest.mark.parametrize("kind, reply", [("read", READ_OK), ("draft", DRAFT_OK), ("judge", JUDGE_OK)])
def test_a_right_reply_has_no_faults(kind: str, reply: dict) -> None:
    assert calls.check(reply, calls.SCHEMA[kind]) == []


def test_empty_lists_are_a_right_reply() -> None:
    assert calls.check({"roles": [], "facts": [], "instruction_lines": [], "short_line": ""}, calls.READ_SCHEMA) == []
    assert calls.check({"results": []}, calls.JUDGE_SCHEMA) == []


def test_a_missing_field_is_named() -> None:
    reply = copy.deepcopy(READ_OK)
    del reply["short_line"]
    assert calls.check(reply, calls.READ_SCHEMA) == ["$.short_line: missing"]
    assert calls.check(reply, calls.schema_for("read", "read-cv.v1")) == []  # the first prompt had no short line


def test_an_extra_field_is_refused_at_any_depth() -> None:
    reply = copy.deepcopy(READ_OK)
    reply["band"] = "strong"  # the AI never gives a band
    reply["roles"][0]["employer"] = "A Bank"  # nor an employer's name
    assert calls.check(reply, calls.READ_SCHEMA) == ["$.band: not allowed", "$.roles[0].employer: not allowed"]


def test_a_result_outside_the_three_words_is_refused() -> None:
    reply = {"results": [{"id": "c1", "result": "met", "lines": []}, {"id": "c2", "result": "strong", "lines": []}]}
    faults = calls.check(reply, calls.JUDGE_SCHEMA)
    assert len(faults) == 1 and faults[0].startswith("$.results[1].result: 'strong' not one of")


@pytest.mark.parametrize("reply, fault", [
    ("met", "$: not an object"),
    (None, "$: not an object"),
    ([], "$: not an object"),
    ({"results": "met"}, "$.results: not a list"),
    ({"results": ["met"]}, "$.results[0]: not an object"),
    ({"results": [{"id": 7, "result": "met", "lines": []}]}, "$.results[0].id: not text"),
    ({"results": [{"id": "c1", "result": "met", "lines": [4]}]}, "$.results[0].lines[0]: not text"),
    ({"results": [{"id": "c1", "result": "met", "lines": "p1.04"}]}, "$.results[0].lines: not a list"),
])
def test_a_wrong_shape_is_one_named_fault(reply: object, fault: str) -> None:
    assert calls.check(reply, calls.JUDGE_SCHEMA) == [fault]


def test_must_is_true_or_false_only() -> None:
    reply = copy.deepcopy(DRAFT_OK)
    reply["criteria"][0]["must"] = "yes"
    assert calls.check(reply, calls.DRAFT_SCHEMA) == ["$.criteria[0].must: not true or false"]
    reply["criteria"][0]["must"] = 1
    assert calls.check(reply, calls.DRAFT_SCHEMA) == ["$.criteria[0].must: not true or false"]


def test_every_fault_is_listed_not_only_the_first() -> None:
    reply = {"criteria": [{"text": "x", "must": True, "kind": "hobby", "tag": 3}]}
    assert calls.check(reply, calls.DRAFT_SCHEMA) == [
        "$.criteria[0].level: missing", "$.criteria[0].any_of: missing",
        "$.criteria[0].kind: 'hobby' not one of ['skill', 'years', 'certificate', 'language', 'field']",
        "$.criteria[0].tag: not text"]


def test_the_schema_tells_its_kind() -> None:
    assert [calls.kind_of_schema(calls.SCHEMA[k]) for k in ("read", "draft", "judge")] == ["read", "draft", "judge"]
    assert calls.kind_of_schema({}) is None
