"""The CV library: age, fits and reuse of held CVs (DONE@d995f05 defaults 75 and 76; api.md section 5).

Nothing here calls the AI. A CV is read once; a new or changed job is scored against it from stored facts, and the AI
is asked only about a criterion no stored fact answers, only when the user accepted the price (default 41, 42).
"""

from __future__ import annotations

from app.ai import scoring
from app.ai import tags as tagmod
from app.core import queue
from app.core.errors import NOT_FOUND, Refused, blocked, uid
from app.core.runstate import event

AGE_DEFAULT = 24  # months, when the client has no `cv_max_age_months` row (agent default, DONE@d995f05 default 75)
HELD_MAX = 5000
JUDGE_USD = 0.00015  # one judge call, measured in the round 001 spike (DONE@d995f05 default 43): an estimate


def max_age_months(cur) -> int | None:
    """The client's setting `cv_max_age_months`: older CVs are hidden from lists. None: nothing is hidden."""
    cur.execute("select value from settings where key = 'cv_max_age_months'")
    row = cur.fetchone()
    if not row:
        return AGE_DEFAULT
    v = row["value"]
    return int(v) or None if isinstance(v, (int, float)) and not isinstance(v, bool) else None


def _job(cur, job_id: str) -> dict:
    cur.execute("select id, unit_id, status, title from jobs where id = %s and not is_template", (uid(job_id),))
    row = cur.fetchone()
    if not row:
        blocked(cur, "job", job_id)
        raise NOT_FOUND
    return row


def _load_many(cur, cv_ids: list[str], job_id: str) -> tuple[list[dict], float, dict, tagmod.TagList]:
    """scoring.load for many CVs with one query per table: criteria and tag list once, roles and facts for all."""
    cur.execute(
        "select id::text, must, kind, tag, any_of, level, text from criteria where job_id = %s order by position",
        (job_id,),
    )
    criteria = [dict(r) for r in cur.fetchall()]
    cur.execute("select nice_half from jobs where id = %s", (job_id,))
    job = cur.fetchone()
    nice = float(job["nice_half"]) if job else 0.5
    cur.execute("select coalesce(max(list_version), 1) as v from skill_tags")
    version = cur.fetchone()["v"]
    cur.execute("select tag_id, kind, names, implies from skill_tags where list_version = %s", (version,))
    tl = tagmod.from_rows([dict(r) for r in cur.fetchall()], version)
    cur.execute(
        'select cv_id::text as cv, id::text, start_ym as start, end_ym as "end", tags, lines, source'
        " from cv_roles where cv_id = any(%s::uuid[]) order by created_at, id",
        (cv_ids,),
    )
    roles: dict[str, list] = {}
    for r in cur.fetchall():
        roles.setdefault(r.pop("cv"), []).append(dict(r))
    cur.execute(
        "select cv_id::text as cv, id::text, kind, tag, status, judged, level, lines, source from facts"
        " where cv_id = any(%s::uuid[])",
        (cv_ids,),
    )
    facts: dict[str, list] = {}
    for r in cur.fetchall():
        facts.setdefault(r.pop("cv"), []).append(dict(r))
    cur.execute(
        "select cv_id::text as cv, tag_list_version as v from cv_reads where cv_id = any(%s::uuid[])", (cv_ids,)
    )
    read_version = {r["cv"]: r["v"] for r in cur.fetchall()}
    tags_by_version: dict = {}
    for v in set(read_version.values()):
        cur.execute("select tag_id from skill_tags where list_version = %s", (v,))
        tags_by_version[v] = {r["tag_id"] for r in cur.fetchall()}
    inputs = {
        cv: {
            "roles": roles.get(cv, []),
            "facts": facts.get(cv, []),
            "read_tags": tags_by_version.get(read_version.get(cv), set()),
        }
        for cv in cv_ids
    }
    return criteria, nice, inputs, tl


def _score_many(cur, cv_ids: list[str], job_id: str) -> dict[str, dict]:
    if not cv_ids:
        return {}
    criteria, nice, inputs, tl = _load_many(cur, cv_ids, job_id)
    return {cv: scoring.score(criteria, i["roles"], i["facts"], tl, i["read_tags"], nice) for cv, i in inputs.items()}


# ---------------------------------------------------------------- fits (a CV against every open job)
def fits(cur, facts: dict, cv_id: str) -> list[dict]:
    """The band of one CV for every confirmed job of the caller's units, from stored facts, no AI call.
    A criterion no stored fact answers is `not_checked`, never `not_found`."""
    cur.execute("select id from cvs where id = %s", (uid(cv_id),))
    cv = cur.fetchone()
    if not cv:
        blocked(cur, "cv", cv_id)
        raise NOT_FOUND
    cur.execute("""select j.id::text, j.title, j.unit_id, un.name as unit_name from jobs j join units un on un.id = j.unit_id
                   where not j.is_template and j.status = 'confirmed' order by j.created_at desc limit 50""")
    jobs = cur.fetchall()
    cur.execute("select job_id::text as j, id from applications where cv_id = %s", (cv["id"],))
    on = {r["j"]: r["id"] for r in cur.fetchall()}
    out = []
    for j in jobs:
        res = _score_many(cur, [str(cv["id"])], j["id"])[str(cv["id"])]
        out.append(
            {
                "job": {"id": j["id"], "title": j["title"], "unit": {"id": j["unit_id"], "name": j["unit_name"]}},
                "band": res["band"],
                "missing_musts": res["missing_musts"],
                "not_checked": res["not_checked"],
                "on_job": j["id"] in on,
                "application_id": on.get(j["id"]),
            }
        )
    rank = {b: i for i, b in enumerate(scoring.BANDS)}
    out.sort(key=lambda x: (rank.get(x["band"], 9), x["missing_musts"]))
    return out


