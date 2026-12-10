"""The screened list, quick look, decisions, people, events, notes and tags, cost and the AI check, home
(api.md slice A steps 3 to 9 and 11). Reads only here; every write goes through app/core/ops/people.py."""
from __future__ import annotations

import re
from typing import LiteralString

from fastapi import APIRouter, Depends
from fastapi.responses import Response
from pydantic import BaseModel

from app.ai import dates
from app.api.common import blocked, event, page, uid
from app.api.errors import NOT_FOUND, ApiError
from app.api.session import current, user_tx
from app.core import mask as M
from app.core import limits, pageview
from app.core.ops import aicheck as aicheck_ops
from app.core.ops import budget as budget_ops
from app.core.ops import library as library_ops
from app.core.ops import people as ops

router = APIRouter()
BANDS = ("strong", "good", "partial", "low")
RANK = "array_position(array['strong','good','partial','low']::text[], coalesce(a.person_band, a.band))"
BEST_FIRST_SQL = f"{RANK} nulls last, a.missing_musts nulls last, a.order_key desc nulls last, p.name, a.id"
SCREENED_APPLICATIONS_SQL = """with scored as (
    select a.*, case
        when right(rule_version, length('+needs_person')) = '+needs_person' then 'needs_person'
        when right(rule_version, length('+rules_only')) = '+rules_only' then
          case when exists (select 1 from cv_masked_lines l where l.cv_id = a.cv_id and l.held_back)
                 or exists (select 1 from cv_reads r where r.cv_id = a.cv_id and cardinality(r.instruction_lines) > 0)
               then 'needs_person' else 'rules_only' end
        when scored_at is not null or rule_version is not null or band is not null then 'ai'
        end as screened_by
    from applications a
) """
ACTIONS = ["move_up", "move_down", "pass", "hold", "reject", "note", "tag", "open_original"]
LINE_ID = re.compile(r"^p(\d+)\.(\d+)$")


# ---------------------------------------------------------------- shared shapes
def _quotes(cur, cv_id, line_ids: list[str]) -> dict[str, dict]:
    """Quotes copied by code from the stored CV lines, by line id (p<page>.<line>)."""
    keys = [(int(m[1]), int(m[2]), lid) for lid in set(line_ids or []) if (m := LINE_ID.match(lid or ""))]
    if not keys:
        return {}
    cur.execute("select page, line, text from cv_text where cv_id = %s and (page, line) in (select * from unnest("
                "%s::int[], %s::int[]))", (cv_id, [k[0] for k in keys], [k[1] for k in keys]))
    found = {(r["page"], r["line"]): r["text"] for r in cur.fetchall()}
    return {lid: {"line_id": lid, "page": p, "text": found[(p, n)]} for p, n, lid in keys if (p, n) in found}


def _is_years(v: dict) -> bool:
    return v.get("kind") == "years" and v.get("rule_version") == "score.v3"


def _tags(cur, kind: str, col: str, ids: list) -> dict[str, list]:
    if not ids:
        return {}
    cur.execute(f"""select l.{col}::text as k, t.id, t.name from tag_links l join tags t on t.id = l.tag_id
                    where l.target_kind = %s and l.{col} = any(%s::uuid[]) order by t.name""", (kind, ids))
    out: dict[str, list] = {}
    for r in cur.fetchall():
        out.setdefault(r["k"], []).append({"id": r["id"], "name": r["name"]})
    return out


_COUNTRY = {"vietnam", "viet nam", "việt nam", "vn"}


def employer_of(line: str, start: int, length: int) -> str | None:
    """The employer's name on a role's first line, from where the mask step found it to the end of the name:
    "Teller - Ngân hàng TMCP Đông Dương, 03/2019 - 05/2021" -> "Ngân hàng TMCP Đông Dương"."""
    rest = (line or "")[start:]
    cut = re.search(r"[,(|;\d]|\s[-–—]\s|\s{2,}", rest[length:])
    name = (rest[: length + cut.start()] if cut else rest).strip(" .-–—")
    return name[:80] or None


def place_of(address: str) -> str | None:
    """The town of an address line, never the street: "Địa chỉ: 274 Láng Hạ, Hà Nội" -> "Hà Nội"."""
    text = (address or "").split(":", 1)[-1]
    parts = [re.sub(r"\s+", " ", re.sub(r"\d+", "", x)).strip(" .") for x in text.split(",")]
    parts = [x for x in parts if x and x.lower() not in _COUNTRY]
    if len(parts) < 2 and re.search(r"\d", text):   # one part with a number in it: a street, not a town
        return None
    return parts[-1][:40] if parts and len(parts[-1]) >= 2 else None


def _told_apart(cur, cv_ids: list) -> dict[str, dict]:
    """What tells two CVs of the same name apart on a row (DONE default 74): the last employer and the town, both
    read from the CV's own text where the mask step marked them. Two queries for the whole page of rows."""
    cur.execute("""select s.cv_id::text as cv_id, s.kind, s.page, s.line, s.start, s.len, t.text
                   from mask_spans s join cv_text t on t.cv_id = s.cv_id and t.page = s.page and t.line = s.line
                   where s.cv_id = any(%s::uuid[]) and s.kind in ('employer', 'address')
                   order by s.cv_id, s.page, s.line, s.start""", (cv_ids,))
    employers: dict[tuple, str | None] = {}
    out: dict[str, dict] = {}
    for s in cur.fetchall():
        if s["kind"] == "address":
            out.setdefault(s["cv_id"], {}).setdefault("place", place_of(s["text"][s["start"]:s["start"] + s["len"]]))
        else:
            employers.setdefault((s["cv_id"], f"p{s['page']}.{s['line']:02d}"), employer_of(s["text"], s["start"], s["len"]))
    cur.execute("""select cv_id::text as cv_id, lines[1] as head from cv_roles where cv_id = any(%s::uuid[])
                   order by cv_id, (end_ym = 'present') desc nulls last, end_ym desc nulls last,
                            start_ym desc nulls last""", (cv_ids,))
    for r in cur.fetchall():   # newest role first: the first one whose first line names an employer
        name = employers.get((r["cv_id"], r["head"]))
        if name:
            out.setdefault(r["cv_id"], {}).setdefault("employer", name)
    return out


