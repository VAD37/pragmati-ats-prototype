"""Settings that edit (api.md section 5, DONE@d995f05 default 63): one read of everything the client loaded, and the writes.
Every write is a named operation in app/core/ops/settings.py; this file reads and routes. Every user may call all of it."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Response
from pydantic import BaseModel

from app.api.bodies import Obj, fields
from app.api.session import current, user_tx
from app.core import words
from app.core.ops import settings as ops

router = APIRouter()


def _units(cur, facts: dict) -> list[dict]:
    kinds = words.unit_kinds(cur)
    cur.execute(
        """select u.id, u.name, u.code, u.kind, u.parent_id,
                      (select count(*) from jobs j where j.unit_id = u.id and not j.is_template) as job_count,
                      m.id as m_id, m.label as m_label, m.role as m_role, m.mock_address as m_address
               from units u left join lateral (select * from reviewers r where r.unit_id = u.id
                    order by r.created_at, r.id limit 1) m on true
               where u.id = any(%s::uuid[]) order by u.name""",
        (list(facts.get("unit_ids") or []),),
    )
    out = []
    for r in cur.fetchall():
        out.append(
            {
                "id": r["id"],
                "name": r["name"],
                "code": r["code"],
                "kind": r["kind"],
                "kind_label": words.label(kinds, r["kind"]),
                "parent_id": r["parent_id"],
                "job_count": r["job_count"],
                "manager": {
                    "reviewer_id": r["m_id"],
                    "label": r["m_label"],
                    "role": r["m_role"],
                    "mock_address": r["m_address"],
                }
                if r["m_id"]
                else None,
            }
        )
    return out


@router.get("/api/settings")
def read(facts: dict = Depends(current)):
    with user_tx(facts) as cur:
        vals = ops.values(cur)
        units = _units(cur, facts)
        cur.execute("select id, name from clients")
        c = cur.fetchone()
        cur.execute("select code from clients")
        code = cur.fetchone()["code"]
        cur.execute("select id from reviewers order by label, id")
        reviewers = [ops.reviewer_row(cur, r["id"]) for r in cur.fetchall()]
        routes = []
        for u in units:
            items = ops.route_items(cur, str(u["id"]))
            if items:
                routes.append({"unit_id": u["id"], "items": items})
        cur.execute("select id from sources order by name")
        sources = [ops.source_row(cur, r["id"]) for r in cur.fetchall()]
        cur.execute(
            "select t.id, t.name, (select count(*) from tag_links l where l.tag_id = t.id) as uses from tags t order by t.name"
        )
        tags = [dict(r) for r in cur.fetchall()]
        cur.execute("select j.id from jobs j where j.is_template order by j.title")
        templates = []
        for r in cur.fetchall():
            t = ops.template_row(cur, r["id"])
            templates.append({k: t[k] for k in ("id", "title", "level", "pay_band", "unit", "criteria_count")})
    return {
        "client": {"code": code, "name": c["name"]},
        "values": vals,
        "units": units,
        "reviewers": reviewers,
        "review_routes": routes,
        "sources": sources,
        "tags": tags,
        "templates": templates,
    }


class LevelHidesIn(BaseModel):
    """What each sharing level hides: level name -> kinds. The floor and the kind names are checked by the operation."""

    value: dict[str, list[str]]


@router.put("/api/settings/level_hides")
def put_level_hides(payload: LevelHidesIn, facts: dict = Depends(current)):
    with user_tx(facts) as cur:
        return ops.set_value(cur, facts, "level_hides", payload.value)


@router.put("/api/settings/{key}")
def put_value(key: str, payload: Obj, facts: dict = Depends(current)):
    with user_tx(facts) as cur:
        return ops.set_value(cur, facts, key, fields(payload).get("value"))


# ---- units
@router.post("/api/units", status_code=201)
def unit_add(payload: Obj, facts: dict = Depends(current)):
    with user_tx(facts) as cur:
        u = ops.make_unit(cur, facts, fields(payload))
    return u


@router.patch("/api/units/{unit_id}")
def unit_patch(unit_id: str, payload: Obj, facts: dict = Depends(current)):
    with user_tx(facts) as cur:
        return ops.edit_unit(cur, facts, unit_id, fields(payload))


@router.delete("/api/units/{unit_id}", status_code=204)
def unit_delete(unit_id: str, facts: dict = Depends(current)):
    with user_tx(facts) as cur:
        ops.drop_unit(cur, facts, unit_id)
    return Response(status_code=204)


@router.put("/api/units/{unit_id}/manager")
def unit_manager(unit_id: str, payload: Obj, facts: dict = Depends(current)):
    with user_tx(facts) as cur:
        return ops.set_manager(cur, facts, unit_id, fields(payload))


@router.put("/api/units/{unit_id}/review-route")
def route_put(unit_id: str, payload: Obj, facts: dict = Depends(current)):
    from app.api.jobs import review_route

    with user_tx(facts) as cur:
        ops.put_route(cur, facts, unit_id, fields(payload))
    return review_route(unit_id, facts)


# ---- reviewers
@router.get("/api/settings/reviewers")
def reviewers(facts: dict = Depends(current)):
    with user_tx(facts) as cur:
        cur.execute("select id from reviewers order by label, id")
        items = [ops.reviewer_row(cur, r["id"]) for r in cur.fetchall()]
    return {"items": items, "total": len(items)}


@router.post("/api/settings/reviewers", status_code=201)
def reviewer_add(payload: Obj, facts: dict = Depends(current)):
    with user_tx(facts) as cur:
        return ops.add_reviewer(cur, facts, fields(payload))


@router.patch("/api/settings/reviewers/{rid}")
def reviewer_patch(rid: str, payload: Obj, facts: dict = Depends(current)):
    with user_tx(facts) as cur:
        return ops.patch_reviewer(cur, facts, rid, fields(payload))


@router.delete("/api/settings/reviewers/{rid}", status_code=204)
def reviewer_delete(rid: str, facts: dict = Depends(current)):
    with user_tx(facts) as cur:
        ops.drop_reviewer(cur, facts, rid)
    return Response(status_code=204)


# ---- sources
@router.get("/api/sources")
def sources(facts: dict = Depends(current)):
    with user_tx(facts) as cur:
        cur.execute("select id from sources order by name")
        items = [ops.source_row(cur, r["id"]) for r in cur.fetchall()]
    return {"items": items, "total": len(items)}


@router.post("/api/sources", status_code=201)
def source_add(payload: Obj, facts: dict = Depends(current)):
    with user_tx(facts) as cur:
        return ops.add_source(cur, facts, fields(payload))


@router.patch("/api/sources/{sid}")
def source_patch(sid: str, payload: Obj, facts: dict = Depends(current)):
    with user_tx(facts) as cur:
        return ops.patch_source(cur, facts, sid, fields(payload))


@router.delete("/api/sources/{sid}", status_code=204)
def source_delete(sid: str, facts: dict = Depends(current)):
    with user_tx(facts) as cur:
        ops.drop_source(cur, facts, sid)
    return Response(status_code=204)


# ---- tags
@router.patch("/api/tags/{tid}")
def tag_patch(tid: str, payload: Obj, facts: dict = Depends(current)):
    with user_tx(facts) as cur:
        return ops.patch_tag(cur, facts, tid, fields(payload))


@router.delete("/api/tags/{tid}", status_code=204)
def tag_delete(tid: str, facts: dict = Depends(current)):
    with user_tx(facts) as cur:
        ops.drop_tag(cur, facts, tid)
    return Response(status_code=204)


# ---- job templates
@router.post("/api/job-templates", status_code=201)
def template_add(payload: Obj, facts: dict = Depends(current)):
    with user_tx(facts) as cur:
        return ops.add_template(cur, facts, fields(payload))


@router.put("/api/job-templates/{tid}")
def template_put(tid: str, payload: Obj, facts: dict = Depends(current)):
    with user_tx(facts) as cur:
        return ops.put_template(cur, facts, tid, fields(payload))


@router.delete("/api/job-templates/{tid}", status_code=204)
def template_delete(tid: str, facts: dict = Depends(current)):
    with user_tx(facts) as cur:
        ops.drop_template(cur, facts, tid)
    return Response(status_code=204)
