"""One range for how long a link lives (wire's need 5): the setting `link_hours`, the sender's `expires_in_days` and
the database's `link_make` all agree. No database: the SQL text is read for its top number."""
from __future__ import annotations

import re
from pathlib import Path

import pytest

from app.core import limits
from app.core.errors import Refused
from app.core.ops import settings as sops
from app.core.ops import share as ops


def test_schema_top_equals_the_code_top():
    sql = (Path(__file__).parents[2] / "db" / "schema.sql").read_text(encoding="utf8")
    m = re.search(r"p_hours < 1 OR p_hours > (\d+)", sql)
    assert m and int(m.group(1)) == limits.LINK_HOURS_MAX and limits.LINK_HOURS_MIN == 1


def test_days_are_the_same_span_in_whole_days():
    assert limits.LINK_DAYS_MAX * 24 == limits.LINK_HOURS_MAX
    assert ops.link_hours(None) is None
    assert ops.link_hours(limits.LINK_DAYS_MAX) == limits.LINK_HOURS_MAX
    assert ops.link_hours(1) == 24
    for bad in (0, limits.LINK_DAYS_MAX + 1, 1.5, True, "x"):
        with pytest.raises(Refused) as e:
            ops.link_hours(bad)
        assert e.value.field == "expires_in_days"


class Cur:
    def execute(self, *a):
        pass

    def fetchall(self):
        return []

    def fetchone(self):
        return None


def test_the_setting_reads_the_same_range():
    for v in (limits.LINK_HOURS_MIN, limits.LINK_HOURS_MAX):
        assert sops.set_value(Cur(), {"client_id": "k"}, "link_hours", v)["value"] == v
    for v in (0, limits.LINK_HOURS_MAX + 1):
        with pytest.raises(Refused):
            sops.set_value(Cur(), {"client_id": "k"}, "link_hours", v)
