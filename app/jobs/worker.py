"""jobs: claims work rows and runs their kind. Start: python -m app jobs.

A kind is a function `handle(work: dict) -> None` registered in KINDS. Raise WorkFailed(code) for a plain,
final failure of that one item; any other exception counts as a try (3 tries, then failed: the schema's work_fail).
"""
from __future__ import annotations

import logging
import os
import socket
import threading
import time

import psycopg
from prometheus_client import start_http_server

from app.core import queue
from app.core.metrics import WORK, WORK_SECONDS, sample_memory

log = logging.getLogger("jobs")


class WorkFailed(Exception):
    def __init__(self, code: str):
        super().__init__(code)
        self.code = code


def noop(work: dict) -> None:
    """Proves the loop: claims, runs, finishes."""
    log.info("noop work %s done", work.get("id"))


KINDS: dict = {"noop": noop}

try:  # the thin slice: unpack and read (app/jobs/intake.py)
    from app.jobs import intake

    KINDS.update(intake.KINDS)
except ImportError:
    pass

try:  # after read: mask, score, job_file (app/jobs/screen.py)
    from app.jobs import screen

    KINDS.update(screen.KINDS)
except ImportError:
    log.exception("app/jobs/screen.py did not load")


def loop(worker: str, stop: threading.Event) -> None:
    idle = 0.5
    while not stop.is_set():
        try:
            work = queue.claim(list(KINDS), worker)
        except (psycopg.errors.UndefinedFunction, psycopg.errors.InvalidParameterValue):
            log.info("the queue is not built yet (no r_jobs role or work_claim); waiting 30 s")
            stop.wait(30)
            continue
        except psycopg.Error as e:
            log.warning("claim failed: %s", type(e).__name__)
            stop.wait(5)
            continue
        if not work:
            stop.wait(idle)
            idle = min(idle * 2, 5)
            continue
        idle = 0.5
        kind = work["kind"]
        t = time.perf_counter()
        try:
            KINDS[kind](work)
            queue.done(work["id"])
            WORK.labels("jobs", kind, "ok").inc()
        except WorkFailed as e:
            log.info("%s %s failed: %s", kind, work["id"], e.code)
            queue.fail(work["id"], e.code, retry=False)
            WORK.labels("jobs", kind, "failed").inc()
        except Exception:  # noqa: BLE001 - one bad item never stops the loop
            log.exception("%s %s crashed", kind, work["id"])
            try:
                queue.fail(work["id"], "crash")
            except psycopg.Error:
                pass
            WORK.labels("jobs", kind, "crash").inc()
        WORK_SECONDS.labels("jobs", kind).observe(time.perf_counter() - t)


def run(args: list[str]) -> int:
    start_http_server(int(os.environ.get("PORT", "9101")))
    threads = int(os.environ.get("JOBS_THREADS", "2"))
    stop = threading.Event()
    host = socket.gethostname()
    log.info("jobs: %d workers, kinds %s", threads, ", ".join(KINDS))
    ts = [threading.Thread(target=loop, args=(f"{host}-{i}", stop), daemon=True) for i in range(threads)]
    for t in ts:
        t.start()
    while True:
        sample_memory("jobs")
        time.sleep(15)
