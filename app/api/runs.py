"""Runs and upload intake (api.md "Runs"; slice A step 2, P4). Thin slice: create, accept files, read back.

PUT /api/runs/{id}/files writes the body to the spool as it arrives, adds one run_uploads row and one `unpack`
work row, and answers 202 {upload_id, accept_ms}. It never hashes, unpacks or reads the file (jobs does).
One thing is read: a ZIP's list of files (not the files), so a ZIP with too many files or too large once opened
is refused here with a plain text, and never reaches the worker (app/core/zips.py, gate 3 fix now 2).
"""
from __future__ import annotations

import os
import time
import uuid
from urllib.parse import unquote

from fastapi import APIRouter, Depends, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import JSONResponse

from app.api.common import ITEM_MESSAGES, page, uid
from app.api.errors import NOT_FOUND, ApiError
from app.api.session import current, user_tx
from app.core import config, zips
from app.core.ops import runs as ops

router = APIRouter()
REQUEST_MAX = 95 * 1024 * 1024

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
       (select count(*) from run_items i where i.run_id = r.id and i.outcome in ('failed','refused')) as n_failed,
       r.consent_at,
       (select count(*) from keep.ai_usage u where u.run_id = r.id and u.status = 'ok') as ai_calls,
       (select coalesce(sum(u.cost_usd), 0) from keep.ai_usage u where u.run_id = r.id) as cost_usd
from runs r left join jobs j on j.id = r.job_id left join sources s on s.id = r.source_id
left join users u on u.id = r.made_by
"""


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
        "ai_calls": r["ai_calls"], "cost_usd": float(r["cost_usd"] or 0),
        "consent_at": r["consent_at"],  # added by backend, round 002
    }


def read_run(cur, run_id: str) -> dict:
    cur.execute(RUN_SQL + " where r.id = %s", (uid(run_id),))
    row = cur.fetchone()
    if not row:
        raise NOT_FOUND
    return run_shape(row)


@router.post("/api/runs", status_code=201)
def make_run(body: dict, facts: dict = Depends(current)):
    with user_tx(facts) as cur:
        return read_run(cur, ops.make_run(cur, facts, body))


@router.put("/api/runs/{run_id}/files", status_code=202)
async def put_file(run_id: str, request: Request, facts: dict = Depends(current)):
    rid = uid(run_id)
    name = unquote(request.headers.get("x-file-name", ""))[:255] or "upload"
    declared = int(request.headers.get("content-length") or 0)
    too_big = ApiError(413, "file_too_large", "The file is over the size limit. Split it and upload the parts again.", "file")
    if declared > REQUEST_MAX:
        raise too_big
    config.SPOOL.mkdir(parents=True, exist_ok=True)
    spool_name = uuid.uuid4().hex
    part = config.SPOOL / f"{spool_name}.part"
    size = 0
    try:
        with open(part, "wb") as f:
            async for chunk in request.stream():
                size += len(chunk)
                if size > REQUEST_MAX:
                    raise too_big
                f.write(chunk)
        t_last_byte = time.perf_counter()
        if size == 0:
            raise ApiError(422, "bad_request", "The file is empty. Pick it again.", "file")
        code = await run_in_threadpool(_zip_refusal, part)
        if code:
            def refuse():
                with user_tx(facts) as cur:
                    ops.refuse_upload(cur, facts, rid, code, size)
            await run_in_threadpool(refuse)
            raise ApiError(413, code, ITEM_MESSAGES[code], "file")

        def accept():
            with user_tx(facts) as cur:
                ms = int((time.perf_counter() - t_last_byte) * 1000)
                upload_id = ops.accept_upload(cur, facts, rid, spool_name, name, size, ms)
                os.replace(part, config.SPOOL / spool_name)
                return upload_id
        upload_id = await run_in_threadpool(accept)
    except BaseException:
        part.unlink(missing_ok=True)
        raise
    accept_ms = int((time.perf_counter() - t_last_byte) * 1000)
    return JSONResponse({"upload_id": str(upload_id), "accept_ms": accept_ms}, status_code=202)


def _zip_refusal(path) -> str | None:
    """`zip_too_many_files` or `zip_too_large_unpacked` for a ZIP that may not be opened, from its list of files.
    Anything else, a broken ZIP included, goes on to the worker, which names the problem on the run's page."""
    with open(path, "rb") as f:
        if f.read(4) != b"PK\x03\x04":
            return None
    try:
        zips.zip_precheck(path)
    except zips.ZipRefused as e:
        return e.code if e.code != "bad_zip" else None
    except OSError:
        return None
    return None


