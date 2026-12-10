"""Telemetry contract (app/core/telemetry_registry.py, app/api/telemetry.py): the registry, strict validation,
no personal data in a value, the rate limit, the stored-event envelope, and that db/schema.sql knows every key. No database."""
from __future__ import annotations

import datetime
import pathlib
import re

import pytest
from starlette.requests import Request

from app.api import telemetry
from app.api.errors import ApiError
from app.core import telemetry_registry as reg

ROOT = pathlib.Path(__file__).resolve().parents[2]


def test_every_event_has_flow_step_and_a_metric_and_critical_path_is_covered():
    for name, r in reg.REGISTRY.items():
        assert r["flow"] and r["step"] and r["metrics"], name
        assert r["source"] in ("server", "ui", "both"), name
    assert all(n in reg.REGISTRY for n in reg.CRITICAL_PATH + reg.GUARDRAILS)
    assert len(reg.CRITICAL_PATH) == 9


def test_ui_props_are_all_typed_and_in_the_schema():
    sql = (ROOT / "db/schema.sql").read_text()
    keys = dict(re.findall(r"\('ui\.event','(\w+)','(\w+)'\)", sql))
    assert {"event", "flow", "step"} <= set(keys)
    for k, t in reg.PROP_TYPES.items():
        assert keys.get(k) == t, k
    for name, r in reg.REGISTRY.items():
        if r["source"] != "server":
            assert set(r["props"]) <= set(reg.PROP_TYPES), name


def test_server_events_the_registry_reads_exist_in_the_schema():
    sql = (ROOT / "db/schema.sql").read_text()
    for stored in reg.server_names():
        assert f"('{stored}'," in sql, stored


def test_a_good_event_passes_and_gets_flow_and_step():
    out = reg.validate_ui({"event": "band.viewed", "props": {"band": "strong", "position": 2, "subject_key": "3f2b8c1e-aaaa-bbbb-cccc-0123456789ab"}})
    assert out["step"] == "4_band" and out["props"]["band"] == "strong"


@pytest.mark.parametrize("ev", [
    {"event": "nope.nothing"},
    {"event": "band.viewed", "props": {"candidate_name": "x"}},
    {"event": "band.viewed", "props": {"reason": "x"}},           # key not allowed for this event
    {"event": "job.created"},                                     # server only
    {"event": "band.viewed", "props": {"band": "excellent"}},     # not in the closed list
    {"event": "band.viewed", "props": {"position": "2"}},         # wrong type
    {"event": "band.viewed", "extra": 1},
    {"event": "reason.opened", "props": {"subject_key": "jane.doe@example.com"}},
    {"event": "reason.opened", "props": {"subject_key": "+84 912 345 678"}},
    {"event": "reason.opened", "props": {"subject_key": "0912345678"}},
    {"event": "reason.opened", "props": {"subject_key": "https://linkedin.com/in/jane-doe"}},
    {"event": "reason.opened", "props": {"subject_key": "linkedin.com"}},
    {"event": "reason.opened", "props": {"subject_key": "Nguyen Van An"}},
    {"event": "reason.opened", "props": {"subject_key": "a" * 65}},
    {"event": "error.shown", "props": {"reason": "she said call me"}},
    "not an object",
])
def test_bad_events_are_rejected(ev):
    with pytest.raises(reg.Rejected):
        reg.validate_ui(ev)


def test_rejection_never_echoes_the_value():
    with pytest.raises(reg.Rejected) as e:
        reg.validate_ui({"event": "reason.opened", "props": {"subject_key": "jane.doe@example.com"}})
    assert "jane" not in str(e.value) and "@" not in str(e.value)


def test_batch_size_and_shape(monkeypatch):
    facts = {"role": "recruiter", "user_id": "u"}
    request = Request({"type": "http", "headers": []})
    with pytest.raises(ApiError):
        telemetry.post_events(telemetry.BatchIn(events=[]), request, facts)
    with pytest.raises(ApiError) as e:
        telemetry.post_events(telemetry.BatchIn(events=[{"event": "x"}] * (reg.MAX_BATCH + 1)), request, facts)
    assert e.value.code == "batch_too_large"
    with pytest.raises(ApiError) as e:
        telemetry.post_events(telemetry.BatchIn(events=[{"event": "band.viewed"}, {"event": "bogus"}]), request, facts)
    assert e.value.extra["faults"][0]["index"] == 1


def test_guest_and_other_roles_are_refused():
    for role in ("manager", "guest", None):
        with pytest.raises(ApiError) as e:
            telemetry._allowed({"role": role})
        assert e.value.status == 403


def _row(name, details, role="recruiter", **kw):
    return {"id": 7, "at": datetime.datetime(2026, 12, 9, tzinfo=datetime.timezone.utc), "name": name,
            "actor_role": role, "details": details, "job_id": None, "run_id": None, "subject_key": None, **kw}


def test_envelope_of_a_ui_event_and_a_server_event():
    e = telemetry.envelope(_row("ui.event", {"event": "band.viewed", "flow": "silico_screening", "step": "4_band", "band": "good"}), "silico")
    assert set(e) >= {"ts", "tenant", "role", "event", "flow", "step", "props", "metrics"}
    assert e["props"] == {"band": "good"} and e["metrics"] and e["tenant"] == "silico"
    s = telemetry.envelope(_row("shortlist.changed", {"on": True, "count": 3}), "silico")
    assert s["event"] == "shortlist.added" and "EES.effectiveness.task_done" in s["metrics"]
    off = telemetry.envelope(_row("shortlist.changed", {"on": False, "count": 2}), "silico")
    assert off["event"] == "shortlist.removed"
    f = telemetry.envelope(_row("run.finished", {"total": 5, "ok": 5, "seconds": 2}), "silico")
    assert f["event"] == "screen.run.done" and f["props"]["ms"] == 2000
    g = telemetry.envelope(_row("cv.instruction_flagged", {"lines": 2, "by": "rules"}, role="jobs"), "silico")
    assert g["event"] == "injection.flagged" and g["props"] == {"count": 2, "kind": "rules"}
    other = telemetry.envelope(_row("note.written", {"chars": 4}), "silico")
    assert other["metrics"] == [] and other["event"] == "note.written"


