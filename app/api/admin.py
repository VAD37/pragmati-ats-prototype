"""Erase a person, the home numbers, the activity log by run and stage, the operations page, the numbers panel and
the recently viewed list (api.md section 5; steps 17, 18, P1, P2, P3). Reads here; every write is a named operation
in app/core/ops/admin.py."""

from __future__ import annotations

import os
from datetime import datetime, timezone
from concurrent.futures import ThreadPoolExecutor

import httpx
from fastapi import APIRouter, Depends, Response
from prometheus_client.parser import text_string_to_metric_families

from app.api.ai import current_ai
from app.api.bodies import Obj, fields
from app.api.common import page, uid
from app.api.errors import NOT_FOUND, ApiError
from app.api.session import current, user_tx
from app.core import config
from app.core.ops import admin as ops
from app.core.ops import library, numbers

router = APIRouter()


# ---------------------------------------------------------------- erase (step 17)
@router.post("/api/persons/{person_id}/erase")
def erase(person_id: str, facts: dict = Depends(current)):
    with user_tx(facts) as cur:
        return {"receipt": ops.erase_person(cur, facts, person_id)}


@router.get("/api/erasure-receipts")
def receipts(limit: int = 50, offset: int = 0, facts: dict = Depends(current)):
    limit, offset = page(limit, offset)
    with user_tx(facts) as cur:
        cur.execute(
            """select e.id, e.at, e.by_role, e.counts, u.name as by_name from erasure_receipts e
                       left join users u on u.id = e.by_user order by e.at desc limit %s offset %s""",
            (limit, offset),
        )
        items = [ops.receipt_shape(r) for r in cur.fetchall()]
        cur.execute("select count(*) as n from erasure_receipts")
        return {"items": items, "total": cur.fetchone()["n"]}


# ---------------------------------------------------------------- home (step 18)
@router.get("/api/home")
def home(facts: dict = Depends(current)):
    """Every number is a count of rows the caller may see, so each equals the database's own count."""
    with user_tx(facts) as cur:
        cur.execute("select count(*) as n from cvs")
        cvs_held = cur.fetchone()["n"]
        age = library.max_age_months(cur)
        cvs_old = 0
        if age:
            cur.execute("select count(*) as n from cvs where created_at < now() - make_interval(months => %s)", (age,))
            cvs_old = cur.fetchone()["n"]
        cur.execute(
            "select count(*) filter (where status = 'draft') as draft, count(*) filter (where status = 'confirmed')"
            " as confirmed, count(*) filter (where status = 'closed') as closed from jobs where not is_template"
        )
        by_status = dict(cur.fetchone())
        cur.execute("select count(*) as n from runs where status = 'running'")
        running = cur.fetchone()["n"]
        # a link is waiting while it is live, not ended and someone on the shortlist has not answered
        cur.execute("""select count(*) as n from links l where l.state = 'live' and l.ends_at > now()
                       and exists (select 1 from applications a where a.job_id = l.job_id and a.shortlisted
                                   and not exists (select 1 from link_answers x where x.link_id = l.id
                                                   and x.application_id = a.id))""")
        links_waiting = cur.fetchone()["n"]
        cur.execute("select count(*) as n from link_answers where confirmed_at is null")
        answers_waiting = cur.fetchone()["n"]
        cur.execute("select count(*) as n from applications where shortlisted")
        shortlisted = cur.fetchone()["n"]
        cur.execute("""select to_char(d, 'YYYY-MM-DD') as day, (select count(*) from cvs c
                         where c.created_at >= d and c.created_at < d + interval '1 day') as count
                       from generate_series(current_date - 13, current_date, interval '1 day') d order by d""")
        by_day = [dict(r) for r in cur.fetchall()]
        cur.execute("""select s.name, count(*) as count from cvs c join sources s on s.id = c.source_id
                       group by s.name order by count(*) desc, s.name limit 12""")
        by_source = [dict(r) for r in cur.fetchall()]
        cur.execute("""select count(*) filter (where coalesce(person_band, band) = 'strong') as strong,
                              count(*) filter (where coalesce(person_band, band) = 'good') as good,
                              count(*) filter (where coalesce(person_band, band) = 'partial') as partial,
                              count(*) filter (where coalesce(person_band, band) = 'low') as low from applications""")
        bands = dict(cur.fetchone())
    return {
        "cvs_held": cvs_held,
        "cvs_old": cvs_old,
        "jobs_open": by_status["draft"] + by_status["confirmed"],
        "runs_running": running,
        "links_waiting": links_waiting,
        "answers_waiting": answers_waiting,
        "shortlisted": shortlisted,
        "cvs_by_day": by_day,
        "cvs_by_source": by_source,
        "jobs_by_status": by_status,
        "bands": bands,
    }


