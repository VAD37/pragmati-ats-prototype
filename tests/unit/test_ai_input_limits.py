"""Benign boundary cases for outbound request sizes and stored CV evidence."""

import asyncio
import json
import runpy
import sqlite3
import sys
from contextlib import nullcontext
from pathlib import Path
from types import ModuleType

import pytest

from app.ai import calls, client, work


@pytest.mark.parametrize("kind", ["read", "draft", "judge"])
def test_worker_rejects_before_cache_or_reservation(kind, monkeypatch):
    req = calls.request(kind, "system text", "ordinary sample")
    # Payload text alone fits. The schema and envelope push the complete request over.
    monkeypatch.setattr(calls, "MAX_REQUEST_BYTES", calls.request_bytes(req) - 1)
    monkeypatch.setattr(work, "tx", lambda _: nullcontext(None))
    events = []
    monkeypatch.setattr(work, "event", lambda cur, name, details, **kw: events.append((name, details)))
    monkeypatch.setattr(work, "control", lambda _: pytest.fail("guard was too late"))
    with pytest.raises(work.Stop) as outcome:
        work.ai_call("client", kind, req)
    assert not outcome.value.retry
    if kind == "draft":
        assert outcome.value.code == "ai_input_too_large"
    else:
        assert isinstance(outcome.value, work.Fallback) and outcome.value.mode == "needs_person"
    assert events == [("ai.call_blocked", {"reason": "input_too_large", "purpose": calls.PURPOSE[kind]})]


def test_transport_limit_includes_multibyte_schema_and_system(monkeypatch):
    req = calls.request("read", "Abc", "SQL • 技能")
    size = len(json.dumps(req, ensure_ascii=False, separators=(",", ":")).encode())
    assert calls.request_bytes(req) == size
    monkeypatch.setattr(calls, "MAX_REQUEST_BYTES", size)
    assert client.send("read", calls.PROMPT["read"], req, "inproc").status == "ok"
    req["system"][0]["text"] += "x"
    monkeypatch.setattr(client, "_http_response", lambda *a, **kw: pytest.fail("outbound transport invoked"))
    for mode in ("real", "mock", "inproc"):
        sent = client.send("read", calls.PROMPT["read"], req, mode)
        assert (sent.status, sent.usage, sent.http) == ("input_too_large", {}, 0)


def test_markup_in_cv_text_stays_on_its_numbered_line():
    sample = [("p1.03", "Worked on <table>\nusing R&D")]
    for req in (calls.read_request(sample, ""), calls.judge_request([], sample)):
        assert "p1.03 Worked on &lt;table&gt; using R&amp;D" in calls.request_text(req)
        assert "tools" not in req


def test_offline_benchmark_and_measurement_also_stop_before_transport(monkeypatch):
    from evals import fit

    req = calls.request("read", "system text", "sample")
    monkeypatch.setattr(calls, "MAX_REQUEST_BYTES", 10)
    monkeypatch.setattr(client.httpx, "post", lambda *a, **kw: pytest.fail("outbound transport invoked"))
    assert fit.send_real(req) == ("input_too_large", None, {}, 0)
    monkeypatch.setitem(sys.modules, "anthropic", ModuleType("anthropic"))
    spike = runpy.run_path(str(Path(__file__).resolve().parents[2] / "evals/spike/spike.py"))
    with pytest.raises(ValueError, match="AI input exceeds"):
        spike["within_limit"]({"system": "Sample", "messages": [{"content": "測定"}]})


def test_stored_cv_query_rejects_whole_file_and_filters_old_rows(monkeypatch):
    # Execute the worker query with SQLite's window functions and equivalent UTF-8 byte lengths.
    with sqlite3.connect(":memory:") as db:
        db.row_factory = sqlite3.Row
        db.create_function("octet_length", 1, lambda s: len(s.encode()))
        db.execute("create table cv_masked(cv_id, scan_ok)")
        db.execute("insert into cv_masked values('cv',1)")
        db.execute("create table cv_masked_lines(cv_id, page, line, line_id, text, ai_visible default 1, held_back default 0)")
        db.executemany("insert into cv_masked_lines(cv_id,page,line,line_id,text) values('cv',1,?,?,?)",
                       [(1, "p1.01", "SQL"), (2, "p1.02", "unit sentinel")])

        class Cursor:
            def execute(self, sql, params):
                self.result = db.execute(sql.replace("%s", "?"), params)

            def fetchall(self):
                return self.result.fetchall()

        cur = Cursor()
        monkeypatch.setattr(work.patterns, "is_instruction", lambda text: text == "unit sentinel")
        assert work.masked_lines(cur, "cv") == [("p1.01", "SQL")]
        monkeypatch.setattr(calls, "MAX_CV_LINES", 1)
        assert work.masked_lines(cur, "cv") is None
        monkeypatch.setattr(calls, "MAX_CV_LINES", 2)
        monkeypatch.setattr(calls, "MAX_REQUEST_BYTES", 12)
        assert work.masked_lines(cur, "cv") is None
        assert work.masked_lines(cur, "other") == []


