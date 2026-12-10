"""A run's stage and end, worked out from its items (api.md "Runs"). Used by jobs (as r_jobs) and api (as r_user).

advance(cur, run_id): moves the run's stage forward to the lowest stage of its unfinished items, writes
run.stage_changed on each move, and ends the run (status done, run.finished) once it is closed, nothing is
spooled and every item has an outcome. Safe to call any number of times; the run row is locked while it runs.
"""

from __future__ import annotations

import json

ORDER = ("receiving", "received", "read", "identity_hidden", "screened", "done")
STAMP = {
    "received": "received_at",
    "read": "read_at",
    "identity_hidden": "hidden_at",
    "screened": "screened_at",
    "done": "done_at",
}


def event(cur, name: str, details: dict, **kw) -> None:
    cur.execute(
        "select event_add(%s, %s::jsonb, p_job_id => %s, p_run_id => %s, p_item_no => %s, p_subject_key => %s,"
        " p_stage => %s, p_unit_id => %s)",
        (
            name,
            json.dumps({k: v for k, v in details.items() if v is not None}),
            kw.get("job_id"),
            kw.get("run_id"),
            kw.get("item_no"),
            kw.get("subject_key"),
            kw.get("stage"),
            kw.get("unit_id"),
        ),
    )


def advance(cur, run_id) -> None:
    # not `for update`: see app/core/ops/runs.py _run
    cur.execute(
        "select id, job_id, kind, stage, status, closed_at, created_at, total from runs where id = %s for no key update",
        (run_id,),
    )
    run = cur.fetchone()
    if not run or run["status"] != "running":
        return
    cur.execute(
        """select (select count(*) from run_uploads where run_id = %(r)s and state = 'spooled') as spooled,
                  count(*) as total,
                  count(*) filter (where outcome is not null or stage = 'done') as finished,
                  count(*) filter (where outcome = 'ok') as ok,
                  count(*) filter (where outcome in ('skipped_duplicate', 'already_held')) as skipped,
                  count(*) filter (where outcome in ('failed', 'refused')) as failed,
                  min(array_position(%(order)s::text[], stage)) filter (where outcome is null and stage <> 'done')
                      as low
           from run_items where run_id = %(r)s""",
        {"r": run_id, "order": list(ORDER)},
    )
    c = cur.fetchone()
    cur_i = ORDER.index(run["stage"])
    if c["spooled"]:
        target = max(cur_i, ORDER.index("received")) if c["total"] else cur_i
    elif c["low"] is not None:
        target = max(cur_i, c["low"] - 1)
    elif c["total"]:
        target = ORDER.index("done") if run["closed_at"] else max(cur_i, ORDER.index("screened"))
    else:
        target = cur_i
    for i in range(cur_i + 1, target + 1):
        st = ORDER[i]
        cur.execute(
            f"update runs set stage = %s, {STAMP[st]} = coalesce({STAMP[st]}, now()) where id = %s", (st, run_id)
        )
        done_n = c["finished"] if st == "done" else None
        if done_n is None:
            cur.execute(
                "select count(*) as n from run_items where run_id = %s and"
                " (outcome is not null or array_position(%s::text[], stage) > %s)",
                (run_id, list(ORDER), i),
            )
            done_n = cur.fetchone()["n"]
        event(
            cur,
            "run.stage_changed",
            {"done": done_n, "total": c["total"]},
            job_id=run["job_id"],
            run_id=run_id,
            stage=st,
        )
    if run["closed_at"] and not c["spooled"] and c["finished"] == c["total"]:
        cur.execute(
            "update runs set status = 'done', stage = 'done', done_at = coalesce(done_at, now()),"
            " total = %s where id = %s returning extract(epoch from (done_at - created_at)) as secs",
            (c["total"], run_id),
        )
        secs = cur.fetchone()["secs"]
        if ORDER.index("done") > target:
            event(
                cur,
                "run.stage_changed",
                {"done": c["finished"], "total": c["total"]},
                job_id=run["job_id"],
                run_id=run_id,
                stage="done",
            )
        cur.execute("select calls, cost_usd from ai_usage_sum(%s, null)", (run_id,))
        use = cur.fetchone() or {}
        if run["kind"] == "rescreen":
            cur.execute(
                """select count(*) as reused from run_items i cross join lateral ai_usage_sum(i.run_id, i.cv_id) u
                   where i.run_id = %s and i.outcome = 'ok' and u.calls = 0""", (run_id,)
            )
            event(cur, "run.repeated", {"reused": cur.fetchone()["reused"], "new_calls": use["calls"]},
                  job_id=run["job_id"], run_id=run_id)
        event(
            cur,
            "run.finished",
            {
                "total": c["total"],
                "ok": c["ok"],
                "skipped": c["skipped"],
                "failed": c["failed"],
                "seconds": round(float(secs or 0), 1),
                "ai_calls": int(use.get("calls") or 0),
                "cost_usd": round(float(use.get("cost_usd") or 0), 6),
            },
            job_id=run["job_id"],
            run_id=run_id,
            stage="done",
        )