# ---------------------------------------------------------------- activity by run and stage (P1)
STAGES = ("received", "read", "identity_hidden", "screened", "done")


@router.get("/api/activity")
def activity(
    by: str = "run", job_id: str | None = None, limit: int = 50, offset: int = 0, facts: dict = Depends(current)
):
    if by not in ("run", "stage"):
        raise ApiError(422, "bad_request", "By is run or stage.", "by")
    limit, offset = page(limit, offset)
    job = uid(job_id) if job_id else None  # a null job means every job
    with user_tx(facts) as cur:
        cur.execute(
            "select count(*) as n from events e where e.run_id is null and (%s::uuid is null or e.job_id = %s)",
            (job, job),
        )
        no_run = cur.fetchone()["n"]
        if by == "stage":
            cur.execute(
                """select e.stage, count(*) as events, count(distinct e.run_id) as runs, max(e.at) as last_at
                            from events e where (%s::uuid is null or e.job_id = %s) group by e.stage""",
                (job, job),
            )
            rows = {r["stage"]: r for r in cur.fetchall()}
            items = [
                {"stage": s, "events": rows[s]["events"], "runs": rows[s]["runs"], "last_at": rows[s]["last_at"]}
                for s in STAGES
                if s in rows
            ]
            none = rows.get(None)
            return {"items": items, "no_stage": none["events"] if none else 0, "no_run": no_run, "total": len(items)}
        cur.execute(
            """select r.id, r.kind, r.status, r.stage, r.job_id, j.title as job_title, r.source_id,
                               s.name as source_name, r.created_at, count(e.id) as events, max(e.at) as last_at,
                               count(e.id) filter (where e.stage = 'received') as received,
                               count(e.id) filter (where e.stage = 'read') as read,
                               count(e.id) filter (where e.stage = 'identity_hidden') as identity_hidden,
                               count(e.id) filter (where e.stage = 'screened') as screened,
                               count(e.id) filter (where e.stage = 'done') as done
                        from runs r left join events e on e.run_id = r.id left join jobs j on j.id = r.job_id
                        left join sources s on s.id = r.source_id where (%s::uuid is null or r.job_id = %s)
                        group by r.id, j.title, s.name order by r.created_at desc limit %s offset %s""",
            (job, job, limit, offset),
        )
        items = [
            {
                "run": {
                    "id": r["id"],
                    "kind": r["kind"],
                    "status": r["status"],
                    "stage": r["stage"],
                    "job": {"id": r["job_id"], "title": r["job_title"]} if r["job_id"] else None,
                    "source": {"id": r["source_id"], "name": r["source_name"]} if r["source_id"] else None,
                    "started_at": r["created_at"],
                },
                "events": r["events"],
                "last_at": r["last_at"],
                "stages": {s: r[s] for s in STAGES},
            }
            for r in cur.fetchall()
        ]
        cur.execute("select count(*) as n from runs r where (%s::uuid is null or r.job_id = %s)", (job, job))
        return {"items": items, "no_run": no_run, "total": cur.fetchone()["n"]}


