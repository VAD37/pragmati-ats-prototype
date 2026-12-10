"""Runs: make, accept an upload, close, stop (DONE@d995f05 step 2, P4; api.md "Runs")."""

from __future__ import annotations

import psycopg

from app.core import queue, runstate
from app.core.errors import NOT_FOUND, Refused, blocked, uid

OPEN_RUNS_MAX = 2


def _run(cur, run_id: str, lock: bool = False) -> dict:
    # `for no key update`, never `for update`: a row that points at the run (an event, an item, an upload) holds a key
    # share on it until the end of its transaction. A stronger lock taken after one of those is a deadlock with the
    # next one doing the same (the close of a run against uploads in flight). One strength for the run row, everywhere.
    cur.execute("select * from runs where id = %s" + (" for no key update" if lock else ""), (uid(run_id),))
    row = cur.fetchone()
    if not row:
        raise NOT_FOUND
    return row


HAND = "Uploaded by hand"


def hand_source(cur, facts: dict):
    """The client's source for files nobody labelled: made on first use."""
    cur.execute("select id from sources where name = %s", (HAND,))
    row = cur.fetchone()
    if row:
        return row["id"]
    cur.execute(
        "insert into sources (client_id, name, kind) values (%s, %s, 'other') on conflict (client_id, name) "
        "do update set name = excluded.name returning id",
        (facts["client_id"], HAND),
    )
    return cur.fetchone()["id"]


def make_run(cur, facts: dict, body: dict) -> str:
    if body.get("kind", "upload") != "upload":
        raise Refused(422, "bad_request", "Only upload runs are made here.")
    job_id, source_id, consent_at = body.get("job_id"), body.get("source_id"), body.get("consent_at")
    if not job_id:
        raise Refused(422, "bad_request", "A run needs a job.", "job_id")
    if not source_id:  # default 88: the source is "uploaded by hand" until the user says otherwise
        source_id = str(hand_source(cur, facts))
    cur.execute("select id, status, unit_id from jobs where id = %s", (uid(job_id),))
    job = cur.fetchone()
    if not job:
        blocked(cur, "job", job_id)
        raise NOT_FOUND
    if job["status"] != "confirmed":
        raise Refused(
            409, "criteria_not_confirmed", "Screening starts after the criteria are confirmed. Confirm them first."
        )
    cur.execute("select id, consent_default from sources where id = %s", (uid(source_id),))
    source = cur.fetchone()
    if not source:
        raise Refused(
            422, "bad_request", "Source is missing or in the wrong form. Pick one from the list.", "source_id"
        )
    # A time someone stated is kept as stated; else the source's own default that a user set in Settings; else none.
    # No time is made up from the upload clock (gate 3, fix 3): a CV with no time says "consent not stated".
    basis = "stated" if consent_at else None
    if not consent_at and source["consent_default"]:
        consent_at, basis = source["consent_default"], "source_default"
    cur.execute("select value from settings where key = 'upload_limits'")
    lim = (cur.fetchone() or {}).get("value") or {}
    cur.execute("select count(*) as n from runs where kind = 'upload' and status = 'running' and closed_at is null")
    if cur.fetchone()["n"] >= int(lim.get("open_runs") or OPEN_RUNS_MAX):
        raise Refused(429, "too_many_runs", "Two batches are already running. Wait for one to finish, then upload.")
    try:
        cur.execute("savepoint mr")
        cur.execute(
            """insert into runs (client_id, kind, job_id, unit_id, source_id, consent_at, consent_basis, made_by, by_role)
               values (%s, 'upload', %s, %s, %s, %s, %s, %s, %s) returning id""",
            (
                facts["client_id"],
                job["id"],
                job["unit_id"],
                source_id,
                consent_at,
                basis,
                facts["user_id"],
                facts["role"],
            ),
        )
        rid = str(cur.fetchone()["id"])
        cur.execute("release savepoint mr")
        runstate.event(cur, "run.started", {"kind": "upload"}, job_id=str(job["id"]), run_id=rid, stage="received")
    except (
        psycopg.errors.InvalidDatetimeFormat,
        psycopg.errors.DatetimeFieldOverflow,
        psycopg.errors.InvalidTextRepresentation,
    ):
        cur.execute("rollback to savepoint mr")
        raise Refused(
            422, "bad_request", "Consent time is missing or in the wrong form. Fix it and try again.", "consent_at"
        )
    return rid


def accept_upload(cur, facts: dict, run_id: str, spool_name: str, file_name: str, size: int, accept_ms: int) -> str:
    """One spooled upload: a run_uploads row and one `unpack` work row. Never hashes, unpacks or reads.
    The run row is locked first: two files sent at once take their sequence numbers one after the other."""
    run = _run(cur, run_id, lock=True)
    if run["status"] != "running" or run["closed_at"] or run["kind"] != "upload":
        raise Refused(409, "run_closed", "This batch is closed. Start a new batch to add more files.")
    cur.execute("select coalesce(max(seq), 0) + 1 as seq from run_uploads where run_id = %s", (run["id"],))
    seq = cur.fetchone()["seq"]
    cur.execute(
        """insert into run_uploads (run_id, client_id, seq, spool_name, file_name, bytes_size, accept_ms)
           values (%s, %s, %s, %s, %s, %s, %s) returning id""",
        (run["id"], facts["client_id"], seq, spool_name, file_name, size, accept_ms),
    )
    upload_id = str(cur.fetchone()["id"])
    queue.add(cur, "unpack", f"upload:{upload_id}", {"upload_id": upload_id}, str(run["id"]))
    return upload_id


def refuse_upload(cur, facts: dict, run_id: str, code: str, size: int) -> None:
    """A ZIP refused at upload, before it is spooled for unpacking: the event only. No row is kept for the file."""
    run = _run(cur, run_id)
    runstate.event(
        cur,
        "upload.refused",
        {"reason": code, "file_kind": "zip", "bytes_size": size},
        job_id=run["job_id"],
        run_id=run["id"],
    )


def close_run(cur, facts: dict, run_id: str) -> None:
    run = _run(cur, run_id, lock=True)  # the run row first, as the upload does
    cur.execute("update runs set closed_at = coalesce(closed_at, now()) where id = %s", (run["id"],))
    runstate.advance(cur, run["id"])


def triage_item(cur, run_id: str, item_no: int, action: str) -> None:
    """Record a recruiter's decision once without changing the worker outcome or stored CV."""
    run = _run(cur, run_id, lock=True)
    cur.execute("select outcome, fail_code from run_items where run_id = %s and no = %s", (run["id"], item_no))
    item = cur.fetchone()
    if not item:
        raise NOT_FOUND
    if item["outcome"] not in ("failed", "refused"):
        raise Refused(409, "item_not_failed", "Only a file that could not be read can be marked here.")
    name = {"ignore": "run.file_ignored", "report": "run.file_reported"}[action]
    cur.execute("select 1 from events where run_id = %s and item_no = %s and name = %s", (run["id"], item_no, name))
    if not cur.fetchone():
        runstate.event(cur, name, {"reason": item["fail_code"]}, job_id=run["job_id"], unit_id=run["unit_id"],
                       run_id=run["id"], item_no=item_no)


def stop_run(cur, facts: dict, run_id: str) -> int:
    run = _run(cur, run_id)
    if run["status"] != "running":
        return 0
    cur.execute("select run_stop(%s) as dropped", (run["id"],))  # writes run.stopped
    dropped = cur.fetchone()["dropped"]
    cur.execute("update runs set done_at = coalesce(done_at, now()) where id = %s", (run["id"],))
    return dropped
