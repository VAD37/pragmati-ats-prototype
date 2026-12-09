"""A role title shows no employer or town at the anonymous level, and stays whole at masked (S2); a town is skipped as the card title."""

from __future__ import annotations

from app.core.ops.share import pick_title, safe_title

PERSON = {"name": "Lương Hữu Hải", "email": None, "phone": None}
ANON = {"name", "email", "phone", "address", "employer", "link", "id_number", "pay"}
MASKED = {"email", "phone", "link", "id_number", "pay"}
EMP = ["FPT Software"]


def test_a_town_first_gives_the_next_role_as_the_card_title():
    titles = [safe_title(t, PERSON, ANON, EMP, "Hà Nội") for t in ["Hà Nội", "Senior DevOps Engineer"]]
    assert pick_title(titles, "Hà Nội") == "Senior DevOps Engineer"


def test_an_employer_in_a_title_is_blanked_at_anonymous_and_kept_at_masked():
    assert safe_title("Engineer at FPT Software", PERSON, ANON, EMP, None) == ""
    assert safe_title("Engineer at FPT Software", PERSON, MASKED, None, None) == "Engineer at FPT Software"


def test_the_cv_town_in_a_title_is_blanked_at_anonymous():
    assert safe_title("DevOps, Quận 7", PERSON, ANON, EMP, "Quận 7") == ""
    assert pick_title([safe_title("DevOps, Quận 7", PERSON, ANON, EMP, "Quận 7")]) is None


def test_a_plain_role_stays():
    assert safe_title("Senior DevOps Engineer", PERSON, ANON, EMP, "Hà Nội") == "Senior DevOps Engineer"


def test_a_known_town_is_blanked_as_a_role_title():
    assert safe_title("Huế", PERSON, ANON, EMP, "Cần Thơ") == ""
