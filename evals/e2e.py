"""End-to-end check of the ai part on the mock, against a throwaway database. Not for the live stack.

Needs: a PostgreSQL built from db/schema.sql, db/keep.sql, db/seed/*.sql, with passwords set for ai_login and
jobs_login, and this env: DB_HOST, POSTGRES_DB, POSTGRES_USER, POSTGRES_PASSWORD (owner, for the setup rows the
backend would write), DB_LOGIN=ai_login, DB_PASS_AI, DB_PASS_JOBS, APP_ROOT=<repo>. The AI mock runs in this process
on port 8001 (the mocks part's app, with app/ai/mock.py mounted), AI_MODE=mock calls it over HTTP.

Steps: ai_draft on a seeded job -> confirm -> ai_read of a masked CV -> score (the backend's kind, emulated with
app.ai.scoring.apply as r_jobs) -> ai_judge for the criteria no fact answers -> score again. Then: the same work again
(0 new calls, $0), a public reset (reply reused from keep, $0), the budget at $0, the mock's malformed, down and slow
switches. Prints the rows and writes evals/runs/e2e-latest.json.
"""
from __future__ import annotations

import hashlib
import json
import os
import sys
import threading
import time
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
os.environ.setdefault("AI_PROMPTS_DIR", str(ROOT / "evals" / "prompts"))
os.environ.setdefault("AI_MODE", "mock")
os.environ.setdefault("MOCKS_URL", "http://127.0.0.1:8001")
os.environ.setdefault("AI_MOCK_SLOW_SECONDS", "2")
os.environ.setdefault("AI_MOCK_TIMEOUT", "10")

import httpx  # noqa: E402
import psycopg  # noqa: E402
import uvicorn  # noqa: E402
from psycopg.rows import dict_row  # noqa: E402

from app.ai import scoring, service, work  # noqa: E402
from app.core import db, mask, queue  # noqa: E402

sys.path.insert(0, str(ROOT / "evals"))
import run as ev  # noqa: E402

C = hashlib.md5(b"client:carbon").hexdigest()
C = f"{C[:8]}-{C[8:12]}-{C[12:16]}-{C[16:20]}-{C[20:]}"
J = hashlib.md5(b"job:carbon:seed_cb_job_02").hexdigest()
J = f"{J[:8]}-{J[8:12]}-{J[12:16]}-{J[16:20]}-{J[20:]}"
OUT: dict = {"steps": {}}


def owner():
    return psycopg.connect(host=os.environ["DB_HOST"], dbname=os.environ["POSTGRES_DB"],
                           user=os.environ["POSTGRES_USER"], password=os.environ["POSTGRES_PASSWORD"],
                           row_factory=dict_row, autocommit=True)


def as_jobs():
    conn = psycopg.connect(host=os.environ["DB_HOST"], dbname=os.environ["POSTGRES_DB"], user="jobs_login",
                           password=os.environ["DB_PASS_JOBS"], row_factory=dict_row)
    cur = conn.cursor()
    cur.execute("set local role r_jobs")
    cur.execute("select set_config('app.client_id', %s, true)", (C,))
    return conn, cur


def start_mocks():
    from app.mocks import server

    t = threading.Thread(target=uvicorn.run, args=(server.app,), kwargs={"host": "127.0.0.1", "port": 8001,
                                                                          "log_level": "warning"}, daemon=True)
    t.start()
    for _ in range(50):
        try:
            httpx.get("http://127.0.0.1:8001/health", timeout=1)
            return
        except httpx.HTTPError:
            time.sleep(0.2)
    raise SystemExit("mocks did not start")


def switch(mode: str):
    httpx.post("http://127.0.0.1:8001/mock/switch", json={"mock": "ai", "mode": mode}, timeout=5).raise_for_status()


