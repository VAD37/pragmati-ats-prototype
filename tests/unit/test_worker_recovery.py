"""A failed attachment or a lost acknowledgement must leave the next worker able to finish."""
from uuid import uuid4

import psycopg
import pytest

from app.ai import service, work as ai_work
from app.jobs import worker


def test_failed_item_and_transient_db_outage_do_not_stop_next_job(monkeypatch):
    import threading

    stop = threading.Event()
    bad = {"id": 1, "kind": "broken"}
    good = {"id": 2, "kind": "valid"}
    claims = iter([bad, good])
    finished = []

    def broken(item):
        raise worker.WorkFailed("unreadable_file")

    def unavailable(*args, **kwargs):
        raise psycopg.OperationalError("database restarting")

    def done(item):
        finished.append(item["id"])
        stop.set()
        return True

    monkeypatch.setattr(stop, "wait", lambda seconds: False)
    monkeypatch.setattr(worker, "sweep", lambda: 0)
    monkeypatch.setattr(worker, "KINDS", {"broken": broken, "valid": lambda item: None})
    monkeypatch.setattr(worker.queue, "claim", lambda *args: next(claims))
    monkeypatch.setattr(worker.queue, "fail", unavailable)
    monkeypatch.setattr(worker.queue, "done", done)
    worker.loop("worker", stop)
    assert finished == [2]


def test_model_ack_outage_leaves_claim_for_recovery(monkeypatch):
    item = {"id": 1, "kind": "ai_read"}

    def unavailable(*args, **kwargs):
        raise psycopg.OperationalError("no acknowledgement")

    monkeypatch.setattr(service.queue, "claim", lambda *args, **kwargs: item)
    monkeypatch.setattr(ai_work, "KINDS", {"ai_read": lambda work: None})
    monkeypatch.setattr(service.queue, "done", unavailable)
    monkeypatch.setattr(service.queue, "fail", lambda *args, **kwargs: pytest.fail("rewrote ambiguous result"))
    with pytest.raises(psycopg.OperationalError):
        service.step("model")


def test_job_attachment_survives_storage_and_ack_failures(monkeypatch, tmp_path):
    from app.jobs import screen

    job_id, file_id = str(uuid4()), uuid4().hex
    item = {"id": 1, "kind": "job_file", "client_id": "client", "payload": {"job_id": job_id, "file_id": file_id}}
    spool = tmp_path / f"job-{job_id}.{file_id}"
    other = tmp_path / f"job-{job_id}.{uuid4().hex}"
    spool.write_bytes(b"A plain job description with enough text.")
    other.write_bytes(b"Another attachment")
    monkeypatch.setattr(screen.config, "SPOOL", tmp_path)
    monkeypatch.setattr(screen, "read_file", lambda kind, data: {"pages": [{"lines": [data.decode()]}]})
    written = []
    failed = []

    def unavailable(*args):
        raise psycopg.OperationalError("database restarting")

    monkeypatch.setattr(screen.ops, "store_job_text", unavailable)
    monkeypatch.setattr(worker.queue, "fail", lambda work, code: failed.append(code) or "ready")
    worker.finish(item)
    assert spool.exists() and failed == ["crash"]

    monkeypatch.setattr(screen.ops, "store_job_text", lambda *args: written.append(args))
    monkeypatch.setattr(worker.queue, "done", unavailable)
    with pytest.raises(psycopg.OperationalError):
        worker.finish(item)
    assert spool.exists()
    monkeypatch.setattr(worker.queue, "done", lambda work: False)
    worker.finish(item)
    assert spool.exists()
    monkeypatch.setattr(worker.queue, "done", lambda work: True)
    worker.finish(item)
    assert written[-1] == ("client", job_id, "A plain job description with enough text.", file_id)
    assert not spool.exists()
    assert other.read_bytes() == b"Another attachment"


@pytest.mark.parametrize("initial_state,pending", [("drafting", "replacement"), ("drafting", None), ("failed", None)])
def test_recruiter_can_supersede_a_replacement_and_confirm(monkeypatch, initial_state, pending):
    """Exercise the actual manual-save, confirmation and AI completion statements in both orders."""
    import sqlite3
    from contextlib import nullcontext

    from app.core.errors import Refused
    from app.core.ops import jobs, work as ops

    with sqlite3.connect(":memory:") as db:
        db.row_factory = sqlite3.Row
        db.executescript("""
            create table job_texts(job_id text, pending_file_id text, source_text_hash text, criteria_state text, draft_work_id integer);
            create table jobs(id text, status text, confirmed_by text, confirmed_role text, confirmed_at text, pay_band text);
            create table criteria(id text, client_id text, job_id text, position integer, must integer, kind text,
                tag text, any_of text, level text, text text, drafted_by text, edited integer, ai_draft text);
            insert into jobs(id,status) values('job','draft');
            insert into criteria(job_id,must,edited,text) values('job',1,0,'Old draft');
        """)
        db.execute("insert into job_texts values('job',?,'old',?,1)", (pending, initial_state))

        class Cursor:
            def execute(self, sql, params):
                sql = (sql.replace("%s", "?").replace(" for update", "").replace("::text[]", "")
                       .replace("::text", "").replace("::jsonb", "").replace("::uuid", "").replace("now()", "'now'"))
                self.result = db.execute(sql, tuple(str(p) if isinstance(p, list) else p for p in params))

            def fetchone(self):
                return self.result.fetchone()

            def fetchall(self):
                return self.result.fetchall()

        cur = Cursor()
        facts = {"user_id": "user", "role": "recruiter", "client_id": "client"}
        job = {"id": "job", "status": "draft", "external_ref": None, "unit_id": "unit"}
        monkeypatch.setattr(jobs, "_job", lambda *args, **kw: job)
        monkeypatch.setattr(jobs, "_check", lambda *args, **kw: ({}, []))
        monkeypatch.setattr(jobs, "event", lambda *args, **kw: None)
        monkeypatch.setattr(jobs.modules, "emit", lambda *args, **kw: None)
        monkeypatch.setattr(ops.db, "tx", lambda *args, **kw: nullcontext(cur))
        if initial_state == "drafting":
            with pytest.raises(Refused) as denied:
                jobs.confirm_job(cur, facts, "job")
            assert denied.value.code == "criteria_pending"
        jobs.put_criteria(cur, facts, "job", {"criteria": [{"text": "Recruiter's checked requirement"}]})
        ops.store_job_text("client", "job", None, "replacement")
        assert not ai_work._finish_draft(cur, "job", 1, "old", "drafted")
        assert not ai_work._finish_draft(cur, "job", 1, "old", "failed")
        jobs.confirm_job(cur, facts, "job")
        assert db.execute("select status from jobs").fetchone()[0] == "confirmed"
        assert tuple(db.execute("select pending_file_id,criteria_state from job_texts").fetchone()) == (None, "drafted")
        assert db.execute("select text from criteria").fetchone()[0] == "Recruiter's checked requirement"