def test_carbon_flow_events_and_tenant_pick():
    assert all(n in reg.REGISTRY and reg.REGISTRY[n]["flow"] == "carbon_review" for n in reg.SECOND_PATH)
    ok = reg.validate_ui({"event": "hcm.checked", "props": {"result": "missing", "job_id": "3f2b8c1e-aaaa-bbbb-cccc-0123456789ab"}})
    assert ok["flow"] == "carbon_review"
    with pytest.raises(reg.Rejected):
        reg.validate_ui({"event": "hcm.checked", "props": {"result": "Tran Van B"}})
    d = {"level": "masked", "people": 3}
    assert telemetry.envelope(_row("link.made", d), "carbon")["event"] == "link.sent"
    assert telemetry.envelope(_row("link.made", d), "silico")["event"] == "guest.link_sent"
    assert telemetry.envelope(_row("review.answered", {"value": "yes", "comment_chars": 0}, role="guest"), "carbon")["event"] == "decision.logged"
    assert telemetry.envelope(_row("link.opened", {"level": "masked", "first": True}, role="guest"), "carbon")["event"] == "link.opened"


U = "3f2b8c1e-aaaa-bbbb-cccc-0123456789ab"


@pytest.mark.parametrize("ev", [
    {"event": "reason.opened", "props": {"subject_key": "NguyenVanAn"}},
    {"event": "reason.opened", "props": {"subject_key": "nguyen_van_an"}},
    {"event": "reason.opened", "props": {"subject_key": "Nguyen.Van.An"}},
    {"event": "reason.opened", "props": {"subject_key": "Tran-Thi-Mai"}},
    {"event": "reason.opened", "props": {"subject_key": "jane.doe_at_gmail"}},
    {"event": "reason.opened", "props": {"subject_key": "pw:Xk93-aa"}},
    {"event": "reason.opened", "props": {"subject_key": "dGhpcyBpcyBhIHNlY3JldA"}},
    {"event": "reason.opened", "props": {"job_id": "Nguyen", "subject_key": "VanAn"}},   # a name split across two props
    {"event": "rating.given", "props": {"score": 912345678}},
    {"event": "rating.given", "props": {"score": 0}},
    {"event": "rating.given", "props": {"score": 4.5}},
    {"event": "band.viewed", "props": {"position": 912345678}},
    {"event": "band.viewed", "props": {"ms": "0912345"}},
    {"event": "band.viewed", "props": {"ms": -1}},
    {"event": "band.viewed", "props": {"ms": 1520.5}},
    {"event": "shortlist.added", "props": {"count": 1000000}},
    {"event": "error.shown", "props": {"reason": "NguyenVanAn"}},
    {"event": "error.shown", "props": {"screen": "tran-thi-mai"}},
    {"event": "inspector.toggled", "props": {"screen": "Nguyen.Van.An"}},
])
def test_bypasses_of_the_first_filter_are_refused(ev):
    with pytest.raises(reg.Rejected):
        reg.validate_ui(ev)


def test_closed_lists_and_bounds_accept_their_own_values():
    for ev in [
        {"event": "rating.given", "props": {"score": 5, "screen": "list"}},
        {"event": "error.shown", "props": {"reason": "timeout", "screen": "jobs"}},
        {"event": "band.viewed", "props": {"position": 10000, "job_id": U, "subject_key": U, "ms": 1520}},
        {"event": "shortlist.added", "props": {"count": 100000}},
    ]:
        reg.validate_ui(ev)


def test_refusals_show_by_their_reason():
    assert reg.refusal_event("budget") == "budget.held"
    assert reg.refusal_event("tenant_budget") == "budget.held"
    assert reg.refusal_event("switch_off") == "ai.off"
    assert reg.refusal_event("fault_timeout") == "ai.fallback"
    assert reg.refusal_event("fault_invalid") == "ai.fallback"
    assert reg.refusal_event(None) == "budget.held"
    e = telemetry.envelope(_row("ai.call_refused", {"reason": "switch_off", "purpose": "screen_cv"}, role="ai"), "silico")
    assert e["event"] == "ai.off"


def test_a_recruiter_row_has_no_cost_model_or_ids_and_an_admin_row_keeps_them():
    d = {"total": 1, "ok": 1, "failed": 0, "seconds": 1, "ai_calls": 3, "cost_usd": 0.02}
    rec = telemetry.envelope(_row("run.finished", d, run_id="3f2b8c1e-aaaa-bbbb-cccc-0123456789ab"), "silico", admin=False)
    adm = telemetry.envelope(_row("run.finished", d, run_id="3f2b8c1e-aaaa-bbbb-cccc-0123456789ab"), "silico", admin=True)
    assert not ({"cost_usd", "ai_calls", "model", "run_id", "job_id", "subject_key"} & set(rec["props"]))
    assert {"cost_usd", "ai_calls", "run_id"} <= set(adm["props"])


def test_inspector_shows_whole_milliseconds_for_existing_events():
    ui = _row("ui.event", {"event": "band.viewed", "ms": 1520.6})
    server = _row("run.finished", {"seconds": 2.0346})
    assert telemetry.envelope(ui, "silico")["props"]["ms"] == 1521
    assert telemetry.envelope(server, "silico")["props"]["ms"] == 2035
