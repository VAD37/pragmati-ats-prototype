"""The telemetry contract: one JSON envelope for server events and client UI events, and the registry of every
allowed event name, its allowed prop keys and the metric it feeds (E-E-S, HEART, business KPI).

Envelope: {ts, tenant, role, event, flow, step, props, metrics[]}. `metrics` holds strings "FRAMEWORK.dimension.name".
A server event is a row of `events` seen through SERVER_MAP; a client UI event is stored as the one event name
`ui.event` (details: event, flow, step + the prop keys) so no new table is needed. Props are ids, counts, flags and
short codes only: never a name, email, phone, URL or free text (the same rule as the events table, events.md).
"""

from __future__ import annotations

import re

from app.modules import telemetry_flows as _fl  # the flows of the clients: names, tenant map and their own events

# One short value: letters, digits and _ . : + - (the events table's own `code` rule, 64 characters at most).
CODE_RE = re.compile(r"^[A-Za-z0-9_.:+-]{1,64}$")
MAX_LEN = 64
MAX_BATCH = 25  # events in one POST
RATE_PER_MIN = 120  # events per user session per minute

# prop key -> type. Must equal the `ui.event` keys in db/schema.sql (checked by tests/unit/test_telemetry.py).
PROP_TYPES = {
    "count": "num",
    "ms": "num",
    "people": "num",
    "position": "num",
    "score": "num",
    "on": "bool",
    "band": "code",
    "level": "code",
    "reason": "code",
    "kind": "code",
    "screen": "code",
    "purpose": "code",
    "job_id": "code",
    "run_id": "code",
    "subject_key": "code",
    "result": "code",
}
# Props with a closed list of values: anything else is refused (so a name can never ride in them).
ENUMS = {
    "band": {"strong", "good", "partial", "low", "none"},
    "level": {"anonymous", "masked", "original"},
    "result": {"pass", "missing"},
}
ENUMS.update(
    {
        "screen": {
            "home",
            "jobs",
            "job",
            "cvs",
            "list",
            "shortlists",
            "links",
            "runs",
            "activity",
            "settings",
            "other",
        },
        "reason": {"network", "timeout", "server", "validation", "permission", "unknown"},
        "kind": {"upload", "rescreen", "reapply", "template", "scratch"},
        "purpose": {"criteria_draft", "screen_cv", "rescreen", "other"},
    }
)
# Ids are UUIDs, nothing else: a name or a token cannot ride in an id prop.
UUID_PROPS = {"job_id", "run_id", "subject_key"}
# Each number prop has its own bound (inclusive): a phone number cannot ride in a number prop.
NUM_BOUNDS = {"count": (0, 100000), "ms": (0, 3600000), "people": (0, 1000), "position": (0, 10000), "score": (1, 5)}
ENVELOPE_KEYS = ("event", "flow", "step")  # stored in details next to the props

FLOW = _fl.FLOW  # the first client's critical path: job to guest answer
SECOND_FLOW = _fl.SECOND_FLOW
TENANT_FLOW = _fl.TENANT_FLOW

