"""Older advisory records must respect the current CV evidence guard."""

from unittest.mock import MagicMock

import pytest

from app.api import screening


@pytest.mark.parametrize(
    ("screened_by", "flagged", "visible"),
    [("rules_only", False, True), ("rules_only", True, False), ("needs_person", True, False),
     ("ai", False, False)],
)
def test_screened_response_filters_old_advisory(monkeypatch, screened_by, flagged, visible):
    advisory = {"coverage_pct": 100, "matched": ["python"]}
    card = {"instruction_flag": flagged}
    app = dict.fromkeys(
        ["band", "person_band", "decision", "status", "shortlisted", "missing_musts", "not_checked"]
    )
    app.update(id="app", cv_id="cv", screened_by=screened_by, ats_advisory=advisory)
    monkeypatch.setattr(screening, "_cards", lambda cur, ids: {"cv": card})
    row = screening._rows(MagicMock(), {}, [app])[0]
    assert row["ats_advisory"] == (advisory if visible else None)
