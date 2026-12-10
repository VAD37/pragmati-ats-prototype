"""Sends one request to the AI mock or the provider, by AI_MODE. Never logs the request, the reply or the key.

    send(req, mode) -> Sent(status, reply, usage, model, ms, http)
    status: ok | down (no answer, try again later) | refused (budget switch of the mock) | malformed (fails the
    schema check) | error (the provider refused the request)
"""
from __future__ import annotations

import asyncio
import json
import os
import time
from dataclasses import dataclass, field

import httpx

from app.ai import calls

PROVIDER_URL = "https://api.anthropic.com/v1/messages"
API_VERSION = "2023-06-01"
REAL_SECONDS = 120.0    # the longest wait for one AI call; the queue lease is longer by 30 s or more (health row 18)
MAX_RESPONSE_BYTES = 256 * 1024
TOKEN_FIELDS = ("input_tokens", "output_tokens", "cache_creation_input_tokens", "cache_read_input_tokens")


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


def _parse(kind: str, prompt_version: str, data: dict, http: int, ms: int, model: str, usage: dict) -> Sent:
    blocks = data.get("content")
    if not isinstance(blocks, list) or any(not isinstance(b, dict) or b.get("type") not in
                                          ("text", "thinking", "redacted_thinking") for b in blocks):
        return Sent("malformed", None, usage, model, ms, http)
    parts = [b.get("text") for b in blocks if b["type"] == "text"]
    if not all(isinstance(part, str) for part in parts):
        return Sent("malformed", None, usage, model, ms, http)
    try:
        reply = json.loads("".join(parts))
    except (ValueError, RecursionError):
        return Sent("malformed", None, usage, model, ms, http, ["reply is not JSON"])
    faults = calls.check(reply, calls.schema_for(kind, prompt_version))
    if faults:
        return Sent("malformed", None, usage, model, ms, http, faults[:5])
    return Sent("ok", reply, usage, model, ms, http)


async def _http_response(url: str, req: dict, headers: dict, timeout: float) -> tuple[int, object]:
    # Identity encoding bounds both wire and decoded bytes, even if a proxy returns compressed content.
    async with asyncio.timeout(timeout), httpx.AsyncClient(timeout=timeout) as http:
        async with http.stream("POST", url, json=req, headers={**headers, "accept-encoding": "identity"}) as r:
            if r.status_code != 200 or r.headers.get("content-encoding", "identity").lower() != "identity":
                return r.status_code, None
            body = bytearray()
            async for chunk in r.aiter_raw(chunk_size=8192):
                if len(body) + len(chunk) > MAX_RESPONSE_BYTES:
                    return r.status_code, None
                body.extend(chunk)
            try:
                return r.status_code, json.loads(body)
            except (ValueError, RecursionError):
                return r.status_code, None


def send(kind: str, prompt_version: str, req: dict, m: str | None = None) -> Sent:
    if not calls.fits_request(req):
        return Sent("input_too_large")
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
        status, data = asyncio.run(_http_response(url, req, headers, timeout))
    except (TimeoutError, httpx.TimeoutException):
        return Sent("timeout", None, {}, "", int((time.perf_counter() - t0) * 1000), 0)
    except httpx.HTTPError:
        return Sent("down", None, {}, "", int((time.perf_counter() - t0) * 1000), 0)
    ms = int((time.perf_counter() - t0) * 1000)
    return _answer(kind, prompt_version, status, data, ms, answering_model(req, m))


def _answer(kind: str, prompt_version: str, http: int, data: object, ms: int, model: str) -> Sent:
    if http == 402:
        return Sent("refused", None, {}, model, ms, http)
    if http in (429, 500, 502, 503, 504, 529):
        return Sent("down", None, {}, model, ms, http)
    if http != 200:
        return Sent("error", None, {}, model, ms, http, [str(http)])
    if not isinstance(data, dict):
        return Sent("malformed", None, {}, model, ms, http)
    raw_usage = data.get("usage", {})
    if not isinstance(raw_usage, dict):
        return Sent("malformed", None, {}, model, ms, http)
    usage = {k: raw_usage[k] for k in TOKEN_FIELDS if k in raw_usage}
    if any(type(v) is not int or not 0 <= v <= 2**31 - 1 for v in usage.values()):
        return Sent("malformed", None, {}, model, ms, http)
    if model != "mock" and not {"input_tokens", "output_tokens"} <= usage.keys():
        return Sent("malformed", None, usage, model, ms, http)
    name = data.get("model", model)
    if not isinstance(name, str) or len(name) > 100 or (name != model and not name.startswith(model + "-")):
        return Sent("malformed", None, usage, model, ms, http)
    return _parse(kind, prompt_version, data, http, ms, name, usage)
