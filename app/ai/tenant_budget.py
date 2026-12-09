"""Per-tenant monthly AI budget (no schema change): the second guard beside the site cap.

The budget is the client's settings row `ai.budget_usd_month` (a number, US dollars). No row: DEFAULT_USD, from env
AI_TENANT_BUDGET_USD_MONTH. The app holds no revenue figure, so the data room's rule (a per-tenant AI cap of 4% of
MRR: $450 and $950 for the two seeded clients in the course unit-economics note) cannot be computed here; the default is the lower
of the two, $450, a safe constant. Owner to confirm the per-client numbers; set them with PUT /api/admin/ai-control.

Spend is the sum of keep.ai_usage.cost_usd of this client (each row carries client_id; budget_settle writes
ctx_client()) over the runs created since the first day of the month (UTC), through ai_usage_sum, which is
scoped to the caller's client. Holds in flight are not counted: the check is spent + this call's worst case.
"""

from __future__ import annotations

import os

KEY = "ai.budget_usd_month"
MAX_USD = 100000.0


def default_usd() -> float:
    try:
        return float(os.environ.get("AI_TENANT_BUDGET_USD_MONTH", 450))
    except ValueError:
        return 450.0


def read(cur, client_id: str) -> dict:
    """{"budget_usd", "spent_usd", "remaining_usd", "calls", "source"} for one client, this month. `cur` is any
    role that may read settings and keep.ai_usage (r_user)."""
    cur.execute("select value from settings where client_id = %s and key = %s", (client_id, KEY))
    row = cur.fetchone()
    v = row["value"] if row else None
    custom = isinstance(v, (int, float)) and not isinstance(v, bool) and v >= 0
    budget = float(v) if custom else default_usd()
    # per run, through ai_usage_sum (which r_ai may call; r_ai may not read keep.ai_usage): this client's runs of the
    # month. A call with no run (a criteria draft) is not in it: its cost is small and the site cap still holds it.
    cur.execute(
        """select coalesce(sum(u.cost_usd), 0)::float8 as spent, coalesce(sum(u.calls), 0)::int as calls
           from runs r cross join lateral ai_usage_sum(r.id, null) u
           where r.created_at >= date_trunc('month', now() at time zone 'utc') at time zone 'utc'"""
    )
    s = cur.fetchone()
    spent = float(s["spent"])
    return {
        "budget_usd": budget,
        "spent_usd": round(spent, 6),
        "remaining_usd": round(max(budget - spent, 0), 6),
        "calls": int(s["calls"]),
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
    return state["spent_usd"] >= state["budget_usd"] or state["spent_usd"] + worst_usd > state["budget_usd"]