# ---------------------------------------------------------------- reuse of held CVs for a job
def _candidates(cur, job_id: str, older: str, limit: int) -> tuple[list[str], int, int | None]:
    """The held, read CVs the caller may see that are not on this job. -> (ids, how many the age hid, the age)."""
    age = max_age_months(cur) if older == "hide" else None
    base = """from cvs c where exists (select 1 from cv_reads r where r.cv_id = c.id)
              and not exists (select 1 from applications a where a.cv_id = c.id and a.job_id = %s)"""
    cur.execute("select count(*) as n " + base, (job_id,))
    hidden = 0
    if age:
        cur.execute(
            "select count(*) as n " + base + " and c.created_at < now() - make_interval(months => %s)", (job_id, age)
        )
        hidden = cur.fetchone()["n"]
    where = " and c.created_at >= now() - make_interval(months => %s)" if age else ""
    cur.execute(
        "select c.id::text " + base + where + " order by c.created_at desc limit %s",
        (job_id, *([age] if age else []), limit),
    )
    return [r["id"] for r in cur.fetchall()], hidden, age


def held_price(cur, facts: dict, job_id: str, older: str = "hide", limit: int = HELD_MAX) -> dict:
    job = _job(cur, job_id)
    ids, hidden, age = _candidates(cur, str(job["id"]), older, limit)
    open_pairs, calls = 0, 0
    if job["status"] == "confirmed":
        for i in range(0, len(ids), 200):
            for res in _score_many(cur, ids[i : i + 200], str(job["id"])).values():
                if res["open"]:
                    calls += 1
                    open_pairs += len(res["open"])
    return {
        "cvs": len(ids),
        "hidden_old": hidden,
        "open_criteria": open_pairs,
        "ai_calls_estimated": calls,
        "cost_estimated_usd": round(calls * JUDGE_USD, 6),
        "max_age_months": age,
    }


def apply_held(cur, facts: dict, job_id: str, fields: dict) -> str:
    """One run of kind `reapply`: the job scored against every held CV from stored facts; a CV with an open criterion
    waits for the AI only when the user accepted the price. -> the run id."""
    job = _job(cur, job_id)
    if job["status"] != "confirmed":
        raise Refused(
            409, "criteria_not_confirmed", "Screening starts after the criteria are confirmed. Confirm them first."
        )
    older = fields.get("older") or "hide"
    if older not in ("hide", "show"):
        raise Refused(422, "bad_request", "Older is hide or show.", "older")
    try:
        limit = max(1, min(int(fields.get("limit") or HELD_MAX), HELD_MAX))
    except (TypeError, ValueError):
        raise Refused(422, "bad_request", "Limit is a number.", "limit") from None
    price = held_price(cur, facts, job_id, older, limit)
    if price["ai_calls_estimated"] and not fields.get("accept_price"):
        raise Refused(
            409,
            "price_not_accepted",
            f"{price['ai_calls_estimated']} CVs have criteria no stored fact answers. "
            f"Asking the AI costs about ${price['cost_estimated_usd']:.4f}. Accept the price to go on.",
            "accept_price",
        )
    ids, _, _ = _candidates(cur, str(job["id"]), older, limit)
    cur.execute(
        """insert into runs (client_id, kind, job_id, unit_id, stage, made_by, by_role, closed_at, total)
                   values (%s, 'reapply', %s, %s, 'identity_hidden', %s, %s, now(), 0) returning id""",
        (facts["client_id"], job["id"], job["unit_id"], facts["user_id"], facts["role"]),
    )
    run_id = str(cur.fetchone()["id"])
    event(cur, "run.started", {"kind": "reapply"}, job_id=str(job["id"]), run_id=run_id)
    n = 0
    if ids:
        cur.execute("select run_add_items(%s, %s::uuid[]) as n", (run_id, ids))
        n = cur.fetchone()["n"]
    if n:
        for cv in ids:
            queue.add(
                cur,
                "score",
                f"score:{job['id']}:{cv}-r{run_id[:8]}",
                {"cv_id": cv, "job_id": str(job["id"]), "run_id": run_id},
                run_id,
            )
    else:
        cur.execute("update runs set status = 'done', stage = 'done', done_at = now() where id = %s", (run_id,))
    event(
        cur,
        "held.applied",
        {"cvs": n, "open_criteria": price["open_criteria"], "ai_calls": price["ai_calls_estimated"]},
        job_id=str(job["id"]),
        run_id=run_id,
    )
    return run_id
