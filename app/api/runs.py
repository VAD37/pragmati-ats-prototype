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
from typing import Literal
from urllib.parse import unquote

from fastapi import APIRouter, Depends, Header, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import JSONResponse
from pydantic import BaseModel

from app.api.ai import current_ai
from app.api.common import ITEM_MESSAGES, page, retry_once, uid
from app.api.errors import NOT_FOUND, ApiError
from app.api.session import current, user_tx
from app.core import config, limits, zips
from app.core.ops import runs as ops

router = APIRouter()

RUN_SQL = """
select r.id, r.kind, r.stage, r.status, r.total, r.created_at as started_at, r.done_at as ended_at,
       r.closed_at, r.job_id, j.title as job_title, r.source_id, s.name as source_name, r.by_role,
       u.name as by_name,
       (select count(*) from run_items i where i.run_id = r.id and i.stage in ('received','read','identity_hidden','screened','done')) as n_received,
       (select count(*) from run_items i where i.run_id = r.id and i.stage in ('read','identity_hidden','screened','done')) as n_read,
       (select count(*) from run_items i where i.run_id = r.id and i.stage in ('identity_hidden','screened','done')) as n_hidden,
       (select count(*) from run_items i where i.run_id = r.id and i.stage in ('screened','done')) as n_screened,
       (select count(*) from run_items i where i.run_id = r.id and i.stage = 'done') as n_done,
       (select count(*) from run_items i where i.run_id = r.id and i.outcome = 'ok') as n_ready,
       (select count(*) from run_items i where i.run_id = r.id and i.outcome in ('skipped_duplicate','already_held')) as n_skipped,
       (select count(*) from run_items i where i.run_id = r.id and i.outcome in ('failed','refused')) as n_failed,
       (select count(*) from run_items i where i.run_id = r.id and i.outcome in ('failed','refused')
          and not exists (select 1 from events e where e.run_id = i.run_id and e.item_no = i.no
                          and e.name = 'run.file_ignored')) as needs_file_review,
       r.consent_at, r.consent_basis,
       (select count(*) from keep.ai_usage u where u.run_id = r.id and u.status = 'ok') as ai_calls,
       (select coalesce(sum(u.cost_usd), 0) from keep.ai_usage u where u.run_id = r.id) as cost_usd,
       (select case when bool_or(u.origin = 'mock' or u.model = 'mock') then 'mock'
                    when count(*) filter (where u.status <> 'reused') > 0 then 'real' end
          from keep.ai_usage u where u.run_id = r.id) as ai_mode,
       (select (array_agg(u.model order by u.at desc) filter (where u.status = 'ok'))[1]
          from keep.ai_usage u where u.run_id = r.id) as ai_model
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
        "ready": r["n_ready"], "skipped": r["n_skipped"], "failed": r["n_failed"], "needs_file_review": r["needs_file_review"],
        "ai_calls": r["ai_calls"], "cost_usd": float(r["cost_usd"] or 0),
        # what answered this run's AI calls; before any call, what the AI part answers with now
        "ai": {"mode": r["ai_mode"] or current_ai()["mode"], "model": r["ai_model"] or current_ai()["model"]},
        "consent_at": r["consent_at"],  # null when nobody stated one and no source default is set
        "consent_basis": r["consent_basis"] or "not_stated",  # stated | source_default | not_stated
    }


def read_run(cur, run_id: str) -> dict:
    cur.execute(RUN_SQL + " where r.id = %s", (uid(run_id),))
    row = cur.fetchone()
    if not row:
        raise NOT_FOUND
    return run_shape(row)


class RunIn(BaseModel):
    """A new upload run. A field left out is not sent; the operation names the one that is wrong."""

    job_id: str | None = None
    source_id: str | None = None
    consent_at: str | None = None
    kind: str | None = None


@router.post("/api/runs", status_code=201)
def make_run(body: RunIn, facts: dict = Depends(current)):
    with user_tx(facts) as cur:
        return read_run(cur, ops.make_run(cur, facts, body.model_dump(exclude_unset=True)))


@router.put("/api/runs/{run_id}/files", status_code=202)
async def put_file(
    run_id: str,
    request: Request,
    x_file_name: str = Header("", max_length=2048),
    content_length: int = Header(0, ge=0),
    facts: dict = Depends(current),
):
    """One file as the raw body. The headers are the request's typed part: `x-file-name` (percent-encoded) and
    `content-length`."""
    rid = uid(run_id)
    name = unquote(x_file_name)[:255] or "upload"
    declared = content_length

    def read_limits():
        with user_tx(facts) as cur:
            return limits.upload_limits(cur)

    lim = await run_in_threadpool(read_limits)  # the one source of the numbers: the client's `upload_limits`
    request_max, file_max = lim["request_mb"] * limits.MB, lim["file_mb"] * limits.MB
    too_big = ApiError(413, "file_too_large", ITEM_MESSAGES["file_too_large"].format(**lim), "file")
    if declared > request_max:
        raise too_big
    config.SPOOL.mkdir(parents=True, exist_ok=True)
    spool_name = uuid.uuid4().hex
    part = config.SPOOL / f"{spool_name}.part"
    size = 0
    try:
        with open(part, "wb") as f:
            async for chunk in request.stream():
                size += len(chunk)
                if size > request_max:
                    raise too_big
                f.write(chunk)
        t_last_byte = time.perf_counter()
        if size == 0:
            raise ApiError(422, "bad_request", "The file is empty. Pick it again.", "file")
        code = await run_in_threadpool(_zip_refusal, part, file_max)
        if code:
            def refuse():
                with user_tx(facts) as cur:
                    ops.refuse_upload(cur, facts, rid, code, size)
            await run_in_threadpool(refuse)
            raise ApiError(413, code, ITEM_MESSAGES[code].format(**lim), "file")

        def accept():
            with user_tx(facts) as cur:
                ms = int((time.perf_counter() - t_last_byte) * 1000)
                upload_id = ops.accept_upload(cur, facts, rid, spool_name, name, size, ms)
                os.replace(part, config.SPOOL / spool_name)
                return upload_id
        upload_id = await run_in_threadpool(retry_once, accept)
    except BaseException:
        part.unlink(missing_ok=True)
        raise
    accept_ms = int((time.perf_counter() - t_last_byte) * 1000)
    return JSONResponse({"upload_id": str(upload_id), "accept_ms": accept_ms}, status_code=202)


def _zip_refusal(path, file_max: int) -> str | None:
    """`zip_too_many_files` or `zip_too_large_unpacked` for a ZIP that may not be opened, from its list of files.
    Anything else, a broken ZIP included, goes on to the worker, which names the problem on the run's page."""
    with open(path, "rb") as f:
        if f.read(4) != b"PK\x03\x04":
            return None
    try:
        zips.zip_precheck(path, file_max)
    except zips.ZipRefused as e:
        return e.code if e.code != "bad_zip" else None
    except OSError:
        return None
    return None


