"""Sends one request to the AI mock or the provider, by AI_MODE. Never logs the request, the reply or the key.

    send(req, mode) -> Sent(status, reply, usage, model, ms, http)
    status: ok | down (no answer, try again later) | refused (budget switch of the mock) | malformed (fails the
    schema check) | error (the provider refused the request)
"""
from __future__ import annotations

import json
import os
import time
from dataclasses import dataclass, field

import httpx

from app.ai import calls

PROVIDER_URL = "https://api.anthropic.com/v1/messages"
API_VERSION = "2023-06-01"
REAL_SECONDS = 120.0    # the longest wait for one AI call; the queue lease is longer by 30 s or more (health row 18)


@dataclass
class Sent:
    status: str
    reply: dict | None = None
    usage: dict = field(default_factory=dict)
    model: str = ""
    ms: int = 0
    http: int = 0
    faults: list = field(default_factory=list)


def mode() -> str:
    m = os.environ.get("AI_MODE", "mock")
    return m if m in ("mock", "real", "inproc") else "mock"


def answering_model(req: dict, m: str | None = None) -> str:
    return "mock" if (m or mode()) in ("mock", "inproc") else req["model"]


def _parse(kind: str, prompt_version: str, data: dict, http: int, ms: int, m: str) -> Sent:
    usage = data.get("usage") or {}
    model = data.get("model") or m
    text = "".join(b.get("text", "") for b in data.get("content") or [] if b.get("type") == "text")
    try:
        reply = json.loads(text)
    except ValueError:
        return Sent("malformed", None, usage, model, ms, http, ["reply is not JSON"])
    faults = calls.check(reply, calls.schema_for(kind, prompt_version))
    if faults:
        return Sent("malformed", None, usage, model, ms, http, faults[:5])
    return Sent("ok", reply, usage, model, ms, http)


def send(kind: str, prompt_version: str, req: dict, m: str | None = None) -> Sent:
    m = m or mode()
    t0 = time.perf_counter()
    if m == "inproc":  # the mock in this process (evaluation runner, unit checks)
        from app.ai import mock

        http, data = mock.message(req, os.environ.get("AI_MOCK_FAIL", "none"))
        ms = int((time.perf_counter() - t0) * 1000)
        return _answer(kind, prompt_version, http, data, ms, "mock")
    if m == "real":
        url, timeout = PROVIDER_URL, REAL_SECONDS
        headers = {"x-api-key": os.environ.get("ANTHROPIC_API_KEY", ""), "anthropic-version": API_VERSION,
                   "content-type": "application/json"}
    else:
        url = os.environ.get("MOCKS_URL", "http://mocks:8001").rstrip("/") + "/mock/ai/v1/messages"
        timeout, headers = min(float(os.environ.get("AI_MOCK_TIMEOUT", "45")), REAL_SECONDS), {}
    try:
        r = httpx.post(url, json=req, headers=headers, timeout=timeout)
    except httpx.TimeoutException:
        return Sent("timeout", None, {}, "", int((time.perf_counter() - t0) * 1000), 0)
    except httpx.HTTPError:
        return Sent("down", None, {}, "", int((time.perf_counter() - t0) * 1000), 0)
    ms = int((time.perf_counter() - t0) * 1000)
    try:
        data = r.json()
    except ValueError:
        data = {}
    return _answer(kind, prompt_version, r.status_code, data, ms, answering_model(req, m))


def _answer(kind: str, prompt_version: str, http: int, data: dict, ms: int, model: str) -> Sent:
    if http == 402:
        return Sent("refused", None, {}, model, ms, http)
    if http in (429, 500, 502, 503, 504, 529):
        return Sent("down", None, {}, model, ms, http)
    if http != 200:
        return Sent("error", None, data.get("usage") or {}, model, ms, http,
                    [str((data.get("error") or {}).get("type", http))])
    return _parse(kind, prompt_version, data, http, ms, model)