def _cards(cur, cv_ids: list) -> dict[str, dict]:
    if not cv_ids:
        return {}
    cur.execute("""select c.id::text as cv_id, c.person_id, p.name, r.card, c.created_at,
                          exists (select 1 from cv_masked_lines l where l.cv_id = c.id and l.held_back) as held
                   from cvs c join persons p on p.id = c.person_id
                   left join cv_reads r on r.cv_id = c.id where c.id = any(%s::uuid[])""", (cv_ids,))
    rows = cur.fetchall()
    tags = _tags(cur, "cv", "cv_id", cv_ids)
    apart = _told_apart(cur, cv_ids)
    out = {}
    for r in rows:
        card = r["card"] or {}
        flag = bool(r["held"] or card.get("flagged"))
        out[r["cv_id"]] = {"cv_id": r["cv_id"], "person_id": r["person_id"], "name": r["name"] or "Name not found",
                           "title": card.get("title"), "years": card.get("years"),
                           "short_line": None if flag else card.get("short_line"),
                           "tags": tags.get(r["cv_id"], []), "instruction_flag": flag,
                           # added by the server fix pass, 4 Dec (DONE default 74): null when the CV does not say
                           "employer": apart.get(r["cv_id"], {}).get("employer"),
                           "place": apart.get(r["cv_id"], {}).get("place"),
                           "arrived_at": r["created_at"]}
    return out


def _likely(reason: str | None, names: dict[str, str]) -> dict | None:
    """A `likely` verdict's reason (score.v2: likely:<family tag>:<years>) as {tag, name, years}: what it rests on."""
    parts = (reason or "").split(":")
    if len(parts) != 3 or parts[0] != "likely":
        return None
    try:
        years = round(float(parts[2]), 1)
    except ValueError:
        return None
    return {"tag": parts[1], "name": names.get(parts[1], parts[1]), "years": years}


def _likely_names(cur, vs: list[dict]) -> dict[str, str]:
    tags = sorted({(v.get("reason") or "").split(":")[1] for v in vs
                   if v["result"] == "likely" and (v.get("reason") or "").count(":") == 2})
    if not tags:
        return {}
    cur.execute("select distinct on (tag_id) tag_id, names[1] as name from skill_tags where tag_id = any(%s) "
                "order by tag_id, list_version desc", (tags,))
    return {r["tag_id"]: r["name"] for r in cur.fetchall() if r["name"]}


def _rows(cur, facts: dict, apps: list[dict], all_quotes: bool = False) -> list[dict]:
    if not apps:
        return []
    ids = [str(a["id"]) for a in apps]
    cards = _cards(cur, [str(a["cv_id"]) for a in apps])
    cur.execute("""select v.application_id::text as a, v.criterion_id, v.result, v.lines, v.reason, v.rule_version,
                          c.position, c.kind, c.level
                   from verdicts v join criteria c on c.id = v.criterion_id
                   where v.application_id = any(%s::uuid[]) order by c.position""", (ids,))
    verdicts: dict[str, list] = {}
    for v in cur.fetchall():
        verdicts.setdefault(v["a"], []).append(v)
    likely_names = _likely_names(cur, [v for vs in verdicts.values() for v in vs])
    cur.execute("""select a.id::text as a, array_agg(distinct s.name) as names from applications a
                   join person_sources ps on ps.person_id = a.person_id join sources s on s.id = ps.source_id
                   where a.id = any(%s::uuid[]) group by a.id""", (ids,))
    sources = {r["a"]: [n for n in r["names"] if n] for r in cur.fetchall()}
    cur.execute("""select application_id::text as a, count(*) as n from notes
                   where target_kind = 'application' and application_id = any(%s::uuid[]) group by 1""", (ids,))
    notes = {r["a"]: r["n"] for r in cur.fetchall()}
    out = []
    for a in apps:
        aid, vs = str(a["id"]), verdicts.get(str(a["id"]), [])
        card = cards.get(str(a["cv_id"]))
        if a["screened_by"] == "needs_person":
            vs = []
        quotes = {}
        if vs:
            wanted = [ln for v in vs for ln in (v["lines"] or [])[: None if all_quotes or _is_years(v) else 1]]
            quotes = _quotes(cur, a["cv_id"], wanted)
        results = []
        for v in vs:
            q = [quotes[ln] for ln in (v["lines"] or []) if ln in quotes]
            if _is_years(v):   # the quote is the dated line, never a place name next to it
                q.sort(key=lambda x: not dates.find_range(x["text"]))
            row = {"criterion_id": v["criterion_id"], "result": v["result"], "quote": q[0] if q else None,
                   "rule_version": v.get("rule_version")}
            if v["result"] == "likely":
                row["likely"] = _likely(v.get("reason"), likely_names)
            if _is_years(v):   # plain words and the two numbers
                row["reason"] = v["reason"]
                m = re.match(r"^(\d+(?:\.\d+)?) of ", v["reason"] or "")
                try:
                    need = float(v["level"])
                except (TypeError, ValueError):
                    need = 0.0
                row["years"] = {"need": need, "cv": float(m[1]) if m else None}
            if all_quotes:
                row["quotes"] = q
            results.append(row)
        out.append({
            "id": a["id"], "card": card, "band": a["band"], "person_band": a["person_band"],
            "screened_by": a["screened_by"],
            "ai_status": a.get("ai_status") or ("completed" if a["screened_by"] == "ai" else
                                                 "unknown" if a["screened_by"] else "not_screened"),
            "ai_band": a["band"] if a["screened_by"] == "ai" else None,
            "ats_advisory": a.get("ats_advisory") if a["screened_by"] == "rules_only" and card
                            and not card["instruction_flag"] else None,
            "decision": a["decision"], "status": a["status"], "shortlisted": a["shortlisted"],
            "missing_musts": a["missing_musts"] or 0, "not_checked": a["not_checked"] or 0, "results": results,
            "sources": sources.get(aid, []), "note_count": notes.get(aid, 0), "reused": bool(a.get("reused")),
            "actions": ACTIONS,  # one kind of staff user (DONE default 68): the same actions for everyone
        })
    return out


