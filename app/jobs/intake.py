"""The thin slice's work kinds (system-map.md section 4): `unpack` and `read`.

unpack: one spooled upload -> a file, or the files of a ZIP. Type by content. Hash. Same file in the same client:
        skipped. New: a provisional person, a CV, the stored bytes, a run item, and a `read` work row.
read:   one CV -> pages and lines, in a child process (extract.py). Email and phone go to the person.
        Not built yet: joining to a person who already has them (duplicates), and the `mask` step after.
"""
from __future__ import annotations

import hashlib
import io
import json
import logging
import re
import resource
import subprocess
import sys
import zipfile
from pathlib import PurePosixPath

from app.core import config, db, queue, runstate

log = logging.getLogger("jobs.intake")

FILE_MAX = 10 * 1024 * 1024
ZIP_FILES_MAX = 1500
ZIP_UNPACKED_MAX = 1024 * 1024 * 1024
ZIP_RATIO_MAX = 100
CHILD_MEMORY = 256 * 1024 * 1024
CHILD_SECONDS = 20
EMAIL = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
PHONE = re.compile(r"(?:\+?\d[\d .()-]{7,}\d)")


def sniff(data: bytes) -> str | None:
    """The file's kind by its content, never by its name."""
    if data.startswith(b"%PDF-"):
        return "pdf"
    if data.startswith(b"PK\x03\x04"):
        try:
            with zipfile.ZipFile(io.BytesIO(data)) as z:
                names = set(z.namelist())
        except zipfile.BadZipFile:
            return None
        return "docx" if "word/document.xml" in names else "zip"
    head = data[:4096]
    if b"\x00" in head:
        return None
    try:
        head.decode("utf-8")
        return "text"
    except UnicodeDecodeError:
        return None


def zip_members(data: bytes) -> tuple[list[tuple[str, bytes]], list[tuple[str, str, int]]]:
    """Safe ZIP opening: no name is used as a path; size, count and ratio limits. -> (files, refusals)."""
    files, refused, total = [], [], 0
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        infos = [i for i in z.infolist() if not i.is_dir()]
        if len(infos) > ZIP_FILES_MAX:
            raise ValueError("zip_too_many_files")
        for info in infos:
            name = PurePosixPath(info.filename.replace("\\", "/")).name
            if not name or name.startswith(".") or "__MACOSX" in info.filename:
                continue
            if info.file_size > FILE_MAX:
                refused.append((name, "file_too_large", info.file_size))
                continue
            if info.compress_size and info.file_size / info.compress_size > ZIP_RATIO_MAX:
                refused.append((name, "zip_ratio", info.file_size))
                continue
            total += info.file_size
            if total > ZIP_UNPACKED_MAX:
                raise ValueError("zip_too_large_unpacked")
            with z.open(info) as f:
                body = f.read(FILE_MAX + 1)  # counts as it reads: a lying header cannot pass the limit
            if len(body) > FILE_MAX:
                refused.append((name, "file_too_large", len(body)))
                continue
            files.append((name, body))
    return files, refused


def _event(cur, name: str, details: dict, **kw) -> None:
    cur.execute(
        "select event_add(%s, %s::jsonb, p_job_id => %s, p_run_id => %s, p_item_no => %s, p_subject_key => %s,"
        " p_stage => %s)",
        (name, json.dumps(details), kw.get("job_id"), kw.get("run_id"), kw.get("item_no"), kw.get("subject_key"),
         kw.get("stage")),
    )


def _next_no(cur, run_id) -> int:
    cur.execute("select coalesce(max(no), 0) + 1 as no from run_items where run_id = %s", (run_id,))
    return cur.fetchone()["no"]


