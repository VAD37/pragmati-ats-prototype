from app.ai.rules import read
from app.ai.tags import TagList


def parse_role(*lines):
    return read([(str(i), text) for i, text in enumerate(lines)], TagList([]))


def test_reader_prefers_a_role_over_the_town_after_its_dates():
    result = parse_role("DevOps Engineer", "2020 - 2024", "Hà Nội")
    assert result["roles"][0]["title"] == "DevOps Engineer"
    assert result["short_line"].startswith("DevOps Engineer")


def test_title_before_inline_dates_survives_a_location_suffix():
    result = parse_role("Credit Risk Analyst | 2020 - 2024 | Singapore")
    assert result["roles"][0]["title"] == "Credit Risk Analyst"


def test_dates_remain_evidence_when_only_the_town_is_available():
    result = parse_role("2020 - 2024", "Hà Nội", "- Maintained systems")
    role = result["roles"][0]
    assert (role["title"], role["start"], role["end"]) == ("", "2020", "2024")
    assert role["lines"][0] == "0"
    assert result["short_line"] == ""
