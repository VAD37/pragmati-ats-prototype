"""parse_draft: the draft reply's criteria as rows (app/ai/work.py)."""
from app.ai.work import parse_draft


class TL:
    def map_tag(self, t):
        return {"x": ""}.get(t, t)


def row(**kw):
    base = {"text": "t", "must": True, "kind": "skill", "tag": "react", "level": "", "any_of": []}
    base.update(kw)
    return base


def test_months_are_never_a_years_must():
    out = parse_draft([row(kind="years", tag="manual-testing", level="0", text="3+ months of manual testing")], TL())
    assert out[0]["must"] is False and out[0]["level"] == "1"


def test_years_kept():
    out = parse_draft([row(kind="years", tag="backend", level="3+")], TL())
    assert out[0]["must"] is True and out[0]["level"] == "3"


def test_cap_of_eight_and_unknown_tag_dropped():
    out = parse_draft([row(tag=f"t{i}") for i in range(10)] + [row(tag="x")], TL())
    assert len(out) == 10 and sum(o["must"] for o in out) == 8


def test_language_level_and_any_of():
    out = parse_draft([row(kind="language", tag="english", level="Fluent"),
                       row(tag="postgres", any_of=["mysql", "postgres", "x"])], TL())
    assert out[0]["level"] == "fluent" and out[1]["any_of"] == ["mysql"]
