"""Per-tenant monthly AI budget: the second guard beside the site cap.

The budget is the client's settings row `ai.budget_usd_month` (a number, US dollars). No row: DEFAULT_USD, from env
AI_TENANT_BUDGET_USD_MONTH. The app holds no revenue figure, so the data room's rule (a per-tenant AI cap of 4% of
MRR: $450 and $950 for the two seeded clients in the course unit-economics note) cannot be computed here; the default is the lower
of the two, $450, a safe constant. Owner to confirm the per-client numbers; set them with PUT /api/admin/ai-control.

Spend includes all of this client's calls booked in the current UTC month. In-flight holds
reduce the remaining money until settlement, including holds opened before month end.
"""

from __future__ import annotations

import os
from functools import lru_cache

from app.ai import calls
from app.core.ops.budget import cap_usd

KEY = "ai.budget_usd_month"
MAX_USD = 100000.0


def default_usd() -> float:
    try:
        return float(os.environ.get("AI_TENANT_BUDGET_USD_MONTH", 450))
    except ValueError:
        return 450.0


@lru_cache(maxsize=1)
def minimum_read_usd() -> float:
    """Every new CV read reserves at least its fixed prompt, wrapper and output allowance."""
    return calls.worst_case(calls.MODEL, calls.read_request([], ""))


def read(cur, client_id: str) -> dict:
    """{"budget_usd", "spent_usd", "remaining_usd", "calls", "source"} for one client, this month. `cur` is any
    role that may read settings and keep.ai_usage (r_user)."""
    cur.execute("select value from settings where client_id = %s and key = %s", (client_id, KEY))
    row = cur.fetchone()
    v = row["value"] if row else None
    custom = isinstance(v, (int, float)) and not isinstance(v, bool) and v >= 0
    budget = float(v) if custom else default_usd()
    cur.execute("select * from tenant_budget_usage(%s::numeric)", (cap_usd(),))
    usage = cur.fetchone()
    spent, held = float(usage["spent"]), float(usage["held"])
    return {
        "budget_usd": budget,
        "spent_usd": round(spent, 6),
        "held_usd": held,
        "remaining_usd": round(max(budget - spent - held, 0), 6),
        "calls": int(usage["calls"]),
        "hard_stop": float(usage["hard_remaining"]) < minimum_read_usd(),
        "source": "setting" if custom else "default",
    }


def floor_usd() -> float:
    """The lowest budget an admin may set (env AI_TENANT_BUDGET_MIN_USD; code default 0, the live compose sets 5)."""
    try:
        return float(os.environ.get("AI_TENANT_BUDGET_MIN_USD", 0))
    except ValueError:
        return 0.0


def over(state: dict, worst_usd: float = 0.0) -> bool:
    """At the budget (spent has reached it), or this call's worst case would pass it. The one test for the call
    guard, the state route and the control view."""
    return state["remaining_usd"] <= 0 or worst_usd > state["remaining_usd"]
