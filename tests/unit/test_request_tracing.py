import time

from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import SimpleSpanProcessor
from opentelemetry.sdk.trace.export.in_memory_span_exporter import InMemorySpanExporter
from opentelemetry.trace import SpanKind, StatusCode
from starlette.testclient import TestClient

from app.api.server import app
from app.core import metrics


def test_api_traces_store_route_template_and_status_only(monkeypatch):
    captured = InMemorySpanExporter()
    provider = TracerProvider()
    provider.add_span_processor(SimpleSpanProcessor(captured))
    monkeypatch.setattr(metrics, "_request_tracer", lambda: provider.get_tracer("test"))
    reply = TestClient(app).get(
        "/api/jobs/private-job-name?email=private@example.test",
        headers={"X-Private-Note": "do not export"},
    )
    assert reply.status_code == 401
    (span,) = captured.get_finished_spans()
    assert span.kind == SpanKind.SERVER
    assert span.name == "GET /api/jobs/{job_id}"
    assert span.attributes == {
        "http.request.method": "GET", "http.route": "/api/jobs/{job_id}", "http.response.status_code": 401,
    }
    assert span.end_time >= span.start_time
    assert not span.events
    metrics.request_span("CUSTOM", "other", 500, time.time_ns())
    failed = captured.get_finished_spans()[-1]
    assert failed.name == "_OTHER other"
    assert failed.status.status_code == StatusCode.ERROR
