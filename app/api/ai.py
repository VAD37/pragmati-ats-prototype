"""The AI agents' telemetry (owner: "there is telemetry to check AI agents run"): the calls of this client, one row
each, and their totals; the mode and model the AI part answers with now. Never a prompt, a reply or CV text.
Reads through the database functions `ai_calls_list` and `ai_calls_totals` (api.md section 5, "AI calls")."""

from __future__ import annotations

import os
import threading
import time

import httpx
from typing import Any

from fastapi import APIRouter, Depends
from pydantic import BaseModel

from app.api.common import uid
from app.api.session import current, user_tx
from app.ai import calls, tenant_budget
from app.core.ops import ai_control

router = APIRouter()

AI_HEALTH_URL = os.environ.get("AI_HEALTH_URL", "http://ai:9102/health")
_seen: dict = {"at": 0.0, "mode": None}


def current_ai() -> dict:
    """{mode, model}: what the AI part answers with now. `mode` is `mock` or `real`; `model` is `mock` in mock mode,
    else the one model the product calls. Asked of the AI part (it may fall back to the mock when it has no key), with
    the api's own setting as the fallback. Kept for 10 seconds."""
    now = time.monotonic()
    if _seen["mode"] is None or now - _seen["at"] > 10:
        mode = None
        try:
            r = httpx.get(AI_HEALTH_URL, timeout=1.5)
            mode = r.json().get("mode") if r.status_code == 200 else None
        except (httpx.HTTPError, ValueError):
            mode = None
        mode = mode or os.environ.get("AI_MODE", "mock")
        _seen.update(at=now, mode="real" if mode == "real" else "mock")

    return {"mode": _seen["mode"], "model": calls.MODEL if _seen["mode"] == "real" else "mock"}


_up: dict = {"at": 0.0, "up": True}
_up_lock = threading.Lock()


def ai_up() -> bool:
    """Does the AI part answer its health route? One outside call at most every 5 seconds for the whole api process,
    whoever asks and however many pages poll: the others read the last answer (a poll must not cost a scrape)."""
    now = time.monotonic()
    if now - _up["at"] > 5 and _up_lock.acquire(blocking=False):
        try:
            try:
                _up["up"] = httpx.get(AI_HEALTH_URL, timeout=1.5).status_code == 200
            except httpx.HTTPError:
                _up["up"] = False
            _up["at"] = time.monotonic()
        finally:
            _up_lock.release()
    return bool(_up["up"])


@router.get("/api/ai/state")
def ai_state(run_id: str | None = None, facts: dict = Depends(current)):
    """The light poll of the run page: is the AI part answering (`up`), and how many of this run's calls failed
    (`failed`, from the stored calls). Reads stored rows and a 5-second cached probe, never the metrics of 4 parts."""
    failed = 0
    with user_tx(facts) as cur:
        ctl = ai_control.read(cur)
        tb = tenant_budget.read(cur, facts["client_id"])
        if run_id:
            cur.execute("select coalesce(sum(failed), 0)::int as n from ai_calls_totals(%s, null)", (uid(run_id),))
            failed = int(cur.fetchone()["n"])
    # this client's switch shows through the same two states the run page already knows: `up: false` is the down
    # banner (AI off or a forced timeout), `failed > 0` the retry banner (a forced bad reply stored failed calls)
    up = ai_up() and ctl["fallback"] not in ("off", "timeout")
    mode = {
        None: "ok",
        "off": "off",
        "timeout": "fault_timeout",
        "invalid": "fault_invalid",
        "low_confidence": "fault_low_conf",
    }[ctl["fallback"]]
    control = _control_view(ctl, tb)
    if mode == "ok" and control["screening"] == "rules_only":
        mode = "budget_off"  # this client is at its monthly AI budget: rules only, the others go on
    elif mode == "ok" and tb["hard_stop"]:
        mode = "budget_blocked"  # site or cost-page cap; the run item records ai_budget_reached
    elif mode == "ok" and not up:
        mode = "down"
    return {"up": up, "failed": failed, "mode": mode, "control": control}


