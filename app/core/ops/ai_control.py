"""Per-client AI control: the kill switch and the demo fault switch (no schema change).

Two rows of the existing `settings` table, per client, so one client's switch never reaches another (row-level
security by client):
    ai.enabled  true | {"enabled": false, "until"}  off: the AI is off for this client until `until` (screening goes on
                                  by rules only); past `until` it is on again (read-time expiry, like a fault)
    ai.fault    {"mode", "until"} mode timeout | invalid | low_confidence; `until` an ISO time. A fault that is past
                                  its `until` counts as none (read-time expiry), so a live demo cannot stay broken.

read(cur) -> {"enabled", "fault", "fault_until", "fallback"}; `fallback` is the one word the AI part acts on:
    None (AI on, no fault) | "off" | "timeout" | "invalid" | "low_confidence".
set_control(cur, facts, enabled, fault, minutes) is the one write: admin roles only, one `settings.changed` event
(area ai; codes only, no person, no free text).
"""

from __future__ import annotations

import json
import os
from datetime import datetime, timedelta, timezone

from app.ai import tenant_budget
from app.core.errors import Refused
from app.core.runstate import event

FAULTS = ("none", "timeout", "invalid", "low_confidence")
DEFAULT_MINUTES, MAX_MINUTES = 15, 60
ADMIN_ROLES = tuple(r.strip() for r in os.environ.get("AI_CONTROL_ROLES", "admin").split(",") if r.strip())
FORBIDDEN = Refused(403, "forbidden", "Only an admin can switch the AI on or off or force a failure.")


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _until(v) -> datetime | None:
    try:
        u = datetime.fromisoformat(str(v))
    except ValueError:
        return None
    return u if u.tzinfo else u.replace(tzinfo=timezone.utc)


def faults_on() -> bool:
    return os.environ.get("AI_FAULTS", "off").lower() in ("on", "1", "true")


def read(cur) -> dict:
    cur.execute("select key, value from settings where key in ('ai.enabled', 'ai.fault')")
    rows = {r["key"]: r["value"] for r in cur.fetchall()}
    enabled, off_until = True, None  # no row: on
    e = rows.get("ai.enabled")
    if isinstance(e, dict) and e.get("enabled") is False:
        u = _until(e.get("until"))
        if u and u > _now():
            enabled, off_until = False, u.isoformat(timespec="seconds")
    fault, until = "none", None
    f = rows.get("ai.fault")
    if isinstance(f, dict) and f.get("mode") in FAULTS[1:]:
        u = _until(f.get("until"))
        if u and u > _now():
            fault, until = f["mode"], u.isoformat(timespec="seconds")
    fallback = "off" if not enabled else (fault if fault != "none" else None)
    return {"enabled": enabled, "off_until": off_until, "fault": fault, "fault_until": until, "fallback": fallback}


UNSET = object()


def set_control(cur, facts: dict, enabled, fault, minutes, budget=UNSET) -> dict:
    if facts.get("role") not in ADMIN_ROLES:
        raise FORBIDDEN
    if enabled is None and fault is None and budget is UNSET:
        raise Refused(
            422,
            "bad_request",
            "Send enabled (true or false), fault (none, timeout, invalid, low_confidence) or budget_usd_month.",
        )
    if enabled is not None and not isinstance(enabled, bool):
        raise Refused(422, "bad_request", "This is on or off.", "enabled")
    if fault not in (None, "none") and fault in FAULTS and not faults_on():
        raise Refused(403, "faults_disabled", "Forced faults are switched off on this stack.")
    if fault is not None and fault not in FAULTS:
        raise Refused(422, "bad_request", "The fault is none, timeout, invalid or low_confidence.", "fault")
    if budget is not UNSET and budget is not None and (
        isinstance(budget, bool)
        or not isinstance(budget, (int, float))
        or not tenant_budget.floor_usd() <= budget <= 100000
    ):
        raise Refused(
            422,
            "bad_request",
            f"The monthly budget is a number of US dollars from {tenant_budget.floor_usd():g} to 100000.",
            "budget_usd_month",
        )
    mins = DEFAULT_MINUTES if minutes is None else minutes
    if isinstance(mins, bool) or not isinstance(mins, int) or not 1 <= mins <= MAX_MINUTES:
        raise Refused(422, "bad_request", f"Minutes is a whole number from 1 to {MAX_MINUTES}.", "minutes")
    cid = facts["client_id"]
    if enabled is not None:
        cur.execute(
            """insert into settings (client_id, key, value) values (%s, 'ai.enabled', %s::jsonb)
               on conflict (client_id, key) do update set value = excluded.value""",
            (
                cid,
                json.dumps(
                    True
                    if enabled
                    else {"enabled": False, "until": (_now() + timedelta(minutes=mins)).isoformat(timespec="seconds")}
                ),
            ),
        )
        event(
            cur,
            "settings.changed",
            {"area": "ai", "change": "on" if enabled else "off", "count": 1, "key": "ai.enabled"},
        )
    if budget is not UNSET:
        cur.execute(
            """insert into settings (client_id, key, value) values (%s, 'ai.budget_usd_month', %s::jsonb)
               on conflict (client_id, key) do update set value = excluded.value""",
            (cid, json.dumps(budget)),
        )
        event(cur, "settings.changed", {"area": "ai", "change": "budget", "count": 1, "key": "ai.budget_usd_month"})
    if fault is not None:
        value = (
            None
            if fault == "none"
            else {"mode": fault, "until": (_now() + timedelta(minutes=mins)).isoformat(timespec="seconds")}
        )
        cur.execute(
            """insert into settings (client_id, key, value) values (%s, 'ai.fault', %s::jsonb)
               on conflict (client_id, key) do update set value = excluded.value""",
            (cid, json.dumps(value)),
        )
        event(cur, "settings.changed", {"area": "ai", "change": "fault_" + fault, "count": 1, "key": "ai.fault"})
    return read(cur)
