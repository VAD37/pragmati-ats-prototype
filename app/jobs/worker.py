"""jobs: claims work rows and runs their kind. Start: python -m app jobs.

A kind registered in KINDS may return a spool path to delete after its claim is acknowledged. Raise WorkFailed(code) for a plain,
final failure of that one item; any other exception counts as a try (3 tries, then failed: the schema's work_fail).

A row is claimed at most N times (the client's setting work_claims_max, default 3: schema work_claim). A row
whose worker died on every claim, for example killed for memory, ends as failed with the code worker_died.

Every five seconds a worker also sweeps: a run item whose work failed for good (in any part, the AI part
included) and that nothing else will finish is ended as failed, so its run can end (schema: work_stuck). An upload
whose `unpack` failed for good is refused with that code and shown as one item of the run (schema: uploads_stuck).
"""
from __future__ import annotations

import logging
import os
import socket
import threading
import time

import psycopg
from prometheus_client import start_http_server

from app.core import config, db, queue, runstate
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
SWEEP_SECONDS = 5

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


def sweep_uploads() -> int:
    """Refuse the uploads whose `unpack` failed for good, each as one run item with the code. -> how many."""
    with db.tx("r_jobs") as cur:
        cur.execute("select client_id, run_id, upload_id, bytes_size, spool_name, fail_code from uploads_stuck(50)")
        stuck = cur.fetchall()
    ended = 0
    for s in stuck:
        code = s["fail_code"] or "work_failed"
        with db.tx("r_jobs", client_id=s["client_id"]) as cur:
            cur.execute("select job_id from runs where id = %s and status = 'running' for no key update", (s["run_id"],))
            run = cur.fetchone()
            if not run:
                continue
            cur.execute("update run_uploads set state = 'refused', refuse_code = %s, file_name = null"
                        " where id = %s and state = 'spooled' returning id", (code, s["upload_id"]))
            if not cur.fetchone():
                continue
            job_id = run["job_id"]
            cur.execute("select coalesce(max(no), 0) + 1 as no from run_items where run_id = %s", (s["run_id"],))
            no = cur.fetchone()["no"]
            cur.execute("""insert into run_items (run_id, client_id, no, upload_id, stage, outcome, fail_code, bytes_size)
                           values (%s, %s, %s, %s, 'received', 'refused', %s, %s)""",
                        (s["run_id"], s["client_id"], no, s["upload_id"], code, s["bytes_size"]))
            cur.execute("update runs set total = (select count(*) from run_items where run_id = %s) where id = %s",
                        (s["run_id"], s["run_id"]))
            runstate.event(cur, "upload.refused", {"reason": code, "file_kind": "other",
                                                   "bytes_size": int(s["bytes_size"] or 0)},
                           job_id=job_id, run_id=s["run_id"], item_no=no)
            runstate.advance(cur, s["run_id"])
        if s["spool_name"]:
            (config.SPOOL / s["spool_name"]).unlink(missing_ok=True)
        ended += 1
    return ended


def sweep() -> int:
    """End the run items that can never end by themselves. -> how many were ended."""
    ended = sweep_uploads()
    with db.tx("r_jobs") as cur:
        cur.execute("select client_id, run_id, cv_id, item_no, fail_code from work_stuck(50)")
        stuck = cur.fetchall()
    for s in stuck:
        code = s["fail_code"] or "work_failed"
        with db.tx("r_jobs", client_id=s["client_id"]) as cur:
            cur.execute("select job_id from runs where id = %s and status = 'running' for no key update", (s["run_id"],))
            run = cur.fetchone()
            if not run:
                continue
            cur.execute("update run_items set outcome = 'failed', fail_code = %s where run_id = %s and no = %s"
                        " and outcome is null returning stage", (code, s["run_id"], s["item_no"]))
            row = cur.fetchone()
            if not row:
                continue
            cur.execute("select event_key from cvs where id = %s", (s["cv_id"],))
            more = cur.fetchone() or {}
            runstate.event(cur, "cv.failed", {"fail_code": code}, job_id=run["job_id"], run_id=s["run_id"],
                           item_no=s["item_no"], stage=row["stage"],
                           subject_key=str(more["event_key"]) if more.get("event_key") else None)
            runstate.advance(cur, s["run_id"])
        ended += 1
    return ended


def finish(work: dict) -> None:
    kind = work["kind"]
    t = time.perf_counter()
    try:
        cleanup = KINDS[kind](work)
    except WorkFailed as e:
        log.info("%s %s failed: %s", kind, work["id"], e.code)
        outcome = "failed" if queue.fail(work, e.code, retry=False) else "superseded"
    except Exception:  # one bad item never stops the loop
        log.exception("%s %s crashed", kind, work["id"])
        outcome = "crash" if queue.fail(work, "crash") else "superseded"
    else:
        finished = queue.done(work)
        outcome = "ok" if finished else "superseded"
        if finished and cleanup is not None:
            try:
                cleanup.unlink(missing_ok=True)
            except OSError as e:
                log.warning("spool cleanup failed for work %s: %s", work["id"], type(e).__name__)
    WORK.labels("jobs", kind, outcome).inc()
    WORK_SECONDS.labels("jobs", kind).observe(time.perf_counter() - t)


def loop(worker: str, stop: threading.Event) -> None:
    idle = 0.5
    swept = 0.0
    while not stop.is_set():
        try:
            if time.monotonic() - swept > SWEEP_SECONDS:
                swept = time.monotonic()
                n = sweep()
                if n:
                    log.info("sweep: %d run items or uploads ended as failed", n)
            work = queue.claim(list(KINDS), worker)
            if work:
                finish(work)
                idle = 0.5
                continue
        except (psycopg.errors.UndefinedFunction, psycopg.errors.InvalidParameterValue):
            log.info("the queue is not built yet (no r_jobs role or work_claim); waiting 30 s")
            stop.wait(30)
            continue
        except (psycopg.Error, OSError) as e:
            log.warning("worker could not finish its turn: %s", type(e).__name__)
            stop.wait(5)
            continue
        stop.wait(idle)
        idle = min(idle * 2, 5)


def run(args: list[str]) -> int:
    start_http_server(int(os.environ.get("PORT", "9101")))
    threads = int(os.environ.get("JOBS_THREADS", "2"))
    stop = threading.Event()
    host = socket.gethostname()
    log.info("jobs: %d workers, kinds %s", threads, ", ".join(KINDS))
    ts = [threading.Thread(target=loop, args=(f"{host}-{i}", stop), daemon=True) for i in range(threads)]
    for t in ts:
        t.start()
    from app.jobs import outbox

    outbox.start(stop)   # the listeners of the outbox (feed, mail)
    while True:
        sample_memory("jobs")
        time.sleep(15)
