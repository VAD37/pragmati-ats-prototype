"""Jobs, criteria and the form lists (api.md slice A, step 1). Writes go through app/core/ops/jobs.py."""
from __future__ import annotations

import time
import uuid

from fastapi import APIRouter, Body, Depends, Request
from fastapi.responses import JSONResponse

from app.api.common import blocked, outside_tx, page, uid
from app.api.errors import NOT_FOUND, ApiError
from app.api.session import current, user_tx
from app.core import config, modules, words
from app.core.module_api import OutsideDown
from app.core.ops import jobs as ops

router = APIRouter()
JOB_FILE_MAX = 10 * 1024 * 1024
BANDS = ("strong", "good", "partial", "low")

JOB_SQL = """
select j.id, j.title, j.unit_id, un.name as unit_name, j.external_ref, j.level, j.place, j.pay_band, j.made_from,
       j.status, j.nice_half, j.created_at, j.confirmed_at, j.confirmed_role, cu.name as confirmed_name,
       coalesce(t.criteria_state, 'none') as criteria_state, coalesce(t.source_text, '') as description
from jobs j left join job_texts t on t.job_id = j.id left join units un on un.id = j.unit_id
left join users cu on cu.id = j.confirmed_by
"""


def job_shape(cur, j: dict, full: bool = True) -> dict:
    jid = j["id"]
    cur.execute("""select count(*) as cvs, count(*) filter (where shortlisted) as shortlisted,
                          count(*) filter (where coalesce(person_band, band) = 'strong') as strong,
                          count(*) filter (where coalesce(person_band, band) = 'good') as good,
                          count(*) filter (where coalesce(person_band, band) = 'partial') as partial,
                          count(*) filter (where coalesce(person_band, band) = 'low') as low,
                          count(*) filter (where coalesce(person_band, band) is null) as none
                   from applications where job_id = %s""", (jid,))
    c = cur.fetchone()
    cur.execute("""select s.id as source_id, s.name, count(*) as count from applications a join cvs v on v.id = a.cv_id
                   join sources s on s.id = v.source_id where a.job_id = %s group by s.id, s.name order by s.name""",
                (jid,))
    by_source = [dict(r) for r in cur.fetchall()]
    cur.execute("""select t.id, t.name from tag_links l join tags t on t.id = l.tag_id
                   where l.target_kind = 'job' and l.job_id = %s order by t.name""", (jid,))
    tags = [dict(r) for r in cur.fetchall()]
    cur.execute("select count(*) as n from notes where target_kind = 'job' and job_id = %s", (jid,))
    notes = cur.fetchone()["n"]
    criteria = []
    if full:
        cur.execute("""select id, position, must, kind, tag, any_of, level, text, drafted_by, edited from criteria
                       where job_id = %s order by position""", (jid,))
        criteria = [dict(r) for r in cur.fetchall()]
    return {
        "id": jid, "title": j["title"], "unit": {"id": j["unit_id"], "name": j["unit_name"]},
        "external_ref": j["external_ref"],
        # the full text the job was made from, cleaned as it was stored; only on one job, not on a list row
        **({"description": j.get("description") or ""} if full else {}),
        "level": j["level"] or "", "place": j["place"] or "",
        "pay_band": j["pay_band"], "made_from": j["made_from"], "status": j["status"],
        "criteria_state": j["criteria_state"], "nice_half": float(j["nice_half"]),
        "confirmed": ({"role": j["confirmed_role"], "name": j["confirmed_name"], "at": j["confirmed_at"]}
                      if j["confirmed_at"] else None),
        "criteria": criteria,
        "counts": {"cvs": c["cvs"], "shortlisted": c["shortlisted"],
                   "by_band": {b: c[b] for b in (*BANDS, "none")}, "by_source": by_source},
        "tags": tags, "note_count": notes,
        "created_at": j["created_at"],  # added by backend, round 002
    }


def read_job(cur, job_id: str) -> dict:
    cur.execute(JOB_SQL + " where j.id = %s and not j.is_template", (uid(job_id),))
    j = cur.fetchone()
    if not j:
        blocked(cur, "job", job_id)
        raise NOT_FOUND
    return job_shape(cur, j)


# ---------------------------------------------------------------- form lists
@router.get("/api/units")
def units(facts: dict = Depends(current)):
    with user_tx(facts) as cur:
        kinds = words.unit_kinds(cur)
        cur.execute("select id, name, kind, parent_id from units where id = any(%s::uuid[]) order by name",
                    (list(facts.get("unit_ids") or []),))
        items = [{**r, "kind_label": words.label(kinds, r["kind"]),
                  "kind_label_plural": words.label(kinds, r["kind"], True)} for r in cur.fetchall()]
    return {"items": items, "total": len(items)}