# name -> {source, flow, step, props, metrics, server (the stored event name, when source is server)}
# source: "server" (written by the backend, never accepted from the browser), "ui" (browser), "both".
_E = {
    # ---- critical path -------------------------------------------------------------------------------------------
    "job.created": dict(
        source="server",
        server="job.made",
        step="1_job",
        props=["kind"],
        metrics=["EES.effectiveness.task_started", "HEART.adoption", "KPI.jobs_opened"],
    ),
    "cvs.uploaded": dict(
        source="server",
        server="run.received",
        step="2_upload",
        props=["kind", "count"],
        metrics=["EES.efficiency.cvs_per_batch", "HEART.engagement", "KPI.cvs_intake"],
    ),
    "screen.run.started": dict(
        source="server",
        server="run.started",
        step="3_screen",
        props=["kind"],
        metrics=["EES.efficiency.time_to_shortlist.start", "HEART.engagement"],
    ),
    "screen.run.done": dict(
        source="server",
        server="run.finished",
        step="3_screen",
        props=["count", "ms", "ok", "kind"],
        metrics=[
            "EES.efficiency.time_to_shortlist",
            "EES.effectiveness.run_success",
            "KPI.screening_hours_saved",
            "KPI.cost_per_cv",
        ],
    ),
    "band.viewed": dict(
        source="ui",
        step="4_band",
        props=["band", "job_id", "subject_key", "position", "ms"],
        metrics=["EES.efficiency.time_to_first_decision", "HEART.engagement"],
    ),
    "reason.opened": dict(
        source="ui",
        step="5_reason",
        props=["band", "job_id", "subject_key", "ms"],
        metrics=["EES.satisfaction.trust_in_reason", "HEART.engagement", "KPI.explainability_use"],
    ),
    "shortlist.added": dict(
        source="both",
        server="shortlist.changed",
        step="6_shortlist",
        props=["job_id", "subject_key", "count", "band", "ms"],
        metrics=["EES.effectiveness.task_done", "HEART.adoption", "KPI.shortlists_made"],
    ),
    "shortlist.removed": dict(
        source="both",
        server="shortlist.changed",
        step="6_shortlist",
        props=["job_id", "subject_key", "count"],
        metrics=["EES.effectiveness.error_recovery", "HEART.retention"],
    ),
    "guest.link_sent": dict(
        source="server",
        server="link.made",
        step="7_guest_link",
        props=["level", "people", "kind"],
        metrics=["EES.effectiveness.handoff_done", "HEART.task_success", "KPI.hiring_manager_reach"],
    ),
    "guest.answered": dict(
        source="server",
        server="review.answered",
        step="8_guest_answer",
        props=["kind", "count"],
        metrics=["EES.effectiveness.loop_closed", "HEART.task_success", "KPI.time_to_manager_answer"],
    ),
    # ---- client-only satisfaction and reliability ------------------------------------------------------------------
    "rating.given": dict(
        source="ui",
        step="9_feedback",
        props=["score", "screen"],
        metrics=["EES.satisfaction.rating", "HEART.happiness", "KPI.csat"],
    ),
    "error.shown": dict(
        source="ui",
        step="any",
        props=["reason", "screen"],
        metrics=["EES.effectiveness.error_rate", "HEART.happiness", "KPI.reliability"],
    ),
    "inspector.toggled": dict(
        source="ui", step="any", props=["on", "screen"], metrics=["HEART.adoption", "KPI.transparency_use"]
    ),
    "ai.off": dict(
        server="ai.call_refused",
        source="both",
        step="any",
        props=["on", "screen"],
        metrics=["EES.effectiveness.manual_fallback", "KPI.reliability"],
    ),
    # ---- guardrails (server only; counts and codes, never CV text) ---------------------------------------------------
    "pii.masked": dict(
        source="server",
        server="cv.identity_hidden",
        step="guardrail",
        props=["count"],
        metrics=["GUARD.privacy.pii_masked", "KPI.compliance"],
    ),
    "pii.blocked": dict(
        source="server",
        server="ai.call_blocked",
        step="guardrail",
        props=["reason", "purpose"],
        metrics=["GUARD.privacy.pii_blocked", "KPI.compliance"],
    ),
    "injection.flagged": dict(
        source="server",
        server="cv.instruction_flagged",
        step="guardrail",
        props=["count", "kind"],
        metrics=["GUARD.safety.injection_flagged", "KPI.trust"],
    ),
    "schema.rejected": dict(
        source="server",
        server="ai.schema_rejected",
        step="guardrail",
        props=["purpose"],
        metrics=["GUARD.reliability.schema_rejected", "KPI.reliability"],
    ),
    "budget.held": dict(
        source="server",
        server="ai.call_refused",
        step="guardrail",
        props=["reason", "purpose"],
        metrics=["GUARD.cost.budget_held", "KPI.cost_control"],
    ),
    "ai.fallback": dict(
        source="server",
        server="ai.fallback",
        step="guardrail",
        props=["reason", "purpose"],
        metrics=["GUARD.reliability.ai_fallback", "KPI.reliability"],
    ),
}
_E.update(_fl.SECOND_EVENTS)
REGISTRY: dict[str, dict] = {
    k: {**v, "flow": v.get("flow") or (FLOW if v["step"] != "guardrail" else "guardrails")} for k, v in _E.items()
}
# Server event props: the stored `details` keys are passed through, renamed where the registry says (details key -> prop).
RENAME = {
    "cv.instruction_flagged": {"lines": "count", "by": "kind"},
    "cv.identity_hidden": {},
    "run.finished": {"seconds": "ms"},
}
CRITICAL_PATH = [
    "job.created",
    "cvs.uploaded",
    "screen.run.started",
    "screen.run.done",
    "band.viewed",
    "reason.opened",
    "shortlist.added",
    "guest.link_sent",
    "guest.answered",
]
SECOND_PATH = list(_fl.SECOND_EVENTS)
GUARDRAILS = [
    "pii.masked",
    "pii.blocked",
    "injection.flagged",
    "schema.rejected",
    "budget.held",
    "ai.fallback",
    "ai.off",
]