def add_cv(o, cv_key: str) -> tuple[str, str, list]:
    """The rows the backend's read and mask steps would write, for one fixture CV (owner login, setup only)."""
    man = {r["id"]: r for r in json.loads((ROOT / "fixtures/cvs/manifest.json").read_text())["files"]}
    row = man[cv_key]
    raw = ev.extract(ROOT / "fixtures/cvs" / row["file"])
    lines, _ = ev.mask(raw, row.get("planted") or [])
    fh = hashlib.sha256((ROOT / "fixtures/cvs" / row["file"]).read_bytes()).hexdigest()
    p = o.execute("insert into persons (client_id) values (%s) returning id::text", (C,)).fetchone()["id"]
    cv = o.execute("""insert into cvs (client_id, person_id, file_hash, file_kind, state, pages_total, pages_read)
                      values (%s, %s, %s, 'pdf', 'identity_hidden', %s, %s) returning id::text""",
                   (C, p, fh, row.get("pages") or 1, row.get("pages") or 1)).fetchone()["id"]
    o.execute("""insert into cv_masked (cv_id, client_id, person_id, masking_version, scan_ok)
                 values (%s, %s, %s, 'eval-planted-v1', true)""", (cv, C, p))
    allowed = mask.allowed_lines([text for _, text in lines])
    for (lid, text), visible in zip(lines, allowed):
        pg, ln = lid[1:].split(".")
        o.execute("""insert into cv_masked_lines (cv_id, page, line, client_id, person_id, line_id, text, ai_visible)
                     values (%s, %s, %s, %s, %s, %s, %s, %s)""", (cv, int(pg), int(ln), C, p, lid, text, visible))
    return cv, p, row.get("planted") or []


def add_work(kind: str, key: str, payload: dict):
    with db.tx("r_ai", client_id=C) as cur:
        return queue.add(cur, kind, key, payload)


def drain() -> list:
    done = []
    while True:
        r = service.step("e2e")
        if not r:
            return done
        done.append(r)


def counts(o) -> dict:
    a = o.execute("select count(*) as n from keep.ai_calls").fetchone()["n"]
    u = o.execute("""select count(*) as n, count(*) filter (where status = 'ok') as ok,
                            coalesce(sum(cost_usd), 0)::float as usd from keep.ai_usage""").fetchone()
    return {"ai_calls": a, "usage_rows": u["n"], "usage_ok": u["ok"], "usage_usd": u["usd"]}


def score(cv: str) -> dict:
    conn, cur = as_jobs()
    res = scoring.apply(cur, cv, J, date(2026, 12, 4))
    if res["open"]:
        queue.add(cur, "ai_judge", f"ai_judge:{J}:{cv}", {"cv_id": cv, "job_id": J})
    conn.commit()
    conn.close()
    return res


def show(o, cv: str) -> None:
    print("\n-- criteria (job seed_cb_job_02)")
    for r in o.execute("select position, must, kind, tag, level, text, drafted_by from criteria where job_id = %s "
                       "order by position", (J,)):
        print(f"   {r['position']:>2} {'must' if r['must'] else 'nice'} {r['kind']:<11} {r['tag']:<22} "
              f"{r['level']:<4} {r['drafted_by']:<6} {r['text']}")
    print("-- cv_roles")
    for r in o.execute("select title, start_ym, end_ym, tags, lines[1] as head from cv_roles where cv_id = %s "
                       "order by start_ym desc", (cv,)):
        print(f"   {r['start_ym']} to {r['end_ym']}  {r['title']}  head {r['head']}  tags {r['tags']}")
    print("-- facts")
    for r in o.execute("select kind, tag, status, judged, level, lines, source, prompt_version, model, "
                       "tag_list_version, masking_version from facts where cv_id = %s order by source, tag", (cv,)):
        print(f"   {r['source']:<5} {r['kind']:<11} {r['tag']:<22} {r['status']:<9} judged={r['judged']} "
              f"level={r['level']!r} lines={r['lines']} v=({r['prompt_version']}, {r['model']}, "
              f"list {r['tag_list_version']}, {r['masking_version']})")
    r = o.execute("select card, call_id, model, prompt_version from cv_reads where cv_id = %s", (cv,)).fetchone()
    print(f"-- cv_reads.card {json.dumps(r['card'], ensure_ascii=False)}")
    print("-- verdicts and band")
    a = o.execute("select id, band, order_key, missing_musts, not_checked, rule_version from applications "
                  "where cv_id = %s and job_id = %s", (cv, J)).fetchone()
    for v in o.execute("""select c.position, c.must, c.tag, v.result, v.reason, v.lines from verdicts v
                          join criteria c on c.id = v.criterion_id where v.application_id = %s order by c.position""",
                       (a["id"],)):
        print(f"   {v['position']:>2} {'must' if v['must'] else 'nice'} {v['tag']:<22} {v['result']:<11} "
              f"{v['reason']:<22} {v['lines']}")
    print(f"   band {a['band']}, order key {a['order_key']}, missing musts {a['missing_musts']}, "
          f"not checked {a['not_checked']}, rule {a['rule_version']}")


