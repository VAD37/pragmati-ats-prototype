"""The mode and model the api reports (api.md, "AI calls"): asked of the AI part, the api's own setting when it is down."""

import httpx

from app.ai import calls
from app.api import ai as api_ai


class _Reply:
    status_code = 200

    def __init__(self, mode):
        self._mode = mode

    def json(self):
        return {"ok": True, "part": "ai", "mode": self._mode}


def _fresh():
    api_ai._seen.update(at=0.0, mode=None)


def test_real_from_the_ai_part(monkeypatch):
    _fresh()
    monkeypatch.setattr(api_ai.httpx, "get", lambda *a, **k: _Reply("real"))
    assert api_ai.current_ai() == {"mode": "real", "model": calls.MODEL}


def test_mock_has_the_model_mock(monkeypatch):
    _fresh()
    monkeypatch.setattr(api_ai.httpx, "get", lambda *a, **k: _Reply("mock"))
    assert api_ai.current_ai() == {"mode": "mock", "model": "mock"}


def test_part_down_falls_back_to_the_own_setting(monkeypatch):
    _fresh()

    def down(*a, **k):
        raise httpx.ConnectError("no")

    monkeypatch.setattr(api_ai.httpx, "get", down)
    monkeypatch.setenv("AI_MODE", "real")
    assert api_ai.current_ai()["mode"] == "real"
    _fresh()
    monkeypatch.setenv("AI_MODE", "something else")
    assert api_ai.current_ai() == {"mode": "mock", "model": "mock"}