@router.post("/api/runs/{run_id}/close")
def close_run(run_id: str, facts: dict = Depends(current)):
    with user_tx(facts) as cur:
        ops.close_run(cur, facts, run_id)
        return read_run(cur, run_id)


@router.post("/api/runs/{run_id}/stop")
def stop_run(run_id: str, facts: dict = Depends(current)):
    with user_tx(facts) as cur:
        ops.stop_run(cur, facts, run_id)
        return read_run(cur, run_id)


@router.get("/api/runs")
def list_runs(limit: int = 50, offset: int = 0, job_id: str | None = None, kind: str | None = None,
              status: str | None = None, facts: dict = Depends(current)):
    limit, offset = page(limit, offset)
    where, args = [], []
    if job_id:
        where.append("r.job_id = %s"), args.append(uid(job_id))
    if kind:
        where.append("r.kind = %s"), args.append(kind)
    if status:
        where.append("r.status = %s"), args.append(status)
    w = (" where " + " and ".join(where)) if where else ""
    with user_tx(facts) as cur:
        cur.execute(RUN_SQL + w + " order by r.created_at desc limit %s offset %s", (*args, limit, offset))
        items = [run_shape(r) for r in cur.fetchall()]
        cur.execute("select count(*) as n from runs r" + w, args)
        return {"items": items, "total": cur.fetchone()["n"]}


@router.get("/api/runs/{run_id}")
def get_run(run_id: str, facts: dict = Depends(current)):
    with user_tx(facts) as cur:
        run = read_run(cur, run_id)
        cur.execute("select to_jsonb(r) as row from runs r where r.id = %s", (uid(run_id),))
        return {**run, "stored": cur.fetchone()["row"]}  # default 87: everything stored about the run


@router.get("/api/runs/{run_id}/items")
def run_items(run_id: str, limit: int = 50, offset: int = 0, outcome: str | None = None,
              facts: dict = Depends(current)):
    limit, offset = page(limit, offset)
    with user_tx(facts) as cur:
        read_run(cur, run_id)
        where, args = "where i.run_id = %s", [uid(run_id)]
        if outcome == "problem":  # added by backend, round 002: failed, refused or skipped
            where += " and i.outcome in ('failed', 'refused', 'skipped_duplicate')"
        elif outcome:
            where += " and i.outcome = %s"
            args.append(outcome)
        cur.execute(
            f"""select i.no, i.stage, i.outcome, i.fail_code, i.file_kind, i.bytes_size, i.pages,
                       c.id as cv_id, c.file_name, c.person_id
                from run_items i left join cvs c on c.id = i.cv_id {where}
                order by i.no limit %s offset %s""", (*args, limit, offset))
        items = [{"no": r["no"], "stage": r["stage"], "outcome": r["outcome"], "fail_code": r["fail_code"],
                  "message": ITEM_MESSAGES.get(r["fail_code"]) if r["fail_code"] else None,
                  "file_kind": r["file_kind"], "bytes_size": r["bytes_size"], "pages": r["pages"],
                  "cv": ({"id": r["cv_id"], "file_name": r["file_name"], "person_id": r["person_id"]}
                         if r["cv_id"] else None)}
                 for r in cur.fetchall()]
        cur.execute(f"select count(*) as n from run_items i {where}", args)
        return {"items": items, "total": cur.fetchone()["n"]}