@router.get("/api/events/{event_id}")
def event_one(event_id: str, facts: dict = Depends(current)):
    """The whole stored event, beside the sentence the log shows (the owner could not open a line to read it all)."""
    try:
        eid = int(event_id)
    except ValueError:
        raise NOT_FOUND from None
    with user_tx(facts) as cur:
        cur.execute(
            """select e.id, e.at, e.name, e.stage, e.actor_kind, e.actor_role, e.actor_user, e.run_id, e.job_id,
                              e.link_id, e.item_no, e.subject_key, e.details, u.name as actor_name, j.title as job_title,
                              p.name as person_name, c.id as cv_id
                       from events e left join users u on u.id = e.actor_user left join jobs j on j.id = e.job_id
                       left join cvs c on c.event_key = e.subject_key left join persons p on p.id = c.person_id
                       where e.id = %s""",
            (eid,),
        )
        r = cur.fetchone()
        if not r:
            raise NOT_FOUND
    who = r["actor_name"] or r["actor_role"] or r["actor_kind"]
    parts = [f"{k} {v}" for k, v in (r["details"] or {}).items()]
    text = f"{who}: {r['name']}" + (f" ({', '.join(parts)})" if parts else "")
    raw = {
        "id": str(r["id"]),
        "at": r["at"],
        "name": r["name"],
        "stage": r["stage"],
        "actor_kind": r["actor_kind"],
        "actor_role": r["actor_role"],
        "actor_user_id": r["actor_user"],
        "run_id": r["run_id"],
        "job_id": r["job_id"],
        "link_id": r["link_id"],
        "item_no": r["item_no"],
        "subject_key": r["subject_key"],
        "details": r["details"],
    }
    return {
        "id": str(r["id"]),
        "at": r["at"],
        "name": r["name"],
        "stage": r["stage"],
        "actor_kind": r["actor_kind"],
        "actor_role": r["actor_role"],
        "actor_user_id": r["actor_user"],
        "actor_name": r["actor_name"],
        "run_id": r["run_id"],
        "job_id": r["job_id"],
        "job_title": r["job_title"],
        "link_id": r["link_id"],
        "item_no": r["item_no"],
        "details": r["details"],
        "subject": {"cv_id": r["cv_id"], "name": r["person_name"] or ""} if r["cv_id"] else None,
        "text": text,
        "raw": raw,
    }


# ---------------------------------------------------------------- operations (P2)
PART_URLS = {
    "api": "http://localhost:8000/metrics/",
    "jobs": os.environ.get("JOBS_METRICS_URL", "http://jobs:9101/metrics"),
    "ai": os.environ.get("AI_METRICS_URL", "http://ai:9102/metrics/"),
    "mocks": f"{config.MOCKS_URL}/metrics/",
}


def _scrape(part: str) -> dict:
    """One part's own counters, read live. A part that does not answer is `up: false`."""
    out: dict = {"part": part, "up": False, "memory_used_bytes": None, "memory_limit_bytes": None}
    try:
        r = httpx.get(PART_URLS[part], timeout=2, follow_redirects=True)
        r.raise_for_status()
    except (httpx.HTTPError, KeyError):
        return out
    out["up"] = True
    requests = errors = 0.0
    for fam in text_string_to_metric_families(r.text):
        for s in fam.samples:
            if s.name == "app_memory_bytes" and s.labels.get("part") == part:
                out["memory_used_bytes" if s.labels.get("stage") == "used" else "memory_limit_bytes"] = int(s.value)
            elif s.name == "app_requests_total":
                requests += s.value
                errors += s.value if s.labels.get("outcome") == "5xx" else 0
    if part == "api":
        out["requests"], out["errors"] = int(requests), int(errors)
    return out