def screened_query(select: LiteralString) -> str:
    """Read the scored relation with the same provenance for lists, totals and downloads."""
    return SCREENED_APPLICATIONS_SQL + select


APP_SQL = screened_query("select a.*, p.name as person_name from scored a join persons p on p.id = a.person_id")
COUNT_SQL = screened_query("select count(*) as n from scored a join persons p on p.id = a.person_id")
COUNT_WITH_CV = COUNT_SQL + " join cvs c on c.id = a.cv_id"


# ---------------------------------------------------------------- the screened list (steps 5, 7)
@router.get("/api/jobs/{job_id}/applications")
def applications(job_id: str, band: str | None = None, decision: str | None = None, shortlisted: bool | None = None,
                 tag: str | None = None, source_id: str | None = None, q: str | None = None, sort: str | None = None,
                 limit: int = 50, offset: int = 0, track: str | None = None, older: str = "show",
                 screened_by: str | None = None, facts: dict = Depends(current)):
    limit, offset = page(limit, offset)
    if older not in ("hide", "show"):
        raise ApiError(422, "bad_request", "Older is hide or show.", "older")
    jid = uid(job_id)
    where: list[str] = ["a.job_id = %s"]
    args: list = [jid]
    keys = []
    if band:
        if band == "none":
            where.append("coalesce(a.person_band, a.band) is null")
        else:
            where.append("coalesce(a.person_band, a.band) = any(%s)"), args.append(band.split(","))
        keys.append("band")
    if screened_by is not None:
        if screened_by not in ("ai", "rules_only", "needs_person"):
            raise ApiError(422, "bad_request", "Choose AI, keyword check or check by hand.", "screened_by")
        where.append("a.screened_by = %s")
        args.append(screened_by)
        keys.append("screened_by")
    if decision:
        where.append("a.decision = %s"), args.append(decision), keys.append("decision")
    if shortlisted is not None:
        where.append("a.shortlisted = %s"), args.append(shortlisted), keys.append("shortlisted")
    if tag:
        where.append("exists (select 1 from tag_links l where l.tag_id = %s and ((l.target_kind = 'cv' and l.cv_id ="
                     " a.cv_id) or (l.target_kind = 'application' and l.application_id = a.id)))")
        args.append(uid(tag)), keys.append("tag")
    if source_id:
        where.append("exists (select 1 from person_sources ps where ps.person_id = a.person_id and ps.source_id = %s)")
        args.append(uid(source_id)), keys.append("source")
    if q:
        where.append("(p.name ilike %s or exists (select 1 from cv_reads r where r.cv_id = a.cv_id"
                     " and r.card::text ilike %s))")
        args += [f"%{q}%", f"%{q}%"]
        keys.append("q")
    if sort in ("missing_first", "problems"):
        order = f"a.missing_musts desc nulls last, {RANK} nulls last, p.name"
        sort = "missing_first"
    elif sort in (None, "", "best_first"):
        order = BEST_FIRST_SQL
        sort = "best_first"
    else:
        raise ApiError(422, "bad_request", "Sort is not one of best_first or missing_first.", "sort")
    w = " where " + " and ".join(where)
    with user_tx(facts) as cur:
        cur.execute("select id from jobs where id = %s", (jid,))
        if not cur.fetchone():
            blocked(cur, "job", jid)
            raise NOT_FOUND
        # default 75: with older=hide, CVs older than the client's age setting are left out and counted in hidden_old
        age = library_ops.max_age_months(cur) if older == "hide" else None
        hidden_old = 0
        if age:
            old_w = w + " and c.created_at < now() - make_interval(months => %s)"
            cur.execute(COUNT_WITH_CV + old_w, (*args, age))
            hidden_old = cur.fetchone()["n"]
            where.append("exists (select 1 from cvs c where c.id = a.cv_id and"
                         " c.created_at >= now() - make_interval(months => %s))")
            args.append(age)
            w = " where " + " and ".join(where)
        cur.execute(APP_SQL + w + f" order by {order} limit %s offset %s", (*args, limit, offset))
        apps = cur.fetchall()
        cur.execute(COUNT_SQL + w, args)
        total = cur.fetchone()["n"]
        if q and not total:
            blocked(cur, "text", q)
        cur.execute(screened_query("""select count(*) filter (where coalesce(person_band, band) = 'strong') as strong,
                              count(*) filter (where coalesce(person_band, band) = 'good') as good,
                              count(*) filter (where coalesce(person_band, band) = 'partial') as partial,
                              count(*) filter (where coalesce(person_band, band) = 'low') as low,
                              count(*) filter (where screened_by = 'ai') as ai,
                              count(*) filter (where screened_by = 'rules_only') as rules_only,
                              count(*) filter (where screened_by = 'needs_person') as needs_person
                       from scored where job_id = %s"""), (jid,))
        counts = cur.fetchone()
        bands = {band: counts[band] for band in BANDS}
        by_screened = {mode: counts[mode] for mode in ("ai", "rules_only", "needs_person")}
        # Calls for this job since its last finished run: 0 after a filter change or a repeat run.
        cur.execute("""select count(*) filter (where u.status = 'ok') as calls, coalesce(sum(u.cost_usd), 0) as usd
                       from keep.ai_usage u join runs r on r.id = u.run_id
                       where r.job_id = %s and u.at > coalesce((select max(done_at) from runs
                             where job_id = %s and status = 'done'), '-infinity')""", (jid, jid))
        ai = cur.fetchone()
        items = _rows(cur, facts, apps)
        if track == "filter":
            event(cur, "list.filtered", {"keys": "+".join(keys) or "none", "shown": total,
                                         "ai_calls_added": ai["calls"]}, job_id=str(jid))
    return {"items": items, "total": total, "bands": bands, "by_screened": by_screened,
            "hidden_old": hidden_old, "max_age_months": age,
            "ai": {"calls_added": ai["calls"], "cost_added_usd": float(ai["usd"])}, "order": sort}


