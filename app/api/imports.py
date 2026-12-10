"""Import modules: how many new CVs wait per source, and one click that pulls them into a run (api.md section 5).
The outside source is a mock, asked with no transaction open; the run goes in through the upload path."""

from __future__ import annotations

from fastapi import APIRouter, Depends
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import JSONResponse

from app.api.bodies import Obj, fields
from app.api.runs import read_run
from app.api.session import current, user_tx
from app.core.errors import NOT_FOUND, Refused, blocked, uid
from app.core.ops import imports as ops

router = APIRouter()


@router.get("/api/sources/waiting")
async def waiting(facts: dict = Depends(current)):
    def read():
        with user_tx(facts) as cur:
            items = ops.specs(cur, facts)
            pool, held = ops.pool_of(cur, facts), ops.held_hashes(cur)
            return (
                items,
                pool,
                held,
                [(ops.source_row(cur, s["spec"]["source"]), ops.last_import(cur, s["module"])) for s in items],
            )

    items, pool, held, rows = await run_in_threadpool(read)
    out = []
    for s, (src, last) in zip(items, rows):
        spec = s["spec"]
        n, installed = await run_in_threadpool(ops.ask_waiting, pool, spec["mock"], held)
        # A source that gives everything has no cap: the most one click takes is what waits now.
        most = int(spec["max_per_pull"]) if spec.get("max_per_pull") else (n or 0)
        out.append(
            {
                "module": s["module"],
                "title": s["title"],
                "source": {"id": src["id"] if src else None, "name": spec["source"], "kind": spec["kind"]},
                "waiting": n,
                "next_pull": min(n, ops.count_of(spec, {})) if n is not None else None,
                "max_per_pull": most,
                "pick": "all" if spec.get("pick") == "all_waiting" else "count",
                "last": last,
                "up": n is not None or not installed,
                "installed": installed,
            }
        )
    return {"items": out, "total": len(out)}


@router.post("/api/sources/{module}/import", status_code=202)
async def import_now(module: str, payload: Obj | None = None, facts: dict = Depends(current)):
    body = fields(payload)
    if not body.get("job_id"):
        raise Refused(422, "bad_request", "Pick the job to import into.", "job_id")

    def prepare():
        with user_tx(facts) as cur:
            s = ops.spec_of(ops.specs(cur, facts), module)
            cur.execute("select id, status from jobs where id = %s and not is_template", (uid(body["job_id"]),))
            job = cur.fetchone()
            if not job:
                blocked(cur, "job", body["job_id"])
                raise NOT_FOUND
            if job["status"] != "confirmed":
                raise Refused(
                    409,
                    "criteria_not_confirmed",
                    "Screening starts after the criteria are confirmed. Confirm them first.",
                    "job_id",
                )
            return s, ops.pool_of(cur, facts), ops.held_hashes(cur)

    s, pool, held = await run_in_threadpool(prepare)
    spec = s["spec"]
    count = ops.count_of(spec, body)
    picks = await run_in_threadpool(ops.fetch_batch, pool, spec["mock"], held, count, int(spec.get("repeat_in") or 0))
    if not picks:
        return JSONResponse({"run": None, "files": 0, "repeats": 0, "waiting_left": 0}, status_code=200)

    def write():
        with user_tx(facts) as cur:
            run_id, repeats = ops.start(cur, facts, module, spec, str(uid(body["job_id"])), picks)
            return read_run(cur, run_id), repeats

    run, repeats = await run_in_threadpool(write)
    left, _ = await run_in_threadpool(ops.ask_waiting, pool, spec["mock"], held + [f["sha256"] for f in picks])
    return {"run": run, "files": len(picks), "repeats": repeats, "waiting_left": left or 0}
