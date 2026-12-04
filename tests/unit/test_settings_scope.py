"""Settings that edit stay inside the caller's units (gate 3, next 2): another unit's reviewer is not found, a route
cannot name one, a client-wide reviewer (no unit) is open to every user of the client. The numbers that guard the
data have floors and ceilings in code. No database: a cursor stand-in."""
from __future__ import annotations

import pytest

from app.core.errors import Refused
from app.core.ops import settings as ops

MINE, OTHER = "11111111-1111-1111-1111-111111111111", "22222222-2222-2222-2222-222222222222"
FACTS = {"client_id": "k", "unit_ids": [MINE]}


class Cur:
    def __init__(self, unit_id):
        self.unit, self.sql = unit_id, []

    def execute(self, sql, args=None):
        self.sql.append(sql)

    def fetchone(self):
        return None if self.unit == "none" else {"unit_id": self.unit}

    def fetchall(self):
        return []


RID = "33333333-3333-3333-3333-333333333333"


def test_a_reviewer_of_another_unit_is_not_found():
    for fn in (lambda c: ops.patch_reviewer(c, FACTS, RID, {"label": "x"}), lambda c: ops.drop_reviewer(c, FACTS, RID)):
        with pytest.raises(Refused) as e:
            fn(Cur(OTHER))
        assert e.value.status == 404
        assert not any(s.startswith(("update", "delete")) for s in Cur(OTHER).sql)


def test_a_reviewer_that_is_not_there_is_not_found():
    with pytest.raises(Refused) as e:
        ops.drop_reviewer(Cur("none"), FACTS, RID)
    assert e.value.status == 404


def test_a_reviewer_of_my_unit_or_of_no_unit_passes_the_scope_check():
    ops._reviewer_in_reach(Cur(MINE), FACTS, RID)
    ops._reviewer_in_reach(Cur(None), FACTS, RID)


def test_a_route_cannot_name_a_reviewer_of_another_unit():
    class RouteCur(Cur):
        def fetchone(self):
            if self.sql and "from reviewers" in self.sql[-1]:
                return {"unit_id": OTHER}
            return {"value": ["masked"]}

        def fetchall(self):
            return [{"key": "link_levels_offered", "value": ["masked"]}]

    with pytest.raises(Refused) as e:
        ops.put_route(RouteCur(None), FACTS, MINE, {"items": [{"step": 1, "reviewer_id": RID, "level": "masked"}]})
    assert e.value.field == "items" and e.value.status == 422


@pytest.mark.parametrize("key,bad,good", [
    ("link_max_wrong", [2, 11, 0, True, "5"], [3, 10]),
    ("session_idle_minutes", [4, 241, 0, 1.5], [5, 240]),
])
def test_floors_and_ceilings_in_code(key, bad, good):
    class C(Cur):
        def fetchall(self):
            return []

    for v in bad:
        with pytest.raises(Refused) as e:
            ops.set_value(C(None), FACTS, key, v)
        assert e.value.field == "value"
    for v in good:
        assert ops.set_value(C(None), FACTS, key, v)["value"] == v


def test_cv_download_is_on_or_off_only():
    with pytest.raises(Refused):
        ops.set_value(Cur(None), FACTS, "cv_download", "yes")
