"""The CV library: the list with age and tags, the tag list, the fit of a CV to every open job, reuse of held CVs
for a job (api.md section 5; steps 10, defaults 75 and 76). Reads here; the run it starts is app/core/ops/library.py.

`GET /api/cvs` and `GET /api/tags` here replace the first versions in screening.py: this router is included first."""

from __future__ import annotations

import unicodedata

from fastapi import APIRouter, Depends

from app.api.bodies import Obj, fields
from app.api.common import blocked, page, uid
from app.api.errors import ApiError
from app.api.screening import _cards
from app.api.session import current, user_tx
from app.core.ops import library as ops

router = APIRouter()


def _fold(text: str) -> str:
    """Lower case, accents off: `Ưu tiên` and `uu tien` fold to the same text."""
    plain = unicodedata.normalize("NFD", str(text).replace("đ", "d").replace("Đ", "D"))
    return "".join(c for c in plain if not unicodedata.combining(c)).lower()


@router.get("/api/cvs")
def cvs(
    q: str | None = None,
    tag: str | None = None,
    role: str | None = None,
    job_id: str | None = None,
    older: str = "hide",
    max_age_months: int | None = None,
    limit: int = 50,
    offset: int = 0,
    facts: dict = Depends(current),
):
    limit, offset = page(limit, offset)
    if older not in ("hide", "show"):
        raise ApiError(422, "bad_request", "Older is hide or show.", "older")
    where, args = [], []
    if q:
        where.append("(p.name ilike %s or r.card::text ilike %s)"), args.extend([f"%{q}%"] * 2)
    for t in [x for x in (tag or "").split(",") if x]:  # every tag named must be on the CV
        (
            where.append(
                "exists (select 1 from tag_links l where l.target_kind = 'cv' and l.cv_id = c.id and l.tag_id = %s)"
            ),
            args.append(uid(t)),
        )
    if role:
        (
            where.append("exists (select 1 from cv_roles x where x.cv_id = c.id and x.title ilike %s)"),
            args.append(f"%{role}%"),
        )
    if job_id:
        where.append("exists (select 1 from applications a where a.cv_id = c.id and a.job_id = %s)")
        args.append(uid(job_id))
    w = (" where " + " and ".join(where)) if where else ""
    base = " from cvs c join persons p on p.id = c.person_id left join cv_reads r on r.cv_id = c.id" + w
    with user_tx(facts) as cur:
        age = max_age_months if max_age_months is not None else (ops.max_age_months(cur) if older == "hide" else None)
        if older == "show" and max_age_months is None:
            age = None
        age = age or None
        old_sql = (" and" if w else " where") + " c.created_at < now() - make_interval(months => %s)" if age else ""
        cut = " and c.created_at >= now() - make_interval(months => %s)" if age else ""
        cond = (w + cut) if w else (" where true" + cut if age else "")
        full = " from cvs c join persons p on p.id = c.person_id left join cv_reads r on r.cv_id = c.id" + cond
        cur.execute(
            "select c.id::text as id" + full + " order by c.created_at desc limit %s offset %s",
            (*args, *([age] if age else []), limit, offset),
        )
        ids = [r["id"] for r in cur.fetchall()]
        cards = _cards(cur, ids)
        cur.execute("select count(*) as n" + full, (*args, *([age] if age else [])))
        total = cur.fetchone()["n"]
        hidden = 0
        if age:
            cur.execute("select count(*) as n" + base + old_sql, (*args, age))
            hidden = cur.fetchone()["n"]
        cur.execute(
            """select cv_id::text as k, count(*) as n from notes where target_kind = 'cv'
                       and cv_id = any(%s::uuid[]) group by 1""",
            (ids,),
        )
        notes = {r["k"]: r["n"] for r in cur.fetchall()}
        cur.execute(
            "select id::text as k, extract(day from now() - created_at)::int as d from cvs where id = any(%s::uuid[])",
            (ids,),
        )
        days = {r["k"]: r["d"] for r in cur.fetchall()}
        if q and not total and not hidden:
            blocked(cur, "text", q)  # a name, an email or a phone the caller may not see: one access.blocked event
    items = [{**cards[i], "note_count": notes.get(i, 0), "age_days": days.get(i, 0)} for i in ids if i in cards]
    return {"items": items, "total": total, "hidden_old": hidden, "max_age_months": age}


@router.get("/api/tags")
def tags(q: str | None = None, limit: int = 200, facts: dict = Depends(current)):
    """The client's tag list, with how many things carry each tag (what the caller may see). `q` suggests by name,
    names that start with it first."""
    limit, _ = page(limit, 0)
    with user_tx(facts) as cur:
        cur.execute(
            """select t.id, t.name, (select count(*) from tag_links l where l.tag_id = t.id) as uses
                       from tags t order by t.name"""
        )
        items = [dict(r) for r in cur.fetchall()]
    if q and q.strip():
        want = _fold(q.strip())
        items = [i for i in items if want in _fold(i["name"])]
        items.sort(key=lambda i: not _fold(i["name"]).startswith(want))
    items = items[:limit]
    return {"items": items, "total": len(items)}


@router.get("/api/cvs/{cv_id}/fits")
def cv_fits(cv_id: str, facts: dict = Depends(current)):
    with user_tx(facts) as cur:
        items = ops.fits(cur, facts, cv_id)
    return {"items": items, "total": len(items)}


@router.get("/api/jobs/{job_id}/apply-held")
def held_price(job_id: str, older: str = "hide", facts: dict = Depends(current)):
    with user_tx(facts) as cur:
        return ops.held_price(cur, facts, job_id, older)


@router.post("/api/jobs/{job_id}/apply-held", status_code=202)
def apply_held(job_id: str, payload: Obj | None = None, facts: dict = Depends(current)):
    from app.api.runs import read_run

    with user_tx(facts) as cur:
        run_id = ops.apply_held(cur, facts, job_id, fields(payload))
        return read_run(cur, run_id)
