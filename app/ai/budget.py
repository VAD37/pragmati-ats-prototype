"""The budget guard (docs/ai-model-budget.md, security design question 6).

Before a call: hold its worst case. Refused when spent + held + this call would pass the limit, or when the limit
is already reached. The limit is the lowest of the client's own limit (keep.client_limits, set on the cost page),
the site's (keep.budget.limit_usd, which no screen changes) and AI_BUDGET_USD: budget_get() gives the first two.
The evaluation ledger (evals/ledger.jsonl) is in keep.budget.spent_usd: init loads it as spent. After the call: settle at the real cost,
which stores the usage row. At AI_BUDGET_WARN_USD: one warning (log and a budget.warned event) per process.

Every paid real call is also added to {AI_LEDGER_DIR}/spend.jsonl, on its own volume, so spend survives a wipe.
"""
from __future__ import annotations

import json
import logging
import os
from datetime import datetime, timezone
from pathlib import Path

from app.ai import tenant_budget

log = logging.getLogger("ai.budget")
_warned = {"done": False}


def env_usd(name: str, default: float) -> float:
    try:
        return float(os.environ.get(name, default))
    except ValueError:
        return default


def state(cur) -> dict:
    cur.execute("select * from budget_get()")
    r = cur.fetchone() or {}
    limit = min(float(r.get("site_limit_usd", r.get("limit_usd", 10))), env_usd("AI_BUDGET_USD", 10.0))
    warn = min(float(r.get("warn_usd") or 8), env_usd("AI_BUDGET_WARN_USD", 8.0))
    return {"limit": limit, "warn": warn, "spent": float(r.get("spent_usd") or 0), "held": float(r.get("held_usd") or 0)}


def hold(cur, call_key: str, usd: float) -> tuple[bool, dict]:
    """True when the money is held. One update in the database refuses past its own limit too."""
    s = state(cur)
    if not s["held"] and (s["spent"] >= s["limit"] or s["spent"] + usd > s["limit"]):
        return False, s
    cur.execute("select budget_hold(%s::text, %s::numeric, %s::numeric, %s::numeric) as ok",
                (call_key, usd, tenant_budget.default_usd(), s["limit"]))
    return bool(cur.fetchone()["ok"]), s


def settle(cur, call_key: str, usage: dict) -> str:
    """Releases the hold, adds the cost to spent and stores the keep.ai_usage row. Returns its id."""
    cur.execute("select budget_settle(%s::text, %s::jsonb)::text as id", (call_key, json.dumps(usage)))
    return cur.fetchone()["id"]


def maybe_warn(cur) -> None:
    if _warned["done"]:
        return
    s = state(cur)
    if s["spent"] >= s["warn"]:
        _warned["done"] = True
        log.warning("AI spend $%.4f has reached the warning line $%.2f (limit $%.2f)", s["spent"], s["warn"], s["limit"])
        cur.execute("select event_add('budget.warned', %s::jsonb)",
                    (json.dumps({"spent_usd": round(s["spent"], 6), "warn_usd": s["warn"]}),))


def spend_file(row: dict) -> None:
    """Appends one paid call to the spend file. Never raises: the database row is the main record."""
    d = os.environ.get("AI_LEDGER_DIR")
    if not d or not row.get("cost_usd"):
        return
    try:
        p = Path(d)
        p.mkdir(parents=True, exist_ok=True)
        row = {"ts": datetime.now(timezone.utc).isoformat(timespec="seconds"), **row}
        with (p / "spend.jsonl").open("a", encoding="utf-8") as f:
            f.write(json.dumps(row, ensure_ascii=False) + "\n")
    except OSError as e:
        log.warning("spend file not written: %s", type(e).__name__)