@router.get("/api/sources")
def sources(facts: dict = Depends(current)):
    with user_tx(facts) as cur:
        cur.execute("select id, name, kind from sources order by name")
        items = [dict(r) for r in cur.fetchall()]
    return {"items": items, "total": len(items)}


@router.get("/api/skill-tags")
def skill_tags(q: str | None = None, limit: int = 50, facts: dict = Depends(current)):
    limit, _ = page(limit, 0)
    with user_tx(facts) as cur:
        cur.execute("select coalesce(max(list_version), 1) as v from skill_tags")
        v = cur.fetchone()["v"]
        args: list = [v]
        where = "where list_version = %s"
        if q:
            where += " and (tag_id ilike %s or exists (select 1 from unnest(names) n where n ilike %s))"
            args += [f"%{q}%", f"%{q}%"]
        cur.execute(f"select tag_id as id, kind, names from skill_tags {where} order by tag_id limit %s",
                    (*args, limit))
        items = [{"id": r["id"], "kind": r["kind"], "name": (r["names"] or [r["id"]])[0], "names": r["names"]}
                 for r in cur.fetchall()]
    return {"items": items, "total": len(items)}


@router.get("/api/job-refs")
def job_refs(facts: dict = Depends(current)):
    """The ids a job can take in the client's own system, in the caller's units: the list the client's module
    serves from its outside system (setting `connectors`). A client with no module or no connector: empty.
    Each item: {id, title, unit_id} plus whatever else the module sends."""
    def read(cur, facts):
        cur.execute("select id, code from units where id = any(%s::uuid[])", (list(facts.get("unit_ids") or []),))
        by_code = {r["code"]: str(r["id"]) for r in cur.fetchall()}
        try:
            return by_code, modules.ask(cur, facts, "job_refs")
        except OutsideDown as e:
            raise ops.outside_down(cur, e)

    by_code, rows = outside_tx(facts, read)   # the outside system is called between transactions, never inside one
    items = []
    for r in rows:
        unit = by_code.get(r.get("unit_code"))
        if not unit or not r.get("id"):
            continue
        items.append({**{k: v for k, v in r.items() if k != "unit_code"}, "unit_id": unit})
    return {"items": items, "total": len(items)}


@router.get("/api/units/{unit_id}/review-route")
def review_route(unit_id: str, facts: dict = Depends(current)):
    """Who checks this unit's shortlists: named people in order (the same step means together), each with the
    level they see. Empty when the unit names nobody. A unit that is not the caller's: 404."""
    uid_ = uid(unit_id)
    if uid_ not in [str(u) for u in facts.get("unit_ids") or []]:
        raise NOT_FOUND
    with user_tx(facts) as cur:
        cur.execute("select value from settings where key = 'reviewer_roles'")
        row = cur.fetchone()
        roles = {r.get("role"): r.get("word") for r in (row["value"] if row and isinstance(row["value"], list) else [])
                 if isinstance(r, dict)}
        cur.execute("""select rr.step, rr.level, rv.id as reviewer_id, rv.label, rv.role, rv.unit_id, un.name as unit_name
                       from review_routes rr join reviewers rv on rv.id = rr.reviewer_id
                       left join units un on un.id = rv.unit_id
                       where rr.unit_id = %s order by rr.step, rv.label""", (uid_,))
        items = [{"step": r["step"], "level": r["level"],
                  "reviewer": {"id": r["reviewer_id"], "label": r["label"], "role": r["role"],
                               "role_label": roles.get(r["role"]) or str(r["role"]).replace("_", " "),
                               "unit": {"id": r["unit_id"], "name": r["unit_name"]} if r["unit_id"] else None}}
                 for r in cur.fetchall()]
    return {"items": items, "total": len(items)}


@router.get("/api/job-templates")
def templates(facts: dict = Depends(current)):
    """The client's saved jobs (rows per client, fixtures/seed/job_templates.json), with text and criteria."""
    with user_tx(facts) as cur:
        cur.execute("""select j.id, j.title, coalesce(j.level, '') as level, j.pay_band, coalesce(t.source_text, '') as text,
                              j.unit_id, u.name as unit_name
                       from jobs j left join job_texts t on t.job_id = j.id left join units u on u.id = j.unit_id
                       where j.is_template order by j.title""")
        rows = cur.fetchall()
        cur.execute("""select job_id, must, kind, tag, level, text from criteria
                       where job_id = any(%s::uuid[]) order by job_id, position""", ([r["id"] for r in rows],))
        crit: dict = {}
        for c in cur.fetchall():
            crit.setdefault(c["job_id"], []).append({k: c[k] for k in ("must", "kind", "tag", "level", "text")})
    items = [{"id": r["id"], "title": r["title"], "name": r["title"], "level": r["level"], "pay_band": r["pay_band"],
              "unit": {"id": r["unit_id"], "name": r["unit_name"]} if r["unit_id"] else None,
              "text": r["text"], "criteria": crit.get(r["id"], []), "criteria_count": len(crit.get(r["id"], []))}
             for r in rows]
    return {"items": items, "total": len(items)}


