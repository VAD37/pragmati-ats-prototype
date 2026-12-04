"""Months worked from date ranges (app/ai/dates.py, AI contract 3.4): the number the years criteria are scored on."""
from __future__ import annotations

from datetime import date

import pytest

from app.ai import dates

TODAY = date(2026, 12, 4)


@pytest.mark.parametrize("spans, want", [
    ([("2020-01", "2020-12")], 12),
    ([("2020-01", "2020-01")], 1),
    ([("2019-03", "2021-05")], 27),
    ([("2020-01", "2020-12"), ("2020-06", "2021-06")], 18),  # an overlap is counted once
    ([("2020-01", "2020-06"), ("2020-07", "2020-12")], 12),  # back to back: no month lost, none doubled
    ([("2018-01", "2018-12"), ("2020-01", "2020-12")], 24),  # a gap is not counted
    ([("2020-06", "2021-06"), ("2020-01", "2020-12")], 18),  # order does not matter
    ([("2026-01", "present")], 12),  # "present" ends in the month of today
    ([("2019", "2021")], 24),  # year only: July of the first year to June of the last (agent-set)
    ([("2021-05", "2019-03")], 0),  # an end before the start counts nothing
    ([("", "2020-01"), ("2020-13", "2021-01"), ("soon", "later")], 0),  # unreadable dates count nothing
    ([], 0),
])
def test_months(spans: list[tuple[str, str]], want: int) -> None:
    assert dates.months(spans, TODAY) == want


def test_a_range_never_runs_past_today() -> None:
    assert dates.months([("2026-07", "2030-12")], TODAY) == 6  # July to December 2026
    assert dates.months([("2027-01", "2028-01")], TODAY) == 0  # all in the future


def test_the_same_spans_give_the_same_months_on_the_same_day() -> None:
    spans = [("2015-02", "2018-08"), ("2018-09", "present"), ("2016", "2017")]
    assert dates.months(spans, TODAY) == dates.months(list(reversed(spans)), TODAY) == 143


@pytest.mark.parametrize("line, want", [
    ("Senior accountant, 03/2019 - 05/2021", ("2019-03", "2021-05")),
    ("Kế toán trưởng tháng 3/2019 đến tháng 5/2021", ("2019-03", "2021-05")),
    ("Backend engineer Jan 2020 – present", ("2020-01", "present")),
    ("2019-03 to 2021-05", ("2019-03", "2021-05")),
    ("Teller 2018 - 2020", ("2018", "2020")),
    ("Lập trình viên 06/2022 - nay", ("2022-06", "present")),
    ("Graduated 2015", None),
    ("Phone 0912 345 678", None),
])
def test_find_range(line: str, want: tuple[str, str] | None) -> None:
    assert dates.find_range(line) == want