@pytest.mark.parametrize("mode", ["real", "mock"])
def test_stream_stops_at_response_limit_and_closes(mode, monkeypatch):
    httpx = client.httpx
    closed = []

    class Stream(httpx.AsyncByteStream):
        async def __aiter__(self):
            yield b"x" * 8192
            yield b"y" * 8192
            pytest.fail("read beyond the first oversized chunk")

        async def aclose(self):
            closed.append(True)

    def respond(request):
        assert request.headers["accept-encoding"] == "identity"
        return httpx.Response(200, stream=Stream())

    adapter = httpx.AsyncClient(transport=httpx.MockTransport(respond))
    monkeypatch.setattr(httpx, "AsyncClient", lambda **kw: adapter)
    monkeypatch.setattr(client, "MAX_RESPONSE_BYTES", 8192)
    sent = client.send("read", calls.PROMPT["read"], calls.read_request([], ""), mode)
    assert (sent.status, sent.http, closed) == ("malformed", 200, [True])


def test_response_read_has_one_deadline(monkeypatch):
    httpx = client.httpx

    async def delayed(request):
        await asyncio.sleep(1)
        return httpx.Response(200)

    adapter = httpx.AsyncClient(transport=httpx.MockTransport(delayed))
    monkeypatch.setattr(httpx, "AsyncClient", lambda **kw: adapter)
    monkeypatch.setattr(client, "REAL_SECONDS", 0.01)
    assert client.send("read", calls.PROMPT["read"], calls.read_request([], ""), "real").status == "timeout"


@pytest.mark.parametrize("http, data, expected_code, estimated", [
    (200, [], "ai_reply_malformed", True),
    (200, {"content": [{}]}, "ai_reply_malformed", True),
    (200, {"usage": {"input_tokens": "sample"}}, "ai_reply_malformed", True),
    (200, {"usage": {"input_tokens": 12}}, "ai_reply_malformed", True),
    (200, {"content": [], "model": [], "usage": {"input_tokens": 12, "output_tokens": 2}}, "ai_reply_malformed", False),
    (200, {"content": [{"type": "text", "text": 4}], "usage": {"input_tokens": 12, "output_tokens": 2}},
     "ai_reply_malformed", False),
    (402, None, "ai_budget_reached", False),
    (503, None, "ai_unavailable", False),
    (403, None, "ai_request_refused", False),
])
def test_bad_provider_envelope_settles_original_reservation(http, data, expected_code, estimated, monkeypatch):
    class Cursor:
        def execute(self, *args):
            pass

        def fetchone(self):
            return None

    async def response(*args):
        return http, data

    held, settled = [], []

    def reserve(cur, key, cost):
        held.append((key, cost))
        return True, None

    monkeypatch.setenv("AI_MODE", "real")
    monkeypatch.setattr(client, "_http_response", response)
    monkeypatch.setattr(work, "tx", lambda _: nullcontext(Cursor()))
    monkeypatch.setattr(work, "control", lambda _: {"fallback": None})
    monkeypatch.setattr(work, "event", lambda *a, **kw: None)
    monkeypatch.setattr(work.budget, "hold", reserve)
    monkeypatch.setattr(work.budget, "settle", lambda cur, key, use: settled.append((key, use)))
    monkeypatch.setattr(work.budget, "spend_file", lambda *a: None)
    with pytest.raises(work.Stop) as outcome:
        work.ai_call("client", "read", calls.read_request([], ""))
    assert isinstance(outcome.value, work.Fallback)
    assert outcome.value.mode.startswith("provider_") and outcome.value.code == expected_code
    assert len(held) == len(settled) == 1 and settled[0][0] == held[0][0]
    row = settled[0][1]
    assert row["status"] == ("refused" if http == 402 else "failed")
    if estimated:
        assert row["cost_usd"] == held[0][1] and row["fail_code"] == "malformed_cost_estimated"
        assert row["cost_basis"] == "reserved_estimate" and row["output_tokens"] == 0
    elif http != 200:
        assert row["cost_usd"] == 0
    else:
        assert row["fail_code"] == "malformed" and row["cost_basis"] == "provider_usage"
        assert row["cost_usd"] == calls.cost(calls.MODEL, data["usage"])
