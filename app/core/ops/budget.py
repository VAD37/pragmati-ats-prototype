"""The AI spending limit of the caller's client (DONE step 6; gate 3 fix now 4).

set_limit(cur, facts, usd) -> the old limit. The database function does the work and the checks: only the
caller's client's limit changes, never the site's; from 0 up to the cap; once a minute per client; and it writes
budget.changed in that client with the user who did it. The cap is the lower of AI_BUDGET_USD and the site's
own limit, and no screen raises either.
"""

from __future__ import annotations

import os

import psycopg

from app.core.errors import Refused

CAPPED = Refused(422, "budget_capped", "That limit is above the AI budget. Enter a lower amount.", "limit_usd")


def cap_usd() -> float:
    try:
        return float(os.environ.get("AI_BUDGET_USD") or 10)
    except ValueError:
        return 10.0


def set_limit(cur, facts: dict, value: object) -> float:
    try:
        usd = float(str(value))  # anything a request body may hold: a missing one, a word or true is refused
    except (TypeError, ValueError):
        raise Refused(422, "bad_request", "Limit is missing or not a number.", "limit_usd") from None
    if usd != usd or usd < 0:  # NaN, or below zero
        raise Refused(422, "bad_request", "Limit is missing or not a number.", "limit_usd")
    if usd > cap_usd():
        raise CAPPED
    try:
        cur.execute("savepoint b")
        cur.execute("select budget_set_limit(%s::numeric, %s::numeric) as old", (usd, cap_usd()))
        old = float(cur.fetchone()["old"])
        cur.execute("release savepoint b")
    except psycopg.errors.ConfigurationLimitExceeded:
        cur.execute("rollback to savepoint b")
        raise Refused(429, "slow_down", "The budget was changed a moment ago. Wait a minute and try again.") from None
    except psycopg.errors.InvalidParameterValue:
        cur.execute("rollback to savepoint b")
        raise CAPPED from None
    return old


def spend(cur) -> dict:
    """The two figures every page shows for AI money, one query for all of them (Operations and the cost page read this):
    `own_usd` is what this client's own calls cost; `outside_product_usd` is the site's spend that belongs to no client
    (the evaluation ledger and checks made outside the product), counted apart and the same number for every client."""
    # The counts are of the calls this caller may see (a run of a unit they are not in is not theirs to list), the same
    # rule as the calls list, so the two pages agree; the money is the client's whole spend, which the limit is held against.
    cur.execute("""select count(*) filter (where status = 'ok' and vis) as calls, count(*) filter (where status = 'reused' and vis) as reused,
                          count(*) filter (where status = 'refused' and vis) as refused,
                          count(*) filter (where status = 'failed' and vis) as failed,
                          coalesce(sum(cost_usd), 0) as own
                   from (select u.status, u.cost_usd, (u.run_id is null or run_visible(u.run_id)) as vis
                         from keep.ai_usage u where u.client_id = ctx_client()) x""")
    own = cur.fetchone()
    cur.execute("select coalesce(sum(cost_usd), 0) as outside from keep.ai_usage where client_id is null")
    outside = cur.fetchone()["outside"]
    return {
        "calls": own["calls"],
        "reused": own["reused"],
        "refused": own["refused"],
        "failed": own["failed"],
        "own_usd": float(own["own"]),
        "outside_product_usd": float(outside),
    }