@router.get("/api/applications/{app_id}")
def application(app_id: str, facts: dict = Depends(current)):
    with user_tx(facts) as cur:
        cur.execute(APP_SQL + " where a.id = %s", (uid(app_id),))
        a = cur.fetchone()
        if not a:
            raise NOT_FOUND
        return _rows(cur, facts, [a], all_quotes=True)[0]


@router.post("/api/applications/{app_id}/decisions", status_code=201)
def decide(app_id: str, body: dict, facts: dict = Depends(current)):
    """Step 9. The orchestrator's actions map onto two fields: move_up / move_down change the band by one,
    pass / hold / reject set the decision. The UI may send {action, reason} or {field, value, reason}."""
    action = body.get("action")
    with user_tx(facts) as cur:
        if action:
            if action in ("pass", "hold", "reject"):
                body = {"field": "decision", "value": action, "reason": body.get("reason")}
            elif action in ("move_up", "move_down"):
                cur.execute("select coalesce(person_band, band) as b from applications where id = %s", (uid(app_id),))
                row = cur.fetchone()
                if not row:
                    raise NOT_FOUND
                i = BANDS.index(row["b"]) if row["b"] in BANDS else len(BANDS)
                i = max(i - 1, 0) if action == "move_up" else min(i + 1, len(BANDS) - 1)
                body = {"field": "band", "value": BANDS[i], "reason": body.get("reason")}
            else:
                raise ApiError(422, "bad_request", "Action is not one of move_up, move_down, pass, hold or reject.")
        ops.decide(cur, facts, app_id, body)
        cur.execute(APP_SQL + " where a.id = %s", (uid(app_id),))
        return _rows(cur, facts, [cur.fetchone()], all_quotes=True)[0]


# ---------------------------------------------------------------- CVs and people (steps 3, 5)
@router.get("/api/cvs")
def cvs(q: str | None = None, tag: str | None = None, job_id: str | None = None, limit: int = 50, offset: int = 0,
        facts: dict = Depends(current)):
    limit, offset = page(limit, offset)
    where, args = [], []
    if q:
        where.append("(p.name ilike %s or r.card::text ilike %s)"), args.extend([f"%{q}%"] * 2)
    if tag:
        where.append("exists (select 1 from tag_links l where l.target_kind = 'cv' and l.cv_id = c.id"
                     " and l.tag_id = %s)"), args.append(uid(tag))
    if job_id:
        where.append("exists (select 1 from applications a where a.cv_id = c.id and a.job_id = %s)")
        args.append(uid(job_id))
    w = (" where " + " and ".join(where)) if where else ""
    base = " from cvs c join persons p on p.id = c.person_id left join cv_reads r on r.cv_id = c.id" + w
    with user_tx(facts) as cur:
        cur.execute("select c.id::text as id" + base + " order by c.created_at desc limit %s offset %s",
                    (*args, limit, offset))
        ids = [r["id"] for r in cur.fetchall()]
        cards = _cards(cur, ids)
        cur.execute("select count(*) as n" + base, args)
        total = cur.fetchone()["n"]
        if q and not total:
            blocked(cur, "text", q)  # a name, an email or a phone the caller may not see: one access.blocked event
    return {"items": [cards[i] for i in ids if i in cards], "total": total}


def _cv(cur, cv_id: str) -> dict:
    cur.execute("select * from cvs where id = %s", (uid(cv_id),))
    cv = cur.fetchone()
    if not cv:
        blocked(cur, "cv", cv_id)
        raise NOT_FOUND
    return cv


