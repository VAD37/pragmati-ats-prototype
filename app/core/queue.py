"""The queue: rows in `work`, reached only through the schema's functions (db/schema.sql, "Queue").

    add(cur, kind, key, payload, run_id=None)  -> work id. Runs in the caller's transaction, whose app.client_id
                                                  names the client. The same (kind, key) twice is one row.
    claim(kinds, worker)                       -> one row (dict, with client_id and payload) or None.
                                                  Skips rows another worker holds; a lease that ran out is taken again.
    done(work)
    fail(work, code, retry=True)            -> 'ready' (tried again later) or 'failed' (after the client's claim limit,
                                                  setting work_claims_max, 3 if not set; or retry=False)

Payload holds ids only. claim/done/fail run as r_jobs; the ai part passes role="r_ai".
"""

from __future__ import annotations

import json

from app.core import db

# Longer than the longest outside wait of one work row by 30 s or more (health row 18): a real AI call may take
# 120 s (app/ai/client.py), and a row makes one call. A shorter lease let a second worker take a row still running.
LEASE_SECONDS = 180


def add(cur, kind: str, key: str, payload: dict | None = None, run_id: str | None = None) -> int | None:
    cur.execute("select work_add(%s, %s, %s::jsonb, %s::uuid) as id", (kind, key, json.dumps(payload or {}), run_id))
    row = cur.fetchone()
    return row["id"] if row else None


def add_draft(cur, job_id: str, key: str) -> None:
    work_id = add(cur, "ai_draft", key, {"job_id": job_id})
    cur.execute("update job_texts set draft_work_id = %s where job_id = %s", (work_id, job_id))


def claim(kinds: list[str], worker: str, role: str = "r_jobs") -> dict | None:
    with db.tx(role) as cur:
        cur.execute("select * from work_claim(%s::text[], %s, %s)", (kinds, worker, LEASE_SECONDS))
        row = cur.fetchone()
    if not row or row.get("id") is None:
        return None
    if isinstance(row.get("payload"), str):
        row["payload"] = json.loads(row["payload"])
    return row


def done(work: dict, role: str = "r_jobs") -> bool:
    with db.tx(role) as cur:
        cur.execute("select work_done(%s, %s, %s) as finished", (work["id"], work["attempts"], work["locked_by"]))
        return cur.fetchone()["finished"]


def fail(work: dict, code: str, retry: bool = True, role: str = "r_jobs") -> str | None:
    with db.tx(role) as cur:
        cur.execute("select work_fail(%s, %s, %s, %s, %s) as state",
                    (work["id"], work["attempts"], work["locked_by"], code, retry))
        return cur.fetchone()["state"]
