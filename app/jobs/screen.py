"""Work kinds after `read`: mask, score, job_file. Thin: parse the work row, call the operation in
app/core/ops/work.py. Opening a job file stays here: files are opened only by `jobs`, in a child process.

mask      {"cv_id", "item_no"?}                       -> ops.work.mask_cv
score     {"cv_id"?, "job_id", "run_id"?, "rescreen"?} -> ops.work.score_cv
job_file  {"job_id"}                                  -> read the spooled file, then ops.work.store_job_text
"""
from __future__ import annotations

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


def handle_job_file(work: dict) -> None:
    client, job_id = str(work["client_id"]), work["payload"]["job_id"]
    spool = config.SPOOL / f"job-{job_id}"
    try:
        data = spool.read_bytes()
    except OSError:
        data = b""
    try:
        if ops.job_text_state(client, job_id) not in ("drafting", "none"):
            return
        kind = sniff(data) if data else None
        result = read_file(kind, data) if kind in ("pdf", "docx", "text") else {"error": "wrong_type"}
        raw = None if "error" in result else "\n".join(
            line for pg in result.get("pages") or [] for line in pg.get("lines") or [])
        ops.store_job_text(client, job_id, raw)
    finally:
        spool.unlink(missing_ok=True)


KINDS = {"mask": handle_mask, "score": handle_score, "job_file": handle_job_file}