@router.get("/api/cvs/{cv_id}")
def quick_look(cv_id: str, facts: dict = Depends(current)):
    with user_tx(facts) as cur:
        cv = _cv(cur, cv_id)
        card = _cards(cur, [str(cv["id"])]).get(str(cv["id"]))
        cur.execute("""select p.id, p.name, p.email, p.phone, (select count(*) from cvs where person_id = p.id) as cv_count
                       from persons p where p.id = %s""", (cv["person_id"],))
        p = cur.fetchone()
        # Contact only once the CV is on a shortlist (data kept to the need); applications are read under the user's own rights.
        cur.execute("select exists (select 1 from applications where cv_id = %s and shortlisted) as s", (cv["id"],))
        on_list = bool(cur.fetchone()["s"])
        cur.execute("""select s.name, ps.consent_at, ps.consent_basis from person_sources ps left join sources s on s.id = ps.source_id
                       where ps.person_id = %s order by ps.created_at""", (cv["person_id"],))
        srcs = [{"name": r["name"], "consent_at": r["consent_at"], "consent_basis": r["consent_basis"] or "not_stated"} for r in cur.fetchall()]
        cur.execute("select page, status from cv_pages where cv_id = %s order by page", (cv["id"],))
        pages = [dict(r) for r in cur.fetchall()]
        cur.execute("""select title, employer_kind, start_ym, end_ym, tags from cv_roles where cv_id = %s
                       order by end_ym desc nulls first, start_ym desc""", (cv["id"],))
        roles = [{"title": r["title"] or "", "employer_kind": r["employer_kind"] or "", "start": r["start_ym"] or "",
                  "end": r["end_ym"] or "", "tags": r["tags"]} for r in cur.fetchall()]
        cur.execute("""select f.kind, f.tag, f.level, f.status, f.lines,
                              (select s.names[1] from skill_tags s where s.tag_id = f.tag
                               order by s.list_version desc limit 1) as tag_name
                       from facts f where f.cv_id = %s and f.source = 'read' order by f.kind, f.tag""", (cv["id"],))
        frows = cur.fetchall()
        quotes = _quotes(cur, cv["id"], [ln for f in frows for ln in f["lines"] or []])
        fs = [{"kind": f["kind"], "tag": f["tag"], "tag_name": f["tag_name"] or f["tag"], "level": f["level"] or "",
               "status": f["status"], "quotes": [quotes[ln] for ln in f["lines"] or [] if ln in quotes]}
              for f in frows]
        cur.execute("""select a.id as application_id, j.id as job_id, j.title, coalesce(a.person_band, a.band) as band,
                              a.status from applications a join jobs j on j.id = a.job_id where a.cv_id = %s
                       order by a.created_at""", (cv["id"],))
        on_jobs = [{"application_id": r["application_id"], "job": {"id": r["job_id"], "title": r["title"]},
                    "band": r["band"], "status": r["status"]} for r in cur.fetchall()]
        cur.execute("select exists (select 1 from cv_files where cv_id = %s) as f", (cv["id"],))
        page_view = bool(cur.fetchone()["f"]) and cv["file_kind"] == "pdf"
    # page_view, round 004: the file can be shown as pages (GET /api/cvs/{id}/pages/{n})
    return {"page_view": page_view, "card": card, "person": {"id": p["id"], "name": p["name"] or "Name not found", "email": p["email"] if on_list else None,
                                                   "phone": p["phone"] if on_list else None, "cv_count": p["cv_count"], "sources": srcs},
            "pages_total": cv["pages_total"] or len(pages), "pages": pages, "roles": roles, "facts": fs,
            "on_jobs": on_jobs, "file": {"name": cv["file_name"] or "", "kind": cv["file_kind"],
                                         "bytes_size": cv["bytes_size"] or 0},
            "state": cv["state"], "fail_code": cv["fail_code"]}  # state, fail_code: added by backend, round 002


@router.get("/api/cvs/{cv_id}/text")
def cv_text(cv_id: str, view: str = "read", facts: dict = Depends(current)):
    """view=read: the text as read. view=masked: the text with identity hidden; ai_visible identifies the allowed
    evidence, and held_back identifies an instruction. `masked` is null until the mask ran."""
    if view not in ("read", "masked"):
        raise ApiError(422, "bad_request", "View is read or masked.", "view")
    with user_tx(facts) as cur:
        cv = _cv(cur, cv_id)
        cur.execute("select page, status from cv_pages where cv_id = %s order by page", (cv["id"],))
        pages = {r["page"]: {"page": r["page"], "status": r["status"], "lines": []} for r in cur.fetchall()}
        if view == "masked":
            cur.execute("select masking_version, scan_ok, counts from cv_masked where cv_id = %s", (cv["id"],))
            masked = cur.fetchone()
            cur.execute("select page, line, text, held_back, ai_visible from cv_masked_lines where cv_id = %s order by page, line",
                        (cv["id"],))
        else:
            masked = None
            cur.execute("select page, line, text, false as held_back from cv_text where cv_id = %s order by page, line",
                        (cv["id"],))
        for r in cur.fetchall():
            line = {"id": f"p{r['page']}.{r['line']:02d}", "text": r["text"]}
            if view == "masked":
                line["ai_visible"] = r["ai_visible"]
            if r["held_back"]:
                line["held_back"] = True
            pages.setdefault(r["page"], {"page": r["page"], "status": "text", "lines": []})["lines"].append(line)
    out: dict = {"view": view, "pages": [pages[k] for k in sorted(pages)]}
    if view == "masked":
        out["masked"] = {"version": masked["masking_version"], "scan_ok": masked["scan_ok"],
                         "counts": masked["counts"]} if masked else None
    return out


def _preview_capacity():
    with limits.parser_slot(0) as ready:
        if not ready:
            raise ApiError(503, "busy", "Too many pages are being prepared. Try again in a moment.",
                           headers={"Retry-After": "5"})
        yield


def _stored_file(cur, cv_id):
    cur.execute("select case when octet_length(bytes) <= %s then bytes end as bytes from cv_files where cv_id = %s",
                (pageview.PARSER_BYTES_MAX, cv_id))
    row = cur.fetchone()
    if not row:
        raise NOT_FOUND
    if row["bytes"] is None:
        raise ApiError(422, "file_unavailable", "This file is too large to open. Ask for a smaller copy.")
    return bytes(row["bytes"])