def _control_view(ctl: dict, tb: dict | None = None) -> dict:
    mode = {
        None: "ai",
        "off": "rules_only",
        "timeout": "rules_only",
        "invalid": "rules_only",
        "low_confidence": "needs_person",
    }[ctl["fallback"]]
    out = {
        "enabled": ctl["enabled"],
        "faults_allowed": ai_control.faults_on(),
        "fault": ctl["fault"],
        "fault_until": ctl["fault_until"],
        "screening": mode,
        "off_until": ctl["off_until"],
    }
    if tb:  # this client's month: its own budget and spend (no other client's), no person, no text
        out["tenant_budget"] = tb
        if mode == "ai":
            if tenant_budget.over(tb, tenant_budget.minimum_read_usd()):
                out["screening"] = "rules_only"
            elif tb["hard_stop"]:
                out["screening"] = "needs_person"
    return out


class AiControlIn(BaseModel, extra="forbid"):
    """Each key is checked by the operation, which names the field in its refusal."""

    enabled: Any = None
    fault: Any = None
    minutes: Any = None
    budget_usd_month: Any = None


@router.get("/api/admin/ai-control")
def ai_control_get(facts: dict = Depends(current)):
    with user_tx(facts) as cur:
        return _control_view(ai_control.read(cur), tenant_budget.read(cur, facts["client_id"]))


@router.put("/api/admin/ai-control")
def ai_control_put(payload: AiControlIn, facts: dict = Depends(current)):
    """Body: {enabled?: bool, fault?: none|timeout|invalid|low_confidence, minutes?: 1..60 (default 15), budget_usd_month?: number (null restores the default)}. Admin only."""
    f = payload.model_dump(exclude_unset=True)
    with user_tx(facts) as cur:
        ctl = ai_control.set_control(
            cur, facts, f.get("enabled"), f.get("fault"), f.get("minutes"), f.get("budget_usd_month", ai_control.UNSET)
        )
        return _control_view(ctl, tenant_budget.read(cur, facts["client_id"]))


def _mode(origin: str | None, model: str | None) -> str:
    return "mock" if origin == "mock" or model == "mock" else "real"


def _sums(r: dict) -> dict:
    return {
        "calls": int(r["calls"]),
        "reused": int(r["reused"]),
        "failed": int(r["failed"]),
        "input_tokens": int(r["input_tokens"]),
        "output_tokens": int(r["output_tokens"]),
        "cache_read_tokens": int(r["cache_read_tokens"]),
        "cache_write_tokens": int(r["cache_write_tokens"]),
        "cost_usd": float(r["cost_usd"]),
        "ms": int(r["ms"]),
    }


@router.get("/api/ai/calls")
def ai_calls(
    run_id: str | None = None,
    job_id: str | None = None,
    limit: int = 100,
    offset: int = 0,
    facts: dict = Depends(current),
):
    run = uid(run_id) if run_id else None
    job = uid(job_id) if job_id else None
    limit = max(1, min(limit, 500))
    with user_tx(facts) as cur:
        cur.execute("select * from ai_calls_list(%s, %s, %s, %s)", (run, job, limit, max(offset, 0)))
        rows = cur.fetchall()
        cur.execute("select * from ai_calls_totals(%s, %s)", (run, job))
        per_run = cur.fetchall()
    items = [
        {
            "id": r["id"],
            "at": r["at"],
            "run_id": r["run_id"],
            "job_id": r["job_id"],
            "cv": {"id": r["cv_id"], "subject_key": r["subject_key"]} if r["cv_id"] else None,
            "subject_key": r["subject_key"],
            "kind": {"read_cv": "read", "draft_criteria": "draft"}.get(r["purpose"], r["purpose"]),
            "model": r["model"],
            "mode": _mode(r["origin"], r["model"]),
            "input_tokens": r["input_tokens"],
            "output_tokens": r["output_tokens"],
            "cache_read_tokens": r["cache_read_tokens"],
            "cache_write_tokens": r["cache_write_tokens"],
            "cost_usd": float(r["cost_usd"]),
            "ms": r["ms"],
            "outcome": r["outcome"],
            "fail_code": r["fail_code"],
        }
        for r in rows
    ]
    runs = [{"run_id": r["run_id"], "mode": r["mode"], "model": r["model"], **_sums(r)} for r in per_run if r["run_id"]]
    total = {
        k: sum(x[k] for x in per_run)
        for k in (
            "calls",
            "reused",
            "failed",
            "input_tokens",
            "output_tokens",
            "cache_read_tokens",
            "cache_write_tokens",
            "cost_usd",
            "ms",
        )
    }
    total["cost_usd"] = float(total["cost_usd"])
    return {
        "items": items,
        "total": int(rows[0]["total"]) if rows else 0,
        "limit": limit,
        "offset": max(offset, 0),
        "runs": runs,
        "totals": total,
        "ai": current_ai(),
    }
