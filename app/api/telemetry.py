"""Telemetry for the FDE Inspector: client UI events in, one JSON stream of server and UI events out.

POST /api/telemetry/events   a batch of UI events (strict: app/core/telemetry_registry.py), stored as `ui.event`
GET  /api/telemetry/stream   the last events of the caller's client as the one envelope, `since` cursor, oldest first
GET  /api/telemetry/registry the registry (names, prop keys, metrics) for the web client
Admin and recruiter only. A guest has its own cookie and never reaches these routes (401).
"""

from __future__ import annotations

import threading
import time
from collections import defaultdict, deque

from fastapi import APIRouter, Depends
from pydantic import BaseModel

from app.api.common import event
from app.api.errors import ApiError
from app.api.session import current, user_tx
from app.core import telemetry_registry as reg

router = APIRouter()


class BatchIn(BaseModel):
    events: list | None = None


ROLES = ("admin", "recruiter")
_sent: dict[str, deque] = defaultdict(deque)
_lock = threading.Lock()


def _allowed(facts: dict) -> None:
    if facts.get("role") not in ROLES:
        raise ApiError(403, "not_allowed", "The inspector is for admins and recruiters.")


def _rate(user_id: str, n: int, now: float | None = None) -> None:
    """At most RATE_PER_MIN events a minute per user; the whole batch is refused when it would go over."""
    now = time.monotonic() if now is None else now
    with _lock:
        q = _sent[str(user_id)]
        while q and now - q[0] > 60:
            q.popleft()
        if len(q) + n > reg.RATE_PER_MIN:
            raise ApiError(429, "too_many_events", "Too many events a minute. Slow down.")
        q.extend([now] * n)


@router.get("/api/telemetry/registry")
def registry(facts: dict = Depends(current)):
    _allowed(facts)
    return reg.export()


@router.post("/api/telemetry/events", status_code=202)
def post_events(body: BatchIn, facts: dict = Depends(current)):
    _allowed(facts)
    items = body.events
    if not isinstance(items, list) or not items:
        raise ApiError(422, "bad_batch", "Send {events: [...]} with at least one event.", field="events")
    if len(items) > reg.MAX_BATCH:
        raise ApiError(422, "batch_too_large", f"At most {reg.MAX_BATCH} events in one batch.", field="events")
    clean, faults = [], []
    for i, ev in enumerate(items):
        try:
            clean.append(reg.validate_ui(ev))
        except reg.Rejected as e:
            faults.append({"index": i, "code": e.code, "detail": e.detail})
    if faults:  # all or nothing: one bad event refuses the batch and names the faults (never the value)
        raise ApiError(
            422,
            "event_rejected",
            "An event is not in the registry or holds a value that is not allowed.",
            extra={"faults": faults},
        )
    _rate(facts["user_id"], len(clean))
    with user_tx(facts) as cur:
        for c in clean:
            event(cur, "ui.event", {"event": c["event"], "flow": c["flow"], "step": c["step"], **c["props"]})
    return {"accepted": len(clean)}


# U6: a recruiter never sees AI cost, model or row ids. These prop keys are dropped from every row for a non-admin.
HIDDEN_FROM_RECRUITER = {
    "cost_usd",
    "ai_calls",
    "model",
    "input_tokens",
    "output_tokens",
    "usage_id",
    "job_id",
    "run_id",
    "subject_key",
    "decision_id",
    "source_id",
    "receipt_id",
    "tag_id",
    "spent_usd",
    "warn_usd",
    "old_usd",
    "new_usd",
}


def envelope(row: dict, tenant: str, admin: bool = True) -> dict:
    e = _envelope(row, tenant)
    if not admin:
        e["props"] = {k: v for k, v in e["props"].items() if k not in HIDDEN_FROM_RECRUITER}
    return e


def _envelope(row: dict, tenant: str) -> dict:
    """One stored event as {id, ts, tenant, role, event, flow, step, props, metrics}. Ids, counts and codes only."""
    d = dict(row["details"] or {})
    base = {
        "id": row["id"],
        "ts": row["at"].isoformat(),
        "tenant": tenant,
        "role": row["actor_role"],
        "source": "ui" if row["name"] == "ui.event" else "server",
    }
    if row["name"] == "ui.event":
        name, flow, step = d.pop("event", "?"), d.pop("flow", None), d.pop("step", None)
        return {**base, "event": name, "flow": flow, "step": step, "props": d, "metrics": reg.metrics_of(name)}
    names = reg.server_names().get(row["name"])
    if not names:  # a stored event the registry does not map: shown as it is, with no metric
        return {**base, "event": row["name"], "flow": "server", "step": "other", "props": d, "metrics": []}
    want = reg.TENANT_FLOW.get(tenant)  # one stored name can feed a flow of each tenant: the tenant's own flow wins
    name = reg.refusal_event(d.get("reason")) if row["name"] == "ai.call_refused" else None
    name = name or next((n for n in names if reg.REGISTRY[n]["flow"] == want), names[0])
    if row["name"] == "shortlist.changed":
        name = "shortlist.added" if d.get("on") else "shortlist.removed"
    for old, new in reg.RENAME.get(row["name"], {}).items():
        if old in d:
            d[new] = d.pop(old) * (1000 if old == "seconds" else 1)
    if row["name"] == "run.finished":
        d["count"] = d.get("total")
    for col in ("job_id", "run_id", "subject_key"):
        if row.get(col):
            d[col] = str(row[col])
    r = reg.REGISTRY[name]
    return {**base, "event": name, "flow": r["flow"], "step": r["step"], "props": d, "metrics": list(r["metrics"])}


@router.get("/api/telemetry/stream")
def stream(since: int = 0, limit: int = 100, facts: dict = Depends(current)):
    """Events after `since` (an id), oldest first; with no `since`, the last `limit`. `cursor` is the id to ask from next."""
    _allowed(facts)
    limit = max(1, min(int(limit), 500))
    with user_tx(facts) as cur:  # row security keeps it to the caller's client, jobs and units
        cur.execute("select code from clients where id = %s", (facts["client_id"],))
        tenant = (cur.fetchone() or {}).get("code") or ""
        if since > 0:
            cur.execute(
                "select id, at, name, actor_role, details, job_id, run_id, subject_key from events"
                " where id > %s order by id limit %s",
                (since, limit),
            )
            rows = cur.fetchall()
        else:
            cur.execute(
                "select id, at, name, actor_role, details, job_id, run_id, subject_key from events"
                " order by id desc limit %s",
                (limit,),
            )
            rows = cur.fetchall()[::-1]
    items = [envelope(r, tenant, facts.get("role") == "admin") for r in rows]
    return {"items": items, "cursor": items[-1]["id"] if items else since}
