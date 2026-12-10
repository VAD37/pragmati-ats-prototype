"""The thin slice's work kinds (system-map.md section 4): `unpack` and `read`.

unpack: one spooled upload -> a file, or the files of a ZIP, one member at a time (app/core/zips.py: the spooled
        file stays on disk, only one member is in memory). Type by content. Hash. Same file in the same client:
        skipped. New: a provisional person, a CV, the stored bytes, a run item, and a `read` work row.
read:   one CV -> pages and lines, in a child process (extract.py). Email and phone go to the person.
        Then `mask` (app/jobs/screen.py): the same person by email or phone, and identity hidden.
"""
from __future__ import annotations

import hashlib
import json
import logging
import re
import subprocess
import sys
from collections.abc import Iterator
from pathlib import Path

from app.core import config, db, queue, runstate, zips
from app.core.patterns import PHONE
from app.core import limits
from app.core.zips import sniff, zip_members
from app.jobs.extract import PARSER_BYTES_MAX

log = logging.getLogger("jobs.intake")

CHILD_SECONDS = 20
EMAIL = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
_event = runstate.event


def _next_no(cur, run_id) -> int:
    cur.execute("select coalesce(max(no), 0) + 1 as no from run_items where run_id = %s", (run_id,))
    return cur.fetchone()["no"]


def _refuse_item(cur, work: dict, run: dict, upload_id: str, code: str, size: int, file_kind: str = "other") -> None:
    """One run item that says why a file (or a whole ZIP) was not taken, and its upload.refused event."""
    no = _next_no(cur, run["id"])
    cur.execute(
        """insert into run_items (run_id, client_id, no, upload_id, stage, outcome, fail_code, bytes_size)
           values (%s, %s, %s, %s, 'received', 'refused', %s, %s)""",
        (run["id"], work["client_id"], no, upload_id, code, size))
    _event(cur, "upload.refused", {"reason": code, "file_kind": file_kind, "bytes_size": size},
           job_id=run["job_id"], run_id=run["id"], item_no=no)


def _keep(cur, work: dict, run: dict, upload_id: str, name: str, body: bytes, stored_max: int,
          file_max: int) -> str | None:
    """One file of an upload: a duplicate is skipped, a new one becomes a person, a CV and a `read` work row.
    -> None when a run item was added, or the code it is refused with."""
    rid, job_id, client = run["id"], run["job_id"], work["client_id"]
    if len(body) > file_max:
        return "file_too_large"
    if len(body) > PARSER_BYTES_MAX:
        return "parser_size_limit"
    fkind = sniff(body)
    if fkind == "zip" or fkind is None:
        return "wrong_type"
    fhash = hashlib.sha256(body).hexdigest()
    cur.execute("select c.id, c.state, c.fail_code, exists (select 1 from cv_files f where f.cv_id = c.id) as has_file"
                " from cvs c where file_hash = %s", (fhash,))
    held = cur.fetchone()
    if held:
        if held["state"] == "failed" and not held["has_file"] and held["fail_code"]:
            return held["fail_code"]
        # The same file again. On this job already (or no job): skipped. Held, and new to this job: a link to
        # the job, scored from stored facts, no new read (api.md "Runs", "The same file again").
        on_job = True
        if job_id:
            cur.execute(
                """select exists (select 1 from applications where job_id = %(j)s and cv_id = %(c)s)
                          or exists (select 1 from run_items i join runs r on r.id = i.run_id
                                     where i.cv_id = %(c)s and r.job_id = %(j)s) as on_job""",
                {"j": job_id, "c": held["id"]})
            on_job = cur.fetchone()["on_job"] or held["state"] == "failed"
        no = _next_no(cur, rid)
        cur.execute(
            """insert into run_items (run_id, client_id, no, upload_id, cv_id, stage, outcome, file_kind, bytes_size)
               values (%s, %s, %s, %s, %s, 'received', %s, %s, %s)""",
            (rid, client, no, upload_id, None if on_job else held["id"],
             "skipped_duplicate" if on_job else "already_held", fkind, len(body)))
        _event(cur, "cv.duplicate_skipped", {"reason": "same_file" if on_job else "already_held"},
               job_id=job_id, run_id=rid, item_no=no, stage="received")
        if not on_job:
            queue.add(cur, "score", f"score:{job_id}:{held['id']}",
                      {"cv_id": str(held["id"]), "job_id": str(job_id), "run_id": str(rid)}, str(rid))
        return None
    cur.execute("select coalesce(sum(c.bytes_size), 0) as n from cvs c join cv_files f on f.cv_id = c.id")
    if cur.fetchone()["n"] + len(body) > stored_max:
        return "storage_full"
    no = _next_no(cur, rid)
    cur.execute("insert into persons (client_id, provisional) values (%s, true) returning id", (client,))
    pid = cur.fetchone()["id"]
    cur.execute(
        """insert into cvs (client_id, person_id, file_hash, file_name, file_kind, bytes_size, source_id,
                            consent_at, consent_basis, run_id)
           values (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s) returning id""",
        (client, pid, fhash, name[:255], fkind, len(body), run["source_id"], run["consent_at"],
         run["consent_basis"], rid))
    cv_id = cur.fetchone()["id"]
    cur.execute("insert into cv_files (cv_id, client_id, person_id, bytes) values (%s, %s, %s, %s)",
                (cv_id, client, pid, body))
    cur.execute(
        """insert into person_sources (client_id, person_id, cv_id, source_id, run_id, consent_at, consent_basis)
           values (%s, %s, %s, %s, %s, %s, %s)""",
        (client, pid, cv_id, run["source_id"], rid, run["consent_at"], run["consent_basis"]))
    cur.execute(
        """insert into run_items (run_id, client_id, no, upload_id, cv_id, stage, file_kind, bytes_size)
           values (%s, %s, %s, %s, %s, 'received', %s, %s)""",
        (rid, client, no, upload_id, cv_id, fkind, len(body)))
    queue.add(cur, "read", f"cv:{cv_id}", {"cv_id": str(cv_id), "item_no": no}, str(rid))
    return None


