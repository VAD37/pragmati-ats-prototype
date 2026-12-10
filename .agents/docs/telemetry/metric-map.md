# Telemetry metric map

Generated from `app/core/telemetry_registry.py` (regenerate with the snippet at the end). One envelope for server and UI events: `{ts, tenant, role, event, flow, step, props, metrics[]}`. Metric strings are `FRAMEWORK.dimension.name`: EES = effectiveness / efficiency / satisfaction, HEART = happiness, engagement, adoption, retention, task success, GUARD = guardrail evidence, KPI = business number.

Rules: a client event may carry only registered prop keys. Ids (`job_id`, `run_id`, `subject_key`) must be UUIDs. `band`, `level`, `result`, `screen`, `reason`, `kind` and `purpose` take a value from a closed list (`GET /api/telemetry/registry` lists them). Each number is an integer with its own range (`score` 1 to 5, `position` 0 to 10000, `people` 0 to 1000, `count` 0 to 100000, `ms` 0 to 3600000). So no free text is accepted at all. The filter cannot tell whether an id belongs to a person; it only checks the shape. Client events are stored as the one event `ui.event` in `events` (keys in `db/schema.sql`). They remain in the append-only pilot audit log until the database is reset. The Carbon production retention period is an open owner decision (showcase plan §10). Routes: `POST /api/telemetry/events` (batch of at most 25, 120 a minute per signed-in session), `GET /api/telemetry/stream?since=<id>`, `GET /api/telemetry/registry`. Admin and recruiter may call them; the drawer is mounted for admin only, and the stream strips AI cost, model and row ids for a recruiter (U6). A guest gets 401. `ai.call_refused` is shown by its reason: `switch_off` as `ai.off`, `fault_*` as `ai.fallback`, anything else as `budget.held`.

## Critical path (Silico: job to guest answer)

- 1_job | `job.created` | server | `job.made` | EES.effectiveness.task_started, HEART.adoption, KPI.jobs_opened
- 2_upload | `cvs.uploaded` | server | `run.received` | EES.efficiency.cvs_per_batch, HEART.engagement, KPI.cvs_intake
- 3_screen | `screen.run.started` | server | `run.started` | EES.efficiency.time_to_shortlist.start, HEART.engagement
- 3_screen | `screen.run.done` | server | `run.finished` | EES.efficiency.time_to_shortlist, EES.effectiveness.run_success, KPI.screening_hours_saved, KPI.cost_per_cv
- 4_band | `band.viewed` | ui | `ui.event` | EES.efficiency.time_to_first_decision, HEART.engagement
- 5_reason | `reason.opened` | ui | `ui.event` | EES.satisfaction.trust_in_reason, HEART.engagement, KPI.explainability_use
- 6_shortlist | `shortlist.added` | both | `shortlist.changed` | EES.effectiveness.task_done, HEART.adoption, KPI.shortlists_made
- 7_guest_link | `guest.link_sent` | server | `link.made` | EES.effectiveness.handoff_done, HEART.task_success, KPI.hiring_manager_reach
- 8_guest_answer | `guest.answered` | server | `review.answered` | EES.effectiveness.loop_closed, HEART.task_success, KPI.time_to_manager_answer

## Client-only satisfaction and reliability

- 9_feedback | `rating.given` | ui | `ui.event` | EES.satisfaction.rating, HEART.happiness, KPI.csat
- any | `error.shown` | ui | `ui.event` | EES.effectiveness.error_rate, HEART.happiness, KPI.reliability
- any | `inspector.toggled` | ui | `ui.event` | HEART.adoption, KPI.transparency_use
- any | `ai.off` | ui | `ui.event` | EES.effectiveness.manual_fallback, KPI.reliability

## Guardrails (server, counts and codes only, never CV text)

- guardrail | `pii.masked` | server | `cv.identity_hidden` | GUARD.privacy.pii_masked, KPI.compliance
- guardrail | `pii.blocked` | server | `ai.call_blocked` | GUARD.privacy.pii_blocked, KPI.compliance
- guardrail | `injection.flagged` | server | `cv.instruction_flagged` | GUARD.safety.injection_flagged, KPI.trust
- guardrail | `schema.rejected` | server | `ai.schema_rejected` | GUARD.reliability.schema_rejected, KPI.reliability
- guardrail | `budget.held` | server | `ai.call_refused` | GUARD.cost.budget_held, KPI.cost_control
- guardrail | `ai.fallback` | server | `ai.fallback` | GUARD.reliability.ai_fallback, KPI.reliability

## Second flow (carbon_review: position check, masked link, reviewer decision)

- c1_position_check | `hcm.checked` | ui | `ui.event` | EES.effectiveness.position_check_done, KPI.headcount_compliance, HEART.task_success
- c2_masked_link | `link.sent` | server | `link.made` | EES.effectiveness.masked_handoff_done, HEART.task_success, KPI.privacy_by_default
- c3_link_opened | `link.opened` | server | `link.opened` | EES.efficiency.time_to_reviewer_open, HEART.engagement, KPI.time_to_manager_answer
- c4_decision | `decision.logged` | server | `review.answered` | EES.effectiveness.decision_logged, HEART.task_success, KPI.audit_trail

A stored event that two flows read (`link.made`, `review.answered`) is shown in the flow of the tenant (`TENANT_FLOW` in `app/modules/telemetry_flows.py`).

Coverage: 24 registered events, 9 of 9 critical-path steps, every event has at least one metric.

Regenerate: `uv run python -c "from app.core import telemetry_registry as r; print(r.export())"` and rewrite this list from it.