def main() -> int:
    start_mocks()
    o = owner()
    base = counts(o)

    # 1. draft
    add_work("ai_draft", f"ai_draft:{J}", {"job_id": J})
    OUT["steps"]["draft"] = drain()
    o.execute("update jobs set status = 'confirmed', confirmed_at = now() where id = %s", (J,))
    if not o.execute("select 1 from criteria where job_id = %s and tag like 'new:%%'", (J,)).fetchone():
        n = o.execute("select coalesce(max(position), 0) + 1 as n from criteria where job_id = %s", (J,)).fetchone()["n"]
        o.execute("""insert into criteria (client_id, job_id, position, must, kind, tag, level, text, drafted_by)
                     values (%s, %s, %s, false, 'skill', 'new:ifrs 9', '', 'IFRS 9', 'person')""", (C, J, n))

    # 2. read, score, judge, score
    cv, person, planted = add_cv(o, "cb-017")
    add_work("ai_read", f"ai_read:{cv}", {"cv_id": cv, "job_id": J})
    OUT["steps"]["read"] = drain()
    first = score(cv)
    OUT["steps"]["score_1"] = {"band": first["band"], "open": len(first["open"]),
                               "results": sorted({v["result"] for v in first["verdicts"]})}
    OUT["steps"]["judge"] = drain()
    final = score(cv)
    OUT["steps"]["score_2"] = {"band": final["band"], "open": len(final["open"])}
    show(o, cv)
    after_first = counts(o)
    OUT["first_pass"] = {"before": base, "after": after_first}
    queued = o.execute("select kind, key, state from work where kind = 'score' order by id").fetchall()
    OUT["score_rows_added_by_ai"] = [dict(r) for r in queued]
    print(f"\n-- score work rows the ai part added for the backend: {[r['key'][-30:] for r in queued]}")

    # 3. the same work again: 0 new calls, $0
    for kind, payload in (("ai_draft", {"job_id": J}), ("ai_read", {"cv_id": cv, "job_id": J}),
                          ("ai_judge", {"cv_id": cv, "job_id": J})):
        work.KINDS[kind]({"id": 0, "kind": kind, "client_id": C, "payload": payload})
    again = counts(o)
    OUT["repeat"] = {"new_calls": again["ai_calls"] - after_first["ai_calls"],
                     "new_usage_rows": again["usage_rows"] - after_first["usage_rows"],
                     "new_usd": round(again["usage_usd"] - after_first["usage_usd"], 6)}
    print(f"\n-- the same work run twice: {OUT['repeat']}")

    # 4. a public reset keeps keep: the read reply is reused from keep.ai_calls, $0
    o.execute("delete from facts where cv_id = %s", (cv,))
    o.execute("delete from cv_roles where cv_id = %s", (cv,))
    o.execute("delete from cv_reads where cv_id = %s", (cv,))
    work.KINDS["ai_read"]({"id": 0, "kind": "ai_read", "client_id": C, "payload": {"cv_id": cv}})
    reuse = counts(o)
    st = o.execute("select status, cost_usd::float from keep.ai_usage order by at desc, created_at desc limit 1").fetchone()
    OUT["reuse_after_reset"] = {"new_calls": reuse["ai_calls"] - again["ai_calls"],
                                "new_usage_rows": reuse["usage_rows"] - again["usage_rows"],
                                "last_usage": st, "facts_back": o.execute(
                                    "select count(*) as n from facts where cv_id = %s", (cv,)).fetchone()["n"]}
    print(f"-- facts wiped, read again: {OUT['reuse_after_reset']}")

    # 5. budget at $0
    cv2, _, _ = add_cv(o, "cb-014")
    os.environ["AI_BUDGET_USD"] = "0"
    add_work("ai_read", f"ai_read:{cv2}", {"cv_id": cv2})
    OUT["steps"]["budget_zero"] = drain()
    os.environ["AI_BUDGET_USD"] = "10"
    w = o.execute("select kind, state, attempts, last_error_code from work where key = %s", (f"ai_read:{cv2}",)).fetchone()
    u = o.execute("select status, cost_usd::float, purpose from keep.ai_usage where status = 'refused' "
                  "order by created_at desc limit 1").fetchone()
    e = o.execute("select name, details from events where name = 'ai.call_refused' order by id desc limit 1").fetchone()
    OUT["budget_zero"] = {"work": dict(w), "usage": u, "event": e, "calls_made": counts(o)["ai_calls"] - reuse["ai_calls"]}
    print(f"\n-- budget $0: work {dict(w)}; usage {u}; event {e}")

    # 6. mock switches: malformed, down (tried again), slow
    res = {}
    for mode, key in (("malformed", "cb-015"), ("down", "cb-016"), ("slow", "cb-018")):
        cvx, _, _ = add_cv(o, key)
        switch(mode)
        add_work("ai_read", f"ai_read:{cvx}", {"cv_id": cvx})
        t = time.time()
        out = drain()
        w = o.execute("select state, attempts, last_error_code from work where key = %s", (f"ai_read:{cvx}",)).fetchone()
        res[mode] = {"outcome": out, "work": dict(w), "seconds": round(time.time() - t, 1)}
        switch("none")
        if mode == "down":  # the mock is back: the item is tried again and finishes
            o.execute("update work set run_after = now() where key = %s", (f"ai_read:{cvx}",))
            res["down_then_back"] = drain()
    OUT["switches"] = res
    print(f"-- mock switches: {json.dumps(res)}")

    # 7. what reached the AI: planted details, job text with CV text
    texts = [r["request_text"] or "" for r in o.execute("select request_text from keep.ai_calls")]
    found = sum(1 for t in texts for p in planted if p.get("value") and p["value"].lower() in t.lower())
    both = sum(1 for t in texts if "<job>" in t and ("<cv>" in t or "<cv_lines>" in t))
    OUT["leak_scan"] = {"requests": len(texts), "planted_found": found, "job_and_cv_together": both}
    v = o.execute("""select count(*) filter (where prompt_version is null or model is null or tag_list_version is null
                            or masking_version is null) as missing, count(*) as n from facts""").fetchone()
    OUT["versions_missing"] = v
    OUT["final"] = counts(o)
    print(f"-- leak scan {OUT['leak_scan']}; facts missing a version {v}; totals {OUT['final']}")
    (ROOT / "evals/runs").mkdir(exist_ok=True)
    (ROOT / "evals/runs/e2e-latest.json").write_text(json.dumps(OUT, default=str, indent=1) + "\n")
    print("written: evals/runs/e2e-latest.json")
    return 0


if __name__ == "__main__":
    sys.exit(main())