# ---------------------------------------------------------------- jobs
@router.get("/api/jobs")
def list_jobs(status: str | None = None, tag: str | None = None, q: str | None = None, pay_band: str | None = None,
              limit: int = 50, offset: int = 0, facts: dict = Depends(current)):
    limit, offset = page(limit, offset)
    where, args = ["not j.is_template"], []
    if status:
        if status not in ("draft", "confirmed", "closed"):
            raise ApiError(422, "bad_request", "Status is not one of draft, confirmed or closed.", "status")
        where.append("j.status = %s"), args.append(status)
    if pay_band:
        where.append("j.pay_band = %s"), args.append(pay_band)
    if tag:
        where.append("exists (select 1 from tag_links l where l.target_kind = 'job' and l.job_id = j.id"
                     " and l.tag_id = %s)"), args.append(uid(tag))
    if q:
        where.append("(j.title ilike %s or coalesce(j.external_ref, '') ilike %s)"), args.extend([f"%{q}%"] * 2)
    w = " where " + " and ".join(where)
    with user_tx(facts) as cur:
        cur.execute(JOB_SQL + w + " order by j.created_at desc limit %s offset %s", (*args, limit, offset))
        rows = cur.fetchall()
        items = [job_shape(cur, j, full=False) for j in rows]
        cur.execute("select count(*) as n from jobs j" + w, args)
        total = cur.fetchone()["n"]
        if q and not total:
            blocked(cur, "text", q)
    return {"items": items, "total": total}


@router.post("/api/jobs", status_code=201)
def make_job(body: dict, facts: dict = Depends(current)):
    def make(cur, facts):
        return read_job(cur, ops.make_job(cur, facts, body))

    return outside_tx(facts, make)


@router.get("/api/jobs/{job_id}")
def get_job(job_id: str, facts: dict = Depends(current)):
    with user_tx(facts) as cur:
        job = read_job(cur, job_id)
        cur.execute("""select to_jsonb(j) || jsonb_build_object('text', to_jsonb(t)) as row from jobs j
                       left join job_texts t on t.job_id = j.id where j.id = %s""", (uid(job_id),))
        return {**job, "stored": cur.fetchone()["row"]}  # default 87: everything stored about the job


@router.patch("/api/jobs/{job_id}")
def patch_job(job_id: str, body: dict, facts: dict = Depends(current)):
    with user_tx(facts) as cur:
        ops.patch_job(cur, facts, job_id, body)
        return read_job(cur, job_id)


@router.put("/api/jobs/{job_id}/criteria")
def put_criteria(job_id: str, body: dict, facts: dict = Depends(current)):
    with user_tx(facts) as cur:
        ops.put_criteria(cur, facts, job_id, body)
        return read_job(cur, job_id)


@router.post("/api/jobs/{job_id}/confirm")
def confirm(job_id: str, answer: dict | None = Body(None), facts: dict = Depends(current)):
    def do(cur, facts):
        ops.confirm_job(cur, facts, job_id, (answer or {}).get("confirmed") is True)
        return read_job(cur, job_id)

    return outside_tx(facts, do)


@router.put("/api/jobs/{job_id}/file", status_code=202)
async def job_file(job_id: str, request: Request, facts: dict = Depends(current)):
    jid = uid(job_id)
    if int(request.headers.get("content-length") or 0) > JOB_FILE_MAX:
        raise ApiError(413, "job_file_too_large", "This job file is over 10 MB. Save a smaller copy and try again.")
    config.SPOOL.mkdir(parents=True, exist_ok=True)
    file_id = uuid.uuid4().hex
    spool = config.SPOOL / f"job-{jid}.{file_id}"
    part = config.SPOOL / f"{spool.name}.part"
    size = 0
    try:
        with open(part, "wb") as f:
            async for chunk in request.stream():
                size += len(chunk)
                if size > JOB_FILE_MAX:
                    raise ApiError(413, "job_file_too_large",
                                   "This job file is over 10 MB. Save a smaller copy and try again.")
                f.write(chunk)
        if not size:
            raise ApiError(422, "bad_request", "The file is empty. Pick the job file again.", "file")
        from fastapi.concurrency import run_in_threadpool

        def attach():
            with user_tx(facts) as cur:
                ops.attach_file(cur, facts, jid, file_id)
                part.replace(spool)
        await run_in_threadpool(attach)
    finally:
        part.unlink(missing_ok=True)
    return JSONResponse({"job_id": jid, "accepted_at": time.time()}, status_code=202)


@router.post("/api/jobs/{job_id}/rescreen", status_code=202)
def rescreen(job_id: str, facts: dict = Depends(current)):
    from app.api.runs import read_run

    with user_tx(facts) as cur:
        run_id = ops.rescreen(cur, facts, job_id)
        return read_run(cur, run_id)
