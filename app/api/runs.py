"""Runs and upload intake (api.md "Runs"; slice A step 2, P4). Thin slice: create, accept files, read back.

PUT /api/runs/{id}/files writes the body to the spool as it arrives, adds one run_uploads row and one `unpack`
work row, and answers 202 {upload_id, accept_ms}. It never hashes, unpacks or reads the file (jobs does).
"""
from __future__ import annotations

import os
import time
import uuid
from urllib.parse import unquote

import psycopg
from fastapi import APIRouter, Depends, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import JSONResponse

from app.api.errors import NOT_FOUND, ApiError
from app.api.session import current, user_tx
from app.core import config, queue

router = APIRouter()
REQUEST_MAX = 95 * 1024 * 1024
OPEN_RUNS_MAX = 2
RECRUITER = ("recruiter", "admin")

RUN_SQL = """
select r.id, r.kind, r.stage, r.status, r.total, r.created_at as started_at, r.done_at as ended_at,
       r.closed_at, r.job_id, j.title as job_title, r.source_id, s.name as source_name, r.by_role,
       u.name as by_name,
       (select count(*) from run_items i where i.run_id = r.id and i.stage in ('received','read','identity_hidden','screened','done')) as n_received,
       (select count(*) from run_items i where i.run_id = r.id and i.stage in ('read','identity_hidden','screened','done')) as n_read,
       (select count(*) from run_items i where i.run_id = r.id and i.stage in ('identity_hidden','screened','done')) as n_hidden,
       (select count(*) from run_items i where i.run_id = r.id and i.stage in ('screened','done')) as n_screened,
       (select count(*) from run_items i where i.run_id = r.id and i.stage = 'done') as n_done,
       (select count(*) from run_items i where i.run_id = r.id and i.outcome in ('skipped_duplicate','already_held')) as n_skipped,
       (select count(*) from run_items i where i.run_id = r.id and i.outcome in ('failed','refused')) as n_failed
from runs r left join jobs j on j.id = r.job_id left join sources s on s.id = r.source_id
left join users u on u.id = r.made_by
"""


def _role(facts: dict) -> None:
    if facts.get("role") not in RECRUITER:
        raise ApiError(403, "role_not_allowed", "Your role cannot do this.")


def run_shape(r: dict) -> dict:
    return {
        "id": r["id"], "kind": r["kind"],
        "job": {"id": r["job_id"], "title": r["job_title"]} if r["job_id"] else None,
        "source": {"id": r["source_id"], "name": r["source_name"]} if r["source_id"] else None,
        "by": {"role": r["by_role"], "name": r["by_name"]},
        "started_at": r["started_at"], "ended_at": r["ended_at"],
        "stage": r["stage"], "status": r["status"], "total": r["total"],
        "stages": {"received": r["n_received"], "read": r["n_read"], "identity_hidden": r["n_hidden"],
                   "screened": r["n_screened"], "done": r["n_done"]},
        "skipped": r["n_skipped"], "failed": r["n_failed"],
        "ai_calls": 0, "cost_usd": 0,  # summed from keep.ai_usage once ai runs
    }


def _get_run(cur, run_id: str) -> dict:
    try:
        uuid.UUID(run_id)
    except ValueError:
        raise NOT_FOUND
    cur.execute(RUN_SQL + " where r.id = %s", (run_id,))
    row = cur.fetchone()
    if not row:
        raise NOT_FOUND
    return row


@router.post("/api/runs", status_code=201)
def make_run(body: dict, facts: dict = Depends(current)):
    _role(facts)
    if body.get("kind", "upload") != "upload":
        raise ApiError(422, "bad_request", "Only upload runs are made here.")
    job_id, source_id, consent_at = body.get("job_id"), body.get("source_id"), body.get("consent_at")
    if not job_id or not source_id or not consent_at:
        raise ApiError(422, "bad_request", "A run needs a job, a source and the consent time.")
    try:
        with user_tx(facts) as cur:
            cur.execute("select id, status, unit_id from jobs where id = %s", (job_id,))
            job = cur.fetchone()
            if not job:
                raise NOT_FOUND
            if job["status"] != "confirmed":
                raise ApiError(409, "criteria_not_confirmed", "Confirm the job's criteria before you upload CVs.")
            cur.execute("select count(*) as n from runs where status = 'running' and closed_at is null")
            if cur.fetchone()["n"] >= OPEN_RUNS_MAX:
                raise ApiError(429, "too_many_runs", "Two uploads are still open. Close one, then start this one.")
            cur.execute(
                """insert into runs (client_id, kind, job_id, unit_id, source_id, consent_at, made_by, by_role)
                   values (%s, 'upload', %s, %s, %s, %s, %s, %s) returning id""",
                (facts["client_id"], job_id, job["unit_id"], source_id, consent_at, facts["user_id"], facts["role"]),
            )
            rid = cur.fetchone()["id"]
            return run_shape(_get_run(cur, str(rid)))
    except (psycopg.errors.InvalidTextRepresentation, psycopg.errors.ForeignKeyViolation,
            psycopg.errors.InvalidDatetimeFormat):
        raise ApiError(422, "bad_request", "Check the job, the source and the consent time.")