def _members(spool_path, kind: str | None, size: int, file_name: str, file_max: int) -> Iterator[zips.Member]:
    """The files of one spooled upload, one at a time: the members of a ZIP, or the file itself."""
    if kind == "zip":
        for member in zip_members(spool_path, min(file_max, PARSER_BYTES_MAX)):
            if isinstance(member, zips.NotKept) and member.code == "file_too_large" and member.size <= file_max:
                yield zips.NotKept(member.name, "parser_size_limit", member.size)
            else:
                yield member
    elif size > file_max:
        yield zips.NotKept(file_name, "file_too_large", size)
    elif size > PARSER_BYTES_MAX:
        yield zips.NotKept(file_name, "parser_size_limit", size)
    else:
        yield zips.Kept(file_name, spool_path.read_bytes())


def unpack(work: dict) -> Path | None:
    upload_id = work["payload"]["upload_id"]
    with db.tx("r_jobs", client_id=work["client_id"]) as cur:
        # Hash deduplication and stored-byte limits are shared by every run of this client.
        cur.execute("select pg_advisory_xact_lock(hashtextextended('intake:' || ctx_client()::text, 0))")
        cur.execute("""select r.* from runs r join run_uploads u on r.id = u.run_id where u.id = %s
                       for no key update of r""", (upload_id,))
        run = cur.fetchone()
        if not run:
            return None
        cur.execute("select * from run_uploads where id = %s", (upload_id,))
        up = cur.fetchone()
        if not up or not up["spool_name"]:
            return None
        spool_path = config.SPOOL / up["spool_name"]
        if up["state"] != "spooled" or run["status"] != "running":
            return spool_path
        rid, job_id = run["id"], run["job_id"]
        try:
            kind, size = zips.spool_kind(spool_path)
        except FileNotFoundError:
            cur.execute("update run_uploads set state = 'refused', refuse_code = 'spool_missing', file_name = null"
                        " where id = %s", (upload_id,))
            _refuse_item(cur, work, run, upload_id, "spool_missing", int(up["bytes_size"] or 0))
            runstate.advance(cur, rid)
            return
        cur.execute("select value from settings where key = 'upload_limits'")
        lim = (cur.fetchone() or {}).get("value") or {}
        stored_max = int(lim.get("stored_bytes_max") or 1610612736)
        file_max = limits.upload_limits(cur)["file_mb"] * limits.MB
        items, state, refuse_code = 0, "unpacked", None
        try:
            for m in _members(spool_path, kind, size, up["file_name"] or "upload", file_max):
                if isinstance(m, zips.Kept):
                    code, n_bytes = _keep(cur, work, run, upload_id, m.name, m.body, stored_max, file_max), len(m.body)
                else:
                    code, n_bytes = m.code, m.size
                if code:
                    _refuse_item(cur, work, run, upload_id, code, n_bytes)
                items += 1
        except zips.ZipRefused as e:
            # The whole ZIP, or the rest of it: one item says why. Members taken before the stop stay.
            state, refuse_code = ("unpacked" if items else "refused"), e.code
            _refuse_item(cur, work, run, upload_id, e.code, size, "zip")
            items += 1
        cur.execute("update run_uploads set state = %s, refuse_code = %s, file_name = null where id = %s",
                    (state, refuse_code, upload_id))
        cur.execute(
            """update runs set total = (select count(*) from run_items where run_id = %s),
                   stage = case when stage = 'receiving' then 'received' else stage end,
                   received_at = coalesce(received_at, now())
               where id = %s""", (rid, rid))
        _event(cur, "run.received", {"kind": "upload", "source_id": str(run["source_id"]), "files": items},
               job_id=job_id, run_id=rid, stage="received")
        runstate.advance(cur, rid)
    return spool_path


def read_file(kind: str, data: bytes) -> dict:
    """Bytes in, pages out, in a child with an empty environment, a memory cap and a time limit."""
    with limits.parser_slot(CHILD_SECONDS + 5) as ready:
        if not ready:
            return {"error": "parser_unavailable"}
        return _read_in_slot(kind, data)