@router.get("/api/ops")
def ops_page(facts: dict = Depends(current)):
    """The running services' own numbers (memory, requests, errors: the whole site's) and this client's runs, queue,
    AI use and failures, read from stored rows."""
    with ThreadPoolExecutor(max_workers=4) as pool:
        scraping = [pool.submit(_scrape, p) for p in PART_URLS]
        with user_tx(facts) as cur:
            cur.execute("select count(*) as n from runs where status = 'running'")
            running = cur.fetchone()["n"]
            cur.execute("select count(*) as n from run_uploads where state = 'spooled'")
            spooled = cur.fetchone()["n"]
            cur.execute("select * from ops_work_counts()")
            work: dict[str, dict] = {}
            failed_work = 0
            for w in cur.fetchall():
                work.setdefault(w["kind"], {"kind": w["kind"], "ready": 0, "running": 0, "failed": 0})
                if w["state"] in ("ready", "running", "failed"):
                    work[w["kind"]][w["state"]] = w["n"]
                failed_work += w["n"] if w["state"] == "failed" else 0
            cur.execute("""select r.id, r.kind, r.status, r.total, r.created_at, r.done_at,
                                  (select count(*) from run_items i where i.run_id = r.id and i.outcome = 'ok') as ok,
                                  (select count(*) from run_items i where i.run_id = r.id
                                     and i.outcome in ('skipped_duplicate', 'already_held')) as skipped,
                                  (select count(*) from run_items i where i.run_id = r.id
                                     and i.outcome in ('failed', 'refused')) as failed,
                                  (select count(*) from keep.ai_usage u where u.run_id = r.id and u.status = 'ok') as ai_calls,
                                  (select coalesce(sum(u.cost_usd), 0) from keep.ai_usage u where u.run_id = r.id) as cost
                           from runs r where r.status <> 'running' order by r.created_at desc limit 1""")
            lr = cur.fetchone()
            cur.execute("""select count(*) filter (where status = 'ok') as calls,
                                  count(*) filter (where status = 'reused') as reused,
                                  count(*) filter (where status = 'refused') as refused,
                                  count(*) filter (where status = 'failed') as failed,
                                  coalesce(sum(cost_usd), 0) as cost from keep.ai_usage
                           where client_id = ctx_client()""")
            ai = cur.fetchone()
            # Spend outside the product (the evaluation ledger and runs of the AI role): rows with no client.
            cur.execute("select coalesce(sum(cost_usd), 0) as cost from keep.ai_usage where client_id is null")
            outside = cur.fetchone()["cost"]
            cur.execute("select count(*) as n from run_items where outcome in ('failed', 'refused')")
            failed_items = cur.fetchone()["n"]
            cur.execute("select * from outbox_set_aside()")
            aside = [
                {
                    "listener": r["listener"],
                    "event": r["event_name"],
                    "code": r["code"],
                    "tries": r["tries"],
                    "at": r["at"],
                }
                for r in cur.fetchall()
            ]
        services = [f.result() for f in scraping]
    last_run = None
    if lr:
        secs = (lr["done_at"] - lr["created_at"]).total_seconds() if lr["done_at"] else None
        last_run = {
            "id": lr["id"],
            "kind": lr["kind"],
            "status": lr["status"],
            "total": lr["total"],
            "ok": lr["ok"],
            "skipped": lr["skipped"],
            "failed": lr["failed"],
            "seconds": round(secs, 1) if secs is not None else None,
            "ai_calls": lr["ai_calls"],
            "cost_usd": float(lr["cost"]),
        }
    api_part = next((s for s in services if s["part"] == "api"), {})
    return {
        "at": datetime.now(timezone.utc).isoformat(),
        "runs": {"running": running, "waiting_files": spooled},
        "work": sorted(work.values(), key=lambda w: w["kind"]),
        "last_run": last_run,
        "ai": {
            "calls": ai["calls"],
            "reused": ai["reused"],
            "refused": ai["refused"],
            "failed": ai["failed"],
            "cost_usd": float(ai["cost"]),  # this client's own spend only
            "outside_product_usd": float(outside),  # the site's spend outside any client (evaluation ledger)
            **current_ai(),  # mode (mock | real) and model
        },
        "outbox": {"set_aside": aside, "total": len(aside)},
        "errors": {
            "failed_items": failed_items,
            "failed_work": failed_work,
            "outbox_set_aside": len(aside),
            "http_5xx": api_part.get("errors") or 0,
        },
        "services": services,
        "scope": "services: the whole site; everything else: your client",
    }


# ---------------------------------------------------------------- numbers (P3)
@router.get("/api/numbers")
def numbers_panel(facts: dict = Depends(current)):
    with user_tx(facts) as cur:
        items = numbers.numbers(cur, facts)
    return {"items": items, "total": len(items)}


# ---------------------------------------------------------------- recently viewed
@router.get("/api/recent")
def recent(facts: dict = Depends(current)):
    with user_tx(facts) as cur:
        cur.execute(
            """select r.target_kind as kind, coalesce(r.cv_id, r.job_id) as id, r.at, p.name as person_name,
                              j.title as job_title, k.card as card
                       from recent_views r left join cvs c on c.id = r.cv_id left join persons p on p.id = c.person_id
                       left join cv_reads k on k.cv_id = c.id left join jobs j on j.id = r.job_id
                       where r.user_id = %s order by r.at desc limit 20""",
            (facts["user_id"],),
        )
        items = []
        for r in cur.fetchall():
            if r["kind"] == "cv":
                items.append(
                    {
                        "kind": "cv",
                        "id": r["id"],
                        "title": r["person_name"] or "Name not found",
                        "subtitle": (r["card"] or {}).get("title"),
                        "at": r["at"],
                    }
                )
            elif r["job_title"]:
                items.append({"kind": "job", "id": r["id"], "title": r["job_title"], "subtitle": None, "at": r["at"]})
    return {"items": items, "total": len(items)}


@router.post("/api/recent", status_code=204)
def recent_touch(payload: Obj, facts: dict = Depends(current)):
    with user_tx(facts) as cur:
        body = fields(payload)
        ops.touch_recent(cur, facts, str(body.get("kind") or ""), str(body.get("id") or ""))
    return Response(status_code=204)
