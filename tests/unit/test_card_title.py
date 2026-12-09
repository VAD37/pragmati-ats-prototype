"""A guest card's title is a role line, never a town (9 Dec: person 3 showed "Hà Nội")."""
from __future__ import annotations

from app.core.ops.share import pick_title


def test_a_town_is_never_the_title():
    assert pick_title(["Hà Nội", "Huế", "Cần Thơ"]) is None


def test_skips_a_town_for_the_next_role_line():
    assert pick_title(["Hà Nội", "DevOps Engineer"]) == "DevOps Engineer"


def test_the_cv_place_is_not_a_title():
    assert pick_title(["Thủ Đức", "SRE"], place="Thu Duc") == "SRE"


def test_a_role_line_stays():
    assert pick_title(["Senior DevOps Engineer", "Hà Nội"]) == "Senior DevOps Engineer"


def test_empty_and_none_fall_back():
    assert pick_title([None, "", "  "]) is None