def unpack(work: dict) -> None:
    upload_id = work["payload"]["upload_id"]
    spool_path = None
    with db.tx("r_jobs", client_id=work["client_id"]) as cur:
        cur.execute("select * from run_uploads where id = %s", (upload_id,))
        up = cur.fetchone()
        if not up or up["state"] != "spooled":
            return  # done before: nothing to do again
        cur.execute("select * from runs where id = %s for update", (up["run_id"],))  # one unpack per run at a time
        run = cur.fetchone()
        rid, job_id = run["id"], run["job_id"]
        spool_path = config.SPOOL / up["spool_name"]
        try:
            data = spool_path.read_bytes()
        except OSError:
            cur.execute("update run_uploads set state = 'refused', refuse_code = 'spool_missing', file_name = null"
                        " where id = %s", (upload_id,))
            return
        kind = sniff(data)
        refused: list[tuple[str, str, int]] = []
        if kind == "zip":
            try:
                files, refused = zip_members(data)
            except (ValueError, zipfile.BadZipFile) as e:
                code = str(e) if isinstance(e, ValueError) else "bad_zip"
                cur.execute("update run_uploads set state = 'refused', refuse_code = %s, file_name = null"
                            " where id = %s", (code, upload_id))
                _event(cur, "upload.refused", {"reason": code, "file_kind": "zip", "bytes_size": len(data)},
                       job_id=job_id, run_id=rid)
                files = []
        else:
            files = [(up["file_name"] or "upload", data)]
        added = 0
        cur.execute("select value from settings where key = 'upload_limits'")
        lim = (cur.fetchone() or {}).get("value") or {}
        stored_max = int(lim.get("stored_bytes_max") or 1610612736)
        for name, body in files:
            fkind = sniff(body)
            if fkind == "zip" or fkind is None:
                refused.append((name, "wrong_type", len(body)))
                continue
            if len(body) > FILE_MAX:
                refused.append((name, "file_too_large", len(body)))
                continue
            no = _next_no(cur, rid)
            fhash = hashlib.sha256(body).hexdigest()
            cur.execute("select id, state, event_key from cvs where file_hash = %s", (fhash,))
            held = cur.fetchone()
            if held:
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
                outcome = "skipped_duplicate" if on_job else "already_held"
                cur.execute(
                    """insert into run_items (run_id, client_id, no, upload_id, cv_id, stage, outcome, file_kind,
                                              bytes_size)
                       values (%s, %s, %s, %s, %s, 'received', %s, %s, %s)""",
                    (rid, work["client_id"], no, upload_id, None if on_job else held["id"], outcome, fkind, len(body)))
                _event(cur, "cv.duplicate_skipped", {"reason": "same_file" if on_job else "already_held"},
                       job_id=job_id, run_id=rid, item_no=no, stage="received")
                if not on_job:
                    queue.add(cur, "score", f"score:{job_id}:{held['id']}",
                              {"cv_id": str(held["id"]), "job_id": str(job_id), "run_id": str(rid)}, str(rid))
                added += 1
                continue
            cur.execute("select coalesce(sum(bytes_size), 0) as n from cvs")
            if cur.fetchone()["n"] + len(body) > stored_max:
                refused.append((name, "storage_full", len(body)))
                continue
            cur.execute("insert into persons (client_id, provisional) values (%s, true) returning id",
                        (work["client_id"],))
            pid = cur.fetchone()["id"]
            cur.execute(
                """insert into cvs (client_id, person_id, file_hash, file_name, file_kind, bytes_size, source_id,
                                    consent_at, run_id)
                   values (%s, %s, %s, %s, %s, %s, %s, %s, %s) returning id""",
                (work["client_id"], pid, fhash, name[:255], fkind, len(body), run["source_id"], run["consent_at"], rid))
            cv_id = cur.fetchone()["id"]
            cur.execute("insert into cv_files (cv_id, client_id, person_id, bytes) values (%s, %s, %s, %s)",
                        (cv_id, work["client_id"], pid, body))
            cur.execute(
                """insert into person_sources (client_id, person_id, cv_id, source_id, run_id, consent_at)
                   values (%s, %s, %s, %s, %s, %s)""",
                (work["client_id"], pid, cv_id, run["source_id"], rid, run["consent_at"]))
            cur.execute(
                """insert into run_items (run_id, client_id, no, upload_id, cv_id, stage, file_kind, bytes_size)
                   values (%s, %s, %s, %s, %s, 'received', %s, %s)""",
                (rid, work["client_id"], no, upload_id, cv_id, fkind, len(body)))
            queue.add(cur, "read", f"cv:{cv_id}", {"cv_id": str(cv_id), "item_no": no}, str(rid))
            added += 1
        for name, code, size in refused:
            no = _next_no(cur, rid)
            cur.execute(
                """insert into run_items (run_id, client_id, no, upload_id, stage, outcome, fail_code, bytes_size)
                   values (%s, %s, %s, %s, 'received', 'refused', %s, %s)""",
                (rid, work["client_id"], no, upload_id, code, size))
            _event(cur, "upload.refused", {"reason": code, "file_kind": "other", "bytes_size": size},
                   job_id=job_id, run_id=rid, item_no=no)
        cur.execute("update run_uploads set state = 'unpacked', file_name = null where id = %s", (upload_id,))
        cur.execute(
            """update runs set total = (select count(*) from run_items where run_id = %s),
                   stage = case when stage = 'receiving' then 'received' else stage end,
                   received_at = coalesce(received_at, now())
               where id = %s""", (rid, rid))
        _event(cur, "run.received", {"kind": "upload", "source_id": str(run["source_id"]),
                                     "files": added + len(refused)}, job_id=job_id, run_id=rid, stage="received")
        runstate.advance(cur, rid)
    if spool_path:
        spool_path.unlink(missing_ok=True)


def _limit_child() -> None:
    resource.setrlimit(resource.RLIMIT_AS, (CHILD_MEMORY, CHILD_MEMORY))


def read_file(kind: str, data: bytes) -> dict:
    """Bytes in, pages out, in a child with an empty environment, a memory cap and a time limit."""
    try:
        r = subprocess.run([sys.executable, "-m", "app.jobs.extract", kind], input=data, capture_output=True,
                           timeout=CHILD_SECONDS, env={}, cwd=str(config.ROOT), preexec_fn=_limit_child)
    except subprocess.TimeoutExpired:
        return {"error": "read_timeout"}
    try:
        return json.loads(r.stdout or b"{}") or {"error": "unreadable_file"}
    except ValueError:
        return {"error": "unreadable_file" if r.returncode else "read_crashed"}


def read(work: dict) -> None:
    cv_id, client = work["payload"]["cv_id"], work["client_id"]
    with db.tx("r_jobs", client_id=client) as cur:
        cur.execute("select c.*, f.bytes from cvs c join cv_files f on f.cv_id = c.id where c.id = %s", (cv_id,))
        cv = cur.fetchone()
    if not cv or cv["state"] != "received":
        return
    result = read_file(cv["file_kind"], bytes(cv["bytes"]))
    rid, item_no = cv["run_id"], work["payload"].get("item_no")
    with db.tx("r_jobs", client_id=client) as cur:
        cur.execute("select job_id from runs where id = %s", (rid,))
        job_id = (cur.fetchone() or {}).get("job_id")
        if "error" in result:
            code = result["error"]
            cur.execute("update cvs set state = 'failed', fail_code = %s where id = %s", (code, cv_id))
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
                    phones += [m for m in PHONE.findall(text) if sum(c.isdigit() for c in m) >= 9]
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


KINDS = {"unpack": unpack, "read": read}
