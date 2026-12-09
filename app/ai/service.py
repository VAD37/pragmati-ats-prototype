"""ai: the only part that calls the AI. Started by `python -m app ai`.

Claims the work kinds ai_read, ai_draft, ai_judge (app/ai/work.py) with app.core.queue.claim(..., role="r_ai"),
as login ai_login (DB_LOGIN=ai_login, DB_PASS_AI). Env: AI_MODE (mock | real), ANTHROPIC_API_KEY (real only),
AI_BUDGET_USD, AI_BUDGET_WARN_USD, MOCKS_URL (the mock is POST {MOCKS_URL}/mock/ai/v1/messages, app/ai/mock.py),
AI_LEDGER_DIR (/data/ai: spend.jsonl), AI_WORKERS (2).
Serves /health and Prometheus /metrics on PORT (9102).

A work item that ends plainly fails at once with its code (ai_budget_reached, ai_reply_malformed,
identity_not_hidden, ...). ai_unavailable (mock or provider down or slow) is tried again: 3 tries, then failed.
"""
from __future__ import annotations

import logging
import os
import socket
import threading
import time

import psycopg
import uvicorn
from fastapi import FastAPI
from prometheus_client import Counter, Histogram

from app.core import queue
from app.core.metrics import metrics_app, sample_memory

log = logging.getLogger("ai")
WORK = Counter("ai_work_total", "AI work rows finished", ["part", "stage", "outcome"])
WORK_SECONDS = Histogram("ai_work_seconds", "Time per AI work row", ["part", "stage"],
                         buckets=(0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10, 20, 60))


def step(worker: str) -> dict | None:
    """Claims one AI work row and runs it. Returns {"id", "kind", "outcome"} or None when nothing waits."""
    from app.ai import work as w

    item = queue.claim(list(w.KINDS), worker, role=w.ROLE)
    if not item:
        return None
    kind = item["kind"]
    t = time.perf_counter()
    try:
        w.KINDS[kind](item)
        queue.done(item["id"], role=w.ROLE)
        outcome = "ok"
    except w.Stop as e:
        log.info("%s %s: %s", kind, item["id"], e.code)
        queue.fail(item["id"], e.code, retry=e.retry, role=w.ROLE)
        outcome = e.code
    except Exception:  # noqa: BLE001 - one bad item never stops the loop
        log.exception("%s %s crashed", kind, item["id"])
        try:
            queue.fail(item["id"], "crash", role=w.ROLE)
        except psycopg.Error:
            pass
        outcome = "crash"
    WORK.labels("ai", kind, outcome).inc()
    WORK_SECONDS.labels("ai", kind).observe(time.perf_counter() - t)
    return {"id": item["id"], "kind": kind, "outcome": outcome}


def loop(worker: str, stop: threading.Event) -> None:
    idle = 0.5
    while not stop.is_set():
        try:
            done = step(worker)
        except (psycopg.errors.UndefinedFunction, psycopg.errors.InvalidParameterValue,
                psycopg.errors.InsufficientPrivilege, psycopg.errors.UndefinedTable):
            log.info("the queue is not built yet for r_ai; waiting 30 s")
            stop.wait(30)
            continue
        except psycopg.Error as e:
            log.warning("claim failed: %s", type(e).__name__)
            stop.wait(5)
            continue
        if not done:
            stop.wait(idle)
            idle = min(idle * 2, 5)
            continue
        idle = 0.5


def run(args: list[str]) -> int:
    port = int(os.environ.get("PORT", "9102"))
    mode = os.environ.get("AI_MODE", "mock")
    if mode == "real" and not os.environ.get("ANTHROPIC_API_KEY"):
        log.warning("AI_MODE=real with no key: answering from the mock instead (DONE@d995f05 default 14)")
        os.environ["AI_MODE"] = "mock"
    threads = int(os.environ.get("AI_WORKERS", "2"))
    stop = threading.Event()
    host = socket.gethostname()
    for i in range(threads):
        threading.Thread(target=loop, args=(f"{host}-ai-{i}", stop), daemon=True).start()
    log.info("ai: %d workers, mode %s", threads, os.environ.get("AI_MODE"))

    app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)

    @app.get("/health")
    def health():
        sample_memory("ai")
        return {"ok": True, "part": "ai", "built": True, "mode": os.environ.get("AI_MODE", "mock")}

    app.mount("/metrics", metrics_app())
    uvicorn.run(app, host="0.0.0.0", port=port, log_level="warning")
    stop.set()
    return 0