@router.put("/api/runs/{run_id}/files", status_code=202)
async def put_file(run_id: str, request: Request, facts: dict = Depends(current)):
    _role(facts)
    name = unquote(request.headers.get("x-file-name", ""))[:255] or "upload"
    declared = int(request.headers.get("content-length") or 0)
    if declared > REQUEST_MAX:
        raise ApiError(413, "file_too_large", "This file is over 95 MB. Split it and upload the parts into the same run.")
    config.SPOOL.mkdir(parents=True, exist_ok=True)
    spool_name = uuid.uuid4().hex
    part = config.SPOOL / f"{spool_name}.part"
    size = 0
    try:
        with open(part, "wb") as f:
            async for chunk in request.stream():
                size += len(chunk)
                if size > REQUEST_MAX:
                    raise ApiError(413, "file_too_large",
                                   "This file is over 95 MB. Split it and upload the parts into the same run.")
                f.write(chunk)
        t_last_byte = time.perf_counter()
        if size == 0:
            raise ApiError(422, "bad_request", "The file is empty.")
        upload_id = await run_in_threadpool(_accept, facts, run_id, spool_name, name, size, t_last_byte)
        os.replace(part, config.SPOOL / spool_name)
    except BaseException:
        part.unlink(missing_ok=True)
        raise
    accept_ms = int((time.perf_counter() - t_last_byte) * 1000)
    return JSONResponse({"upload_id": str(upload_id), "accept_ms": accept_ms}, status_code=202)


def _accept(facts: dict, run_id: str, spool_name: str, name: str, size: int, t_last_byte: float) -> str:
    with user_tx(facts) as cur:
        run = _get_run(cur, run_id)
        if run["status"] != "running" or run["closed_at"]:
            raise ApiError(409, "run_closed", "This upload is closed. Start a new one.")
        cur.execute("select coalesce(max(seq), 0) + 1 as seq from run_uploads where run_id = %s", (run_id,))
        seq = cur.fetchone()["seq"]
        ms = int((time.perf_counter() - t_last_byte) * 1000)
        cur.execute(
            """insert into run_uploads (run_id, client_id, seq, spool_name, file_name, bytes_size, accept_ms)
               values (%s, %s, %s, %s, %s, %s, %s) returning id""",
            (run_id, facts["client_id"], seq, spool_name, name, size, ms),
        )
        upload_id = cur.fetchone()["id"]
        queue.add(cur, "unpack", f"upload:{upload_id}", {"upload_id": str(upload_id)}, run_id)
    return upload_id


@router.post("/api/runs/{run_id}/close")
def close_run(run_id: str, facts: dict = Depends(current)):
    _role(facts)
    with user_tx(facts) as cur:
        _get_run(cur, run_id)
        cur.execute("update runs set closed_at = coalesce(closed_at, now()) where id = %s", (run_id,))
        return run_shape(_get_run(cur, run_id))


@router.get("/api/runs")
def list_runs(limit: int = 50, offset: int = 0, job_id: str | None = None, facts: dict = Depends(current)):
    limit = max(1, min(limit, 200))
    with user_tx(facts) as cur:
        where, args = "", []
        if job_id:
            where, args = " where r.job_id = %s", [job_id]
        cur.execute(RUN_SQL + where + " order by r.created_at desc limit %s offset %s", (*args, limit, offset))
        items = [run_shape(r) for r in cur.fetchall()]
        cur.execute("select count(*) as n from runs r" + where, args)
        return {"items": items, "total": cur.fetchone()["n"]}


@router.get("/api/runs/{run_id}")
def get_run(run_id: str, facts: dict = Depends(current)):
    with user_tx(facts) as cur:
        return run_shape(_get_run(cur, run_id))


@router.get("/api/runs/{run_id}/items")
def run_items(run_id: str, limit: int = 50, offset: int = 0, outcome: str | None = None,
              facts: dict = Depends(current)):
    limit = max(1, min(limit, 200))
    with user_tx(facts) as cur:
        _get_run(cur, run_id)
        where, args = "where i.run_id = %s", [run_id]
        if outcome:
            where += " and i.outcome = %s"
            args.append(outcome)
        cur.execute(
            f"""select i.no, i.stage, i.outcome, i.fail_code, i.file_kind, i.bytes_size, i.pages,
                       c.id as cv_id, c.file_name
                from run_items i left join cvs c on c.id = i.cv_id {where}
                order by i.no limit %s offset %s""", (*args, limit, offset))
        items = [{"no": r["no"], "stage": r["stage"], "outcome": r["outcome"], "fail_code": r["fail_code"],
                  "message": None, "file_kind": r["file_kind"], "bytes_size": r["bytes_size"], "pages": r["pages"],
                  "cv": {"id": r["cv_id"], "file_name": r["file_name"]} if r["cv_id"] else None}
                 for r in cur.fetchall()]
        cur.execute(f"select count(*) as n from run_items i {where}", args)
        return {"items": items, "total": cur.fetchone()["n"]}