@router.get("/api/cvs/{cv_id}/file")
def cv_file(cv_id: str, facts: dict = Depends(current), capacity=Depends(_preview_capacity)):
    """The original file, shown in the page, never as a download (gate 3, review item 11): `inline`, not stored by
    the browser or anything between, its type not guessed, no address sent on to a link inside it. One
    `cv.original_opened` event each time."""
    with user_tx(facts) as cur:
        cv = _cv(cur, cv_id)
        cur.execute("select value from settings where key = 'cv_download'")
        on = cur.fetchone()
        if not (on and on["value"] is True):  # default 90: a CV is never downloaded unless the client turned it on
            raise ApiError(403, "download_off", "Downloading CVs is turned off.")
        if not cv["pages_total"]:
            raise ApiError(409, "file_unavailable", "The original file is unavailable until it has been read.")
        data = _stored_file(cur, cv["id"])
    if cv["file_kind"] == "pdf":
        # Recheck older stored originals with today's limits before sending a PDF to a browser.
        out, _ = pageview.render_in_slot(data, {"check_original": True})
        if not out.get("checked"):
            raise ApiError(422, "file_unavailable", "This PDF could not be opened. Ask for a simpler copy.")
    with user_tx(facts) as cur:
        event(cur, "cv.original_opened", {}, subject_key=str(cv["event_key"]))
    ext = {"pdf": "pdf", "docx": "docx", "text": "txt"}[cv["file_kind"]]
    mime = {"pdf": "application/pdf", "docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            "txt": "text/plain; charset=utf-8"}[ext]
    return Response(data, media_type=mime, headers={
        "Content-Disposition": f'inline; filename="cv-{str(cv["id"])[:8]}.{ext}"',
        "X-Content-Type-Options": "nosniff", "Cache-Control": "no-store, private", "Pragma": "no-cache",
        "Referrer-Policy": "no-referrer"})


@router.get("/api/cvs/{cv_id}/pages/{n}")
def cv_page(cv_id: str, n: int, view: str = "original", facts: dict = Depends(current), capacity=Depends(_preview_capacity)):
    """Round 004: one page of the uploaded PDF as a PNG, read in the page (not a download, so not tied to
    `cv_download`). view=masked: identity hidden as the AI is sent it, checked as a guest's page is. Rendered on
    request in a child process, from the file the caller may read (the row filters of cv_files hold)."""
    if view not in ("original", "masked"):
        raise ApiError(422, "bad_request", "View is original or masked.", "view")
    with user_tx(facts) as cur:
        cv = _cv(cur, cv_id)
        cur.execute("select status from cv_pages where cv_id = %s and page = %s", (cv["id"], n))
        page = cur.fetchone()
        if cv["file_kind"] != "pdf":
            raise ApiError(409, "no_page_view", "This file type is shown as text.")
        if not page:
            raise NOT_FOUND
        hidden = set(M.AI_KINDS) if view == "masked" else None
        spec = pageview.spec(cur, cv["id"], n, hidden)
        if hidden is not None:
            cur.execute("select p.name, p.email, p.phone, m.scan_ok from persons p"
                        " left join cv_masked m on m.cv_id = %s where p.id = %s", (cv["id"], cv["person_id"]))
            person = cur.fetchone()
            refs = pageview.referee_names(cur, cv["id"])
            found = pageview.name_found(cur, cv["id"])
        pdf = _stored_file(cur, cv["id"])
    out, png = pageview.render_in_slot(pdf, spec)
    if out.get("error") == "no_page":
        raise NOT_FOUND
    if "error" in out:
        raise ApiError(422, "page_unreadable", "This page could not be shown. Read the text below.")
    if hidden is not None and (not person["scan_ok"] or pageview.withheld(out, page["status"], person, hidden, None,
                                                                            refs, found)):
        raise ApiError(403, "page_withheld", "This page cannot be shown with identity hidden. Read the text below.")
    if view == "original" and n == 1:
        with user_tx(facts) as cur:
            event(cur, "cv.original_opened", {}, subject_key=str(cv["event_key"]))
    return Response(png, media_type="image/png", headers=pageview.PNG_HEADERS)


@router.get("/api/persons/{person_id}")
def person(person_id: str, facts: dict = Depends(current)):
    with user_tx(facts) as cur:
        cur.execute("select id, name from persons where id = %s", (uid(person_id),))
        p = cur.fetchone()
        if not p:
            blocked(cur, "person", person_id)
            raise NOT_FOUND
        cur.execute("select id::text from cvs where person_id = %s order by created_at", (p["id"],))
        ids = [r["id"] for r in cur.fetchall()]
        cards = _cards(cur, ids)
        cur.execute("""select s.name, ps.consent_at, ps.consent_basis from person_sources ps left join sources s on s.id = ps.source_id
                       where ps.person_id = %s order by ps.created_at""", (p["id"],))
        srcs = [{"name": r["name"], "consent_at": r["consent_at"], "consent_basis": r["consent_basis"] or "not_stated"} for r in cur.fetchall()]
    return {"id": p["id"], "name": p["name"] or "Name not found", "sources": srcs,
            "cvs": [cards[i] for i in ids if i in cards]}


@router.post("/api/persons/{person_id}/split")
def split(person_id: str, body: dict | None = None, facts: dict = Depends(current)):
    with user_tx(facts) as cur:
        ids = ops.split(cur, facts, person_id, (body or {}).get("cv_id"))
    return {"person_ids": ids}


class UnitsIn(BaseModel):
    unit_ids: list[str]
    reason: str | None = None


@router.put("/api/persons/{person_id}/units")
def restrict(person_id: str, body: UnitsIn, facts: dict = Depends(current)):
    """Keep a person to some of the caller's units: users with none of them no longer find the person.
    An empty list opens the person to the client again. One person.restricted event, with the user."""
    with user_tx(facts) as cur:
        return {"unit_ids": ops.restrict(cur, facts, person_id, body.unit_ids, body.reason)}


@router.put("/api/persons/{person_id}/name")
def type_name(person_id: str, body: dict, facts: dict = Depends(current)):
    with user_tx(facts) as cur:
        n = ops.type_name(cur, facts, person_id, body.get("name"))
    return {"requeued": n}


# ---------------------------------------------------------------- events (steps 2, 4)
@router.get("/api/events")
def events(run_id: str | None = None, job_id: str | None = None, name: str | None = None, stage: str | None = None,
           limit: int = 50, offset: int = 0, facts: dict = Depends(current)):
    limit, offset = page(limit, offset)
    where, args = [], []
    if not name:  # the Inspector's UI events (telemetry) are read by name only: 200 of them would crowd the Bell
        where.append("e.name <> 'ui.event'")
    if run_id:
        where.append("e.run_id = %s"), args.append(uid(run_id))
    if job_id:
        where.append("e.job_id = %s"), args.append(uid(job_id))
    if name:
        where.append("e.name = any(%s)"), args.append(name.split(","))
    if stage:
        where.append("e.stage = %s"), args.append(stage)
    w = (" where " + " and ".join(where)) if where else ""
    with user_tx(facts) as cur:
        # actor_role_label: the client's own word for the actor's role, for a person only: the user's title, else the
        # word the setting `reviewer_roles` gives the role. Read now, like the name; the event stores neither.
        cur.execute("select value from settings where key = 'reviewer_roles'")
        row = cur.fetchone()
        words_ = {r.get("role"): r.get("word") for r in (row["value"] if row and isinstance(row["value"], list) else [])
                  if isinstance(r, dict)}
        # actor_name: the user who acted, read now from the users of the caller's client (the event stores the id)
        cur.execute(f"""select e.id, e.at, e.name, e.stage, e.actor_kind, e.actor_role, e.actor_user,
                               u.name as actor_name, u.title as actor_title, e.run_id, e.job_id, e.link_id,
                               e.item_no, e.subject_key, e.unit_id, e.details, j.title as job_title, c.id as cv_id,
                               p.name as person_name
                        from events e left join jobs j on j.id = e.job_id left join users u on u.id = e.actor_user
                        left join cvs c on c.event_key = e.subject_key left join persons p on p.id = c.person_id
                        {w} order by e.id desc limit %s offset %s""", (*args, limit, offset))
        items = [{"id": str(r["id"]), "at": r["at"], "name": r["name"], "stage": r["stage"],
                  "actor_kind": r["actor_kind"], "actor_role": r["actor_role"],
                  "actor_user_id": r["actor_user"], "actor_name": r["actor_name"],
                  "actor_role_label": (r["actor_title"] or words_.get(r["actor_role"])
                                       if r["actor_kind"] == "user" else None),
                  "run_id": r["run_id"],
                  "job_id": r["job_id"], "link_id": r["link_id"], "item_no": r["item_no"],
                  "subject_key": r["subject_key"], "unit_id": r["unit_id"],
                  "subject": {"cv_id": r["cv_id"], "name": r["person_name"] or ""} if r["cv_id"] else None,
                  "details": r["details"],
                  "job_title": r["job_title"]}  # added by backend, round 002
                 for r in cur.fetchall()]
        cur.execute("select count(*) as n from events e" + w, args)
        total = cur.fetchone()["n"]
    return {"items": items, "total": total}


# ---------------------------------------------------------------- notes and tags (step 10)
@router.get("/api/tags")
def tags(facts: dict = Depends(current)):
    with user_tx(facts) as cur:
        cur.execute("select id, name from tags order by name")
        items = [dict(r) for r in cur.fetchall()]
    return {"items": items, "total": len(items)}


@router.post("/api/tags", status_code=201)
def make_tag(body: dict, facts: dict = Depends(current)):
    with user_tx(facts) as cur:
        tid = ops.make_tag(cur, facts, body.get("name"))
    return {"id": tid, "name": " ".join(str(body.get("name") or "").split())}


def _set_tags(kind: str, target_id: str, body: dict, facts: dict):
    with user_tx(facts) as cur:
        ops.set_tags(cur, facts, kind, target_id, body.get("tag_ids") or [], body.get("unit_id"))
        col = {"cv": "cv_id", "job": "job_id", "application": "application_id"}[kind]
        return {"items": _tags(cur, kind, col, [str(uid(target_id))]).get(str(uid(target_id)), [])}


@router.put("/api/cvs/{target_id}/tags")
def cv_tags(target_id: str, body: dict, facts: dict = Depends(current)):
    return _set_tags("cv", target_id, body, facts)


@router.put("/api/jobs/{target_id}/tags")
def job_tags(target_id: str, body: dict, facts: dict = Depends(current)):
    return _set_tags("job", target_id, body, facts)


@router.put("/api/applications/{target_id}/tags")
def app_tags(target_id: str, body: dict, facts: dict = Depends(current)):
    return _set_tags("application", target_id, body, facts)


@router.get("/api/notes")
def notes(target_kind: str, target_id: str, facts: dict = Depends(current)):
    col = {"person": "person_id", "cv": "cv_id", "job": "job_id", "application": "application_id"}.get(target_kind)
    if not col:
        raise ApiError(422, "bad_request", "Target kind is not one of person, cv, job or application.")
    with user_tx(facts) as cur:
        cur.execute(f"""select n.id, n.body, n.by_role, u.name as by_name, n.created_at as at from notes n
                        left join users u on u.id = n.by_user where n.target_kind = %s and n.{col} = %s
                        order by n.created_at desc""", (target_kind, uid(target_id)))
        items = [dict(r) for r in cur.fetchall()]
    return {"items": items, "total": len(items)}


@router.post("/api/notes", status_code=201)
def add_note(body: dict, facts: dict = Depends(current)):
    with user_tx(facts) as cur:
        nid = ops.add_note(cur, facts, body)
    return {"id": nid}


# ---------------------------------------------------------------- cost, budget, AI check (steps 6, 8)
QUOTED_OLD = {"usd_per_run": 4.12, "label": "quoted"}


def _cost(cur) -> dict:
    cur.execute("select * from budget_get()")
    b = cur.fetchone() or {}
    cur.execute("""select r.id as run_id, j.title as job_title, r.total as cvs,
                          count(*) filter (where u.status = 'ok') as ai_calls, coalesce(sum(u.cost_usd), 0) as cost_usd
                   from runs r left join jobs j on j.id = r.job_id left join keep.ai_usage u on u.run_id = r.id
                   group by r.id, j.title order by r.created_at desc limit 50""")
    runs = [{"run_id": r["run_id"], "job_title": r["job_title"] or "", "cvs": r["cvs"], "ai_calls": r["ai_calls"],
             "cost_usd": float(r["cost_usd"]), "per_cv_usd": float(r["cost_usd"]) / r["cvs"] if r["cvs"] else 0}
            for r in cur.fetchall()]
    cur.execute("""select count(*) filter (where status = 'ok') as calls, coalesce(sum(cost_usd), 0) as usd
                   from keep.ai_usage u where client_id = ctx_client()
                     and (run_id is null or not exists (select 1 from runs r where r.id = u.run_id))""")
    other = cur.fetchone()
    money = budget_ops.spend(cur)
    cvs = sum(r["cvs"] for r in runs)
    shown = sum(r["cost_usd"] for r in runs)
    # limit_usd is this client's own limit; hard_cap_usd is the site's stop, which no screen raises
    cap = min(budget_ops.cap_usd(), float(b.get("site_limit_usd") or budget_ops.cap_usd()))
    return {"limit_usd": float(b.get("limit_usd") or 0), "warn_usd": float(b.get("warn_usd") or 0),
            "spent_usd": float(b.get("spent_usd") or 0), "held_usd": float(b.get("held_usd") or 0),
            "hard_cap_usd": cap, "own_usd": money["own_usd"], "outside_product_usd": money["outside_product_usd"],
            "per_cv_usd": shown / cvs if cvs else 0, "runs": runs,
            "other_runs": {"ai_calls": other["calls"], "cost_usd": float(other["usd"])},
            "quoted_old_system": QUOTED_OLD}


@router.get("/api/cost")
def cost(facts: dict = Depends(current)):
    with user_tx(facts) as cur:
        return _cost(cur)


@router.put("/api/budget")
def budget(body: dict, facts: dict = Depends(current)):
    with user_tx(facts) as cur:
        budget_ops.set_limit(cur, facts, body.get("limit_usd"))  # this client's limit only; writes budget.changed
        return _cost(cur)


@router.get("/api/ai-check")
def ai_check(facts: dict = Depends(current)):
    with user_tx(facts) as cur:
        return aicheck_ops.read(cur)


class GoldenPair(BaseModel):
    cv_id: str
    job_id: str
    band: str


class GoldenIn(BaseModel):
    pairs: list[GoldenPair]


@router.put("/api/ai-check/golden")
def ai_check_golden(body: GoldenIn, facts: dict = Depends(current)):
    """Sets the expected band of CVs on jobs: {"pairs": [{"cv_id", "job_id", "band"}]}. Writes golden.stored."""
    with user_tx(facts) as cur:
        aicheck_ops.set_golden(cur, facts, [p.model_dump() for p in body.pairs])
        return aicheck_ops.read(cur)


@router.post("/api/ai-check/rounds", status_code=202)
def ai_check_round(facts: dict = Depends(current)):
    """Starts one check round over the caller's client's golden pairs. Answers at once; the round shows on
    GET /api/ai-check when the AI part has stored it. Writes eval.started naming the user."""
    with user_tx(facts) as cur:
        return aicheck_ops.start_round(cur, facts)


# ---------------------------------------------------------------- home
@router.get("/api/home")
def home(facts: dict = Depends(current)):
    with user_tx(facts) as cur:
        cur.execute("select count(*) as n from cvs")
        cvs_held = cur.fetchone()["n"]
        cur.execute("select count(*) as n from jobs where not is_template and status <> 'closed'")
        jobs_open = cur.fetchone()["n"]
        cur.execute("select count(*) as n from runs where status = 'running'")
        running = cur.fetchone()["n"]
        cur.execute("""select to_char(d, 'YYYY-MM-DD') as day, (select count(*) from cvs c
                         where c.created_at >= d and c.created_at < d + interval '1 day') as count
                       from generate_series(current_date - 13, current_date, interval '1 day') d order by d""")
        by_day = [dict(r) for r in cur.fetchall()]
        cur.execute("""select count(*) filter (where coalesce(person_band, band) = 'strong') as strong,
                              count(*) filter (where coalesce(person_band, band) = 'good') as good,
                              count(*) filter (where coalesce(person_band, band) = 'partial') as partial,
                              count(*) filter (where coalesce(person_band, band) = 'low') as low from applications""")
        bands = dict(cur.fetchone())
    return {"cvs_held": cvs_held, "jobs_open": jobs_open, "runs_running": running, "links_waiting": None,
            "answers_waiting": None, "cvs_by_day": by_day, "bands": bands}