@router.post("/api/runs/{run_id}/close")
def close_run(run_id: str, facts: dict = Depends(current)):
    def close():
        with user_tx(facts) as cur:
            ops.close_run(cur, facts, run_id)
            return read_run(cur, run_id)

    return retry_once(close)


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
        lim = limits.upload_limits(cur)
        where, args = "where i.run_id = %s", [uid(run_id)]
        if outcome == "problem":  # added by backend, round 002: failed, refused or skipped
            where += " and i.outcome in ('failed', 'refused', 'skipped_duplicate')"
        elif outcome == "unread":
            where += " and i.outcome in ('failed', 'refused')"
        elif outcome:
            where += " and i.outcome = %s"
            args.append(outcome)
        cur.execute(
            f"""select i.no, i.stage, i.outcome, i.fail_code, i.file_kind, i.bytes_size, i.pages,
                       c.id as cv_id, c.file_name, c.person_id,
                       case when i.outcome in ('failed', 'refused') and (i.cv_id is null or c.id is not null)
                            then exists (select 1 from cv_files f where f.cv_id = c.id) end as original_stored,
                       coalesce(t.ignored, false) as ignored, coalesce(t.reported, false) as reported
                from run_items i left join cvs c on c.id = i.cv_id
                left join (select item_no, bool_or(name = 'run.file_ignored') as ignored,
                                  bool_or(name = 'run.file_reported') as reported from events
                           where run_id = %s and name in ('run.file_ignored', 'run.file_reported')
                           group by item_no) t on t.item_no = i.no
                {where} order by i.no limit %s offset %s""", (uid(run_id), *args, limit, offset))
        items = [{"no": r["no"], "stage": r["stage"], "outcome": r["outcome"], "fail_code": r["fail_code"],
                  "message": ITEM_MESSAGES[r["fail_code"]].format(**lim) if r["fail_code"] in ITEM_MESSAGES
                  else None,
                  "file_kind": r["file_kind"], "bytes_size": r["bytes_size"], "pages": r["pages"],
                  "original_stored": r["original_stored"], "ignored": r["ignored"], "reported": r["reported"],
                  "cv": ({"id": r["cv_id"], "file_name": r["file_name"], "person_id": r["person_id"]}
                         if r["cv_id"] else None)}
                 for r in cur.fetchall()]
        cur.execute(f"select count(*) as n from run_items i {where}", args)
        return {"items": items, "total": cur.fetchone()["n"]}


class FileTriage(BaseModel):
    action: Literal["ignore", "report"]


@router.post("/api/runs/{run_id}/items/{item_no}/triage", status_code=204)
def triage_item(run_id: str, item_no: int, body: FileTriage, facts: dict = Depends(current)):
    with user_tx(facts) as cur:
        ops.triage_item(cur, run_id, item_no, body.action)
