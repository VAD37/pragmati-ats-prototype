"""The flows of the two clients that have a telemetry path, and the tenant that owns each. Client names live here and
not in app/core (the core stays general). Read by app/core/telemetry_registry.py."""

from __future__ import annotations

FLOW = "silico_screening"
SECOND_FLOW = "carbon_review"  # position check, masked link, reviewer decision
TENANT_FLOW = {"carbon": SECOND_FLOW, "silico": FLOW}

SECOND_EVENTS = {
    "hcm.checked": dict(
        source="ui",
        flow=SECOND_FLOW,
        step="c1_position_check",
        props=["result", "job_id", "ms"],
        metrics=["EES.effectiveness.position_check_done", "KPI.headcount_compliance", "HEART.task_success"],
    ),
    "link.sent": dict(
        source="server",
        server="link.made",
        flow=SECOND_FLOW,
        step="c2_masked_link",
        props=["level", "people", "kind"],
        metrics=["EES.effectiveness.masked_handoff_done", "HEART.task_success", "KPI.privacy_by_default"],
    ),
    "link.opened": dict(
        source="server",
        server="link.opened",
        flow=SECOND_FLOW,
        step="c3_link_opened",
        props=["level", "first"],
        metrics=["EES.efficiency.time_to_reviewer_open", "HEART.engagement", "KPI.time_to_manager_answer"],
    ),
    "decision.logged": dict(
        source="server",
        server="review.answered",
        flow=SECOND_FLOW,
        step="c4_decision",
        props=["value", "comment_chars"],
        metrics=["EES.effectiveness.decision_logged", "HEART.task_success", "KPI.audit_trail"],
    ),
}
