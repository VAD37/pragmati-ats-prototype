"""Work kinds after `read`: mask, score, job_file. Thin: parse the work row, call the operation in
app/core/ops/work.py. Opening a job file stays here: files are opened only by `jobs`, in a child process.

mask      {"cv_id", "item_no"?}                       -> ops.work.mask_cv
score     {"cv_id"?, "job_id", "run_id"?, "rescreen"?} -> ops.work.score_cv
job_file  {"job_id"}                                  -> read the spooled file, then ops.work.store_job_text
"""
from __future__ import annotations

from pathlib import Path
from uuid import UUID

from app.core import config
from app.core.ops import work as ops
from app.jobs.intake import read_file, sniff
from app.jobs.worker import WorkFailed


def handle_mask(work: dict) -> None:
    p = work["payload"]
    try:
        ops.mask_cv(str(work["client_id"]), p["cv_id"], p.get("item_no"))
    except ops.Stop as e:
        raise WorkFailed(e.code)


def handle_score(work: dict) -> None:
    try:
        ops.score_cv(str(work["client_id"]), work["payload"], work.get("key", ""), work.get("run_id"))
    except ops.Stop as e:
        raise WorkFailed(e.code)


def job_spool(work: dict) -> Path:
    job_id = str(UUID(work["payload"]["job_id"]))
    file_id = work["payload"].get("file_id")
    return config.SPOOL / (f"job-{job_id}.{UUID(file_id).hex}" if file_id else f"job-{job_id}")


def remove_job_file(work: dict) -> None:
    job_spool(work).unlink(missing_ok=True)


def handle_job_file(work: dict) -> Path:
    client, job_id = str(work["client_id"]), work["payload"]["job_id"]
    file_id = work["payload"].get("file_id")
    spool = job_spool(work)
    try:
        data = spool.read_bytes()
    except FileNotFoundError:
        data = b""
    kind = sniff(data) if data else None
    result: dict = read_file(kind, data) if kind in ("pdf", "docx", "text") else {"error": "wrong_type"}
    if result.get("error") == "parser_unavailable":
        raise RuntimeError("parser_unavailable")
    raw = None if "error" in result else "\n".join(
        line for pg in result.get("pages") or [] for line in pg.get("lines") or [])
    ops.store_job_text(client, job_id, raw, file_id)
    return spool


KINDS = {"mask": handle_mask, "score": handle_score, "job_file": handle_job_file, "remove_job_file": remove_job_file}
