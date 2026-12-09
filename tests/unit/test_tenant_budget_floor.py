"""The env floor on a tenant's monthly AI budget (AI_TENANT_BUDGET_MIN_USD): below it the PUT is refused with 422."""

from __future__ import annotations

import pytest

from app.core.errors import Refused
from app.core.ops import ai_control

FACTS = {"role": "admin", "client_id": "c1"}


def test_floor_refuses_zero_and_names_it(monkeypatch):
    monkeypatch.setenv("AI_TENANT_BUDGET_MIN_USD", "5")
    with pytest.raises(Refused) as e:
        ai_control.set_control(None, FACTS, None, None, None, 0)
    assert e.value.status == 422 and "from 5 to" in e.value.message


def test_no_floor_by_default_validates_range(monkeypatch):
    monkeypatch.delenv("AI_TENANT_BUDGET_MIN_USD", raising=False)
    with pytest.raises(Refused) as e:
        ai_control.set_control(None, FACTS, None, None, None, -1)
    assert e.value.status == 422