def _read_in_slot(kind: str, data: bytes) -> dict:
    if len(data) > PARSER_BYTES_MAX:
        return {"error": "parser_size_limit"}
    try:
        r = subprocess.run([sys.executable, "-m", "app.jobs.extract", kind], input=data, stdout=subprocess.PIPE,
                           stderr=subprocess.DEVNULL, timeout=CHILD_SECONDS, env={}, cwd=str(config.ROOT))
    except subprocess.TimeoutExpired:
        return {"error": "read_timeout"}
    try:
        answer = json.loads(r.stdout)
    except ValueError:
        return {"error": "unreadable_file"}
    if isinstance(answer, dict) and ("error" in answer or (r.returncode == 0 and isinstance(answer.get("pages"), list))):
        return answer
    return {"error": "unreadable_file"}


def read(work: dict) -> None:
    cv_id, client = work["payload"]["cv_id"], work["client_id"]
    with limits.parser_slot(CHILD_SECONDS + 5) as ready:
        if not ready:
            raise RuntimeError("parser_unavailable")
        with db.tx("r_jobs", client_id=client) as cur:
            cur.execute("select c.*, case when octet_length(f.bytes) <= %s then f.bytes end as bytes"
                        " from cvs c join cv_files f on f.cv_id = c.id where c.id = %s and c.state = 'received'",
                        (PARSER_BYTES_MAX, cv_id))
            cv = cur.fetchone()
        if not cv:
            return
        data = cv.pop("bytes")
        result: dict = _read_in_slot(cv["file_kind"], data) if data is not None else {"error": "parser_size_limit"}
    if result.get("error") == "parser_unavailable":
        raise RuntimeError("parser_unavailable")
    rid, item_no = cv["run_id"], work["payload"].get("item_no")
    with db.tx("r_jobs", client_id=client) as cur:
        cur.execute("select job_id, status from runs where id = %s for no key update", (rid,))
        run = cur.fetchone()
        if not run or run["status"] != "running":
            return
        cur.execute("select state from cvs where id = %s for no key update", (cv_id,))
        if (cur.fetchone() or {}).get("state") != "received":
            return  # a reclaimed worker already committed the parse or the CV was erased
        job_id = run["job_id"]
        if "error" in result:
            code = result["error"]
            cur.execute("update cvs set state = 'failed', fail_code = %s where id = %s", (code, cv_id))
            cur.execute("delete from cv_files where cv_id = %s", (cv_id,))
            cur.execute("update run_items set outcome = 'failed', fail_code = %s where cv_id = %s and run_id = %s",
                        (code, cv_id, rid))
            _event(cur, "cv.failed", {"fail_code": code}, job_id=job_id, run_id=rid, item_no=item_no,
                   subject_key=str(cv["event_key"]), stage="read")
        else:
            pages = result["pages"]
            emails, phones = [], []
            for p in pages:
                cur.execute(
                    """insert into cv_pages (cv_id, page, client_id, person_id, status, lines)
                       values (%s, %s, %s, %s, %s, %s)""",
                    (cv_id, p["page"], client, cv["person_id"], p["status"], len(p["lines"])))
                for n, text in enumerate(p["lines"], start=1):
                    cur.execute(
                        """insert into cv_text (cv_id, page, line, client_id, person_id, text)
                           values (%s, %s, %s, %s, %s, %s)""", (cv_id, p["page"], n, client, cv["person_id"], text))
                    emails += EMAIL.findall(text)
                    phones += [m.group() for m in PHONE.finditer(text)]  # the mask step's own pattern
            read_n = sum(1 for p in pages if p["status"] == "text")
            cur.execute("update cvs set state = 'read', pages_total = %s, pages_read = %s where id = %s",
                        (result.get("pages_total", len(pages)), read_n, cv_id))
            cur.execute("update persons set email = coalesce(email, %s), phone = coalesce(phone, %s) where id = %s",
                        (emails[0].lower() if emails else None, phones[0].strip() if phones else None, cv["person_id"]))
            cur.execute("update run_items set stage = 'read', pages = %s where cv_id = %s and run_id = %s",
                        (result.get("pages_total", len(pages)), cv_id, rid))
            _event(cur, "cv.read", {
                "file_kind": cv["file_kind"], "pages_found": result.get("pages_total", len(pages)),
                "pages_read": read_n, "pages_image": sum(1 for p in pages if p["status"] == "image"),
                "pages_unreadable": sum(1 for p in pages if p["status"] == "unreadable_font"), "hidden_dropped": 0,
            }, job_id=job_id, run_id=rid, item_no=item_no, subject_key=str(cv["event_key"]), stage="read")
            # Next: the same person by email or phone, then identity hidden (app/jobs/screen.py `mask`).
            queue.add(cur, "mask", f"mask:{cv_id}", {"cv_id": str(cv_id), "item_no": item_no}, str(rid))
        runstate.advance(cur, rid)


def guest_pages(work: dict) -> None:
    """Round 004: one shared view's CV pages, identity hidden in place (app/core/pageview.py)."""
    from app.core import pageview

    pageview.make_guest_pages(work)


KINDS = {"unpack": unpack, "read": read, "guest_pages": guest_pages}