_URL = re.compile(r"(https?:|www\.|\w\.(com|net|org|io|vn)\b|/)", re.I)
_UUID = re.compile(r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$")
_EMAIL = re.compile(r"@")
_PHONE = re.compile(r"(\+?\d[\d\s().-]{6,}\d)")


class Rejected(ValueError):
    """An event the contract refuses. `code` is short; the message names the key, never the value."""

    def __init__(self, code: str, detail: str):
        super().__init__(f"{code}: {detail}")
        self.code, self.detail = code, detail


def looks_personal(v: str) -> str | None:
    """Why a string value looks like personal data or free text, or None."""
    if len(v) > MAX_LEN:
        return "too_long"
    if _UUID.match(v):
        return None
    if _EMAIL.search(v):
        return "email"
    if _URL.search(v):
        return "url"
    if _PHONE.search(v):
        return "phone"
    if " " in v or not CODE_RE.match(v):
        return "free_text"
    return None


def refusal_event(reason: object) -> str:
    """The registry name of a stored `ai.call_refused` by its reason: a budget hold, the tenant's switch, or an injected fault."""
    r = reason if isinstance(reason, str) else ""
    if r == "switch_off":
        return "ai.off"
    if r.startswith("fault_"):
        return "ai.fallback"
    return "budget.held"  # budget, tenant_budget and any older reason


def server_names() -> dict[str, list[str]]:
    """stored event name -> registry names that read it."""
    out: dict[str, list[str]] = {}
    for k, v in REGISTRY.items():
        if v.get("server"):
            out.setdefault(v["server"], []).append(k)
    return out


def validate_ui(ev: object) -> dict:
    """One client event -> {event, flow, step, props}, or Rejected. Strict: unknown name, unknown prop key, a server-only
    name, a wrong type, or any value that looks like an email, phone, URL, a person's name or long text."""
    if not isinstance(ev, dict):
        raise Rejected("bad_shape", "event is not an object")
    extra = set(ev) - {"event", "props", "ts"}
    if extra:
        raise Rejected("unknown_field", sorted(extra)[0])
    name = ev.get("event")
    reg = REGISTRY.get(name) if isinstance(name, str) else None
    if reg is None:
        raise Rejected("unknown_event", str(name)[:40] if isinstance(name, str) and CODE_RE.match(name) else "?")
    if reg["source"] == "server":
        raise Rejected("server_only_event", name)
    props = ev.get("props", {})
    if not isinstance(props, dict):
        raise Rejected("bad_props", "props is not an object")
    clean: dict = {}
    for k, v in props.items():
        if k not in reg["props"] or k not in PROP_TYPES:
            raise Rejected("unknown_prop", f"{name}.{str(k)[:30]}")
        t = PROP_TYPES[k]
        if v is None:
            continue
        if t == "num":
            lo, hi = NUM_BOUNDS[k]
            if isinstance(v, bool) or not isinstance(v, (int, float)) or not lo <= v <= hi:
                raise Rejected("bad_value", f"{name}.{k} must be a number from {lo} to {hi}")
            if v != int(v):
                raise Rejected("bad_value", f"{name}.{k} must be a whole number")
            v = int(v)
        elif t == "bool":
            if not isinstance(v, bool):
                raise Rejected("bad_value", f"{name}.{k} must be true or false")
        else:
            if not isinstance(v, str):
                raise Rejected("bad_value", f"{name}.{k} must be a short code")
            if k in UUID_PROPS:
                if not _UUID.match(v):
                    raise Rejected("bad_value", f"{name}.{k} must be an id")
            elif k not in ENUMS or v not in ENUMS[k]:
                raise Rejected("bad_value", f"{name}.{k} not an allowed value")
            why = looks_personal(v)
            if why:
                raise Rejected("personal_or_long_value", f"{name}.{k} {why}")
        clean[k] = v
    return {"event": name, "flow": reg["flow"], "step": reg["step"], "props": clean}


def metrics_of(name: str) -> list[str]:
    reg = REGISTRY.get(name)
    return list(reg["metrics"]) if reg else []


def export() -> dict:
    """The registry as JSON for the web client and the Inspector."""
    return {
        "flow": FLOW,
        "max_batch": MAX_BATCH,
        "rate_per_min": RATE_PER_MIN,
        "max_len": MAX_LEN,
        "prop_types": PROP_TYPES,
        "enums": {k: sorted(v) for k, v in ENUMS.items()},
        "num_bounds": NUM_BOUNDS,
        "critical_path": CRITICAL_PATH,
        "second_path": SECOND_PATH,
        "tenant_flow": TENANT_FLOW,
        "guardrails": GUARDRAILS,
        "events": {
            k: {
                "source": v["source"],
                "flow": v["flow"],
                "step": v["step"],
                "props": v["props"],
                "metrics": v["metrics"],
            }
            for k, v in REGISTRY.items()
        },
    }
