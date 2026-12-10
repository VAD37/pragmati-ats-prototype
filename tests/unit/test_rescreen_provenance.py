"""A repeat reads only missing AI evidence and preserves manual results."""

from contextlib import nullcontext
from unittest.mock import MagicMock

from app.core.ops import work


def test_repeat_dispatches_each_application_by_its_stored_provenance(monkeypatch):
    cur = MagicMock()
    cur.fetchall.return_value = [
        {"cv_id": "complete", "model": "mock", "rule_version": "score.v3"},
        {"cv_id": "missing-read", "model": "rules-only:off", "rule_version": "score.v3+rules_only"},
        {"cv_id": "missing-judge", "model": "mock", "rule_version": "score.v3+needs_person"},
        {"cv_id": "private", "model": "rules-only:no_evidence", "rule_version": "score.v3+needs_person"},
    ]
    queued = MagicMock()
    monkeypatch.setattr(work.db, "tx", lambda *args, **kwargs: nullcontext(cur))
    monkeypatch.setattr(work.queue, "add", queued)
    monkeypatch.setattr(work.runstate, "advance", lambda *args: None)

    work._fan_out("client", "job", "repeat")
    rows = {}
    for queued_call in queued.call_args_list:
        _, kind, _, payload, _ = queued_call.args
        rows[payload["cv_id"]] = (kind, payload)
    assert {cv: row[0] for cv, row in rows.items()} == {
        "complete": "score", "missing-read": "ai_read", "missing-judge": "ai_judge", "private": "score",
    }
    assert rows["missing-judge"][1]["prior_fallback"] == "needs_person"
    assert rows["private"][1]["rescreen"] is True
