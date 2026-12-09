"""The scoring rule: code, never the AI (AI contract 3.4, DONE@d995f05 default 36).

Pure: the same facts, roles, criteria and tag list always give the same results, band and order key.

    result = score(criteria, roles, facts, tl, read_tags, nice_half=0.5, today=date(2026, 12, 4))
    result["band"]          strong | good | partial | low | None (None: a must-have is not checked yet)
    result["order_key"]     numbers; sort descending inside a band, then by upload time
    result["verdicts"]      per criterion: id, result (met, likely, partly, not_found, not_checked), lines, reason, fact_ids
                            (likely: reason "likely:<family tag>:<years>", plus "via" and "years"; rule score.v2)
                            (years: reason "3.2 of 16 years", plus "years"; rule score.v3)
    result["open"]          criterion ids with no stored answer: what an ai_judge call would ask

`load(cur, cv_id, job_id)` reads the inputs as r_jobs or r_ai (both may read criteria, facts, cv_roles, cv_reads,
skill_tags; nice_half comes from job_nice_half(), 0.5 when the job sets none).
"""
from __future__ import annotations

import json
import math
from datetime import date
from pathlib import Path

from app.ai import dates
from app.ai.tags import TagList

RULE_VERSION = "score.v3"
TOOL_KINDS = ("skill",)          # a tool must-have not found gives Partial; core (years, field, licence, language) gives Low
PARTLY_SHARE = 0.5               # score.v3: a years must-have is partly met from 50% of the years asked
NO_LINE = "No line found"
NEED_YEARS_DEFAULT = 2.0         # years of a family tool behind `likely` when the job sets no years must-have


def _families() -> list[set[str]]:
    data = json.loads((Path(__file__).with_name("families.json")).read_text(encoding="utf-8"))
    return [set(f) for f in data.get("families") or []]


FAMILIES = _families()


def family(tags: set[str]) -> set[str]:
    """Tags of the same family as any of these (families.json), the tags themselves left out."""
    out: set[str] = set()
    for f in FAMILIES:
        if f & tags:
            out |= f
    return out - tags


def need_years(criteria: list[dict]) -> float:
    ys = [_num(c.get("level")) for c in criteria if c.get("must") and c.get("kind") == "years"]
    ys = [y for y in ys if y > 0]
    return max(ys) if ys else NEED_YEARS_DEFAULT
LANG_RANK = {"basic": 1, "working": 2, "fluent": 3, "native": 4}
BANDS = ("strong", "good", "partial", "low")


def _num(level) -> float:
    try:
        return float(str(level).strip() or 0)
    except ValueError:
        return 0.0


def verdict(c: dict, roles: list[dict], facts: list[dict], tl: TagList, read_tags: set[str], today: date,
            years_needed: float = NEED_YEARS_DEFAULT, work_years: float | None = None) -> dict:
    S = {c["tag"], *(c.get("any_of") or [])}
    S.discard("")

    def matches(tag: str) -> str | None:
        if tag in S:
            return "fact"
        hit = tl.implied(tag) & S
        return f"implied_by:{tag}" if hit else None

    asked = S <= read_tags
    judged = [f for f in facts if f.get("source") == "judge" and f["tag"] in S]
    if judged:
        asked = True
    read_found = [f for f in facts if f.get("source", "read") == "read" and f.get("status", "found") == "found"
                  and matches(f["tag"])]

    def out(result, reason, used):
        lines: list[str] = []
        for f in used:
            for ln in f.get("lines") or []:
                if ln not in lines:
                    lines.append(ln)
        return {"id": c.get("id"), "result": result, "reason": reason, "lines": lines[:3],
                "fact_ids": [f["id"] for f in used if f.get("id")]}

    kind = c["kind"]
    if kind == "years":
        level = _num(c.get("level"))
        judge_heads = {ln for f in judged if f.get("judged") in ("met", "partly") for ln in (f.get("lines") or [])}
        spans, used = [], []
        for r in roles:
            if any(matches(t) for t in r.get("tags") or []) or (r.get("lines") and r["lines"][0] in judge_heads):
                spans.append((r.get("start") or r.get("start_ym"), r.get("end") or r.get("end_ym")))
                # the header and the next line: one of them holds the dates, the API quotes that one (no CV text here)
                used.append({"id": r.get("id"), "lines": (r.get("lines") or [])[:2]})
        y = dates.months(spans, today) / 12
        if y > 0:
            # score.v3: counted from the CV dates, never from the AI reply: met from the years asked, partly from 50%
            # of them, else not met (a core must-have not found: Low)
            result = "met" if y >= level else "partly" if y >= level * PARTLY_SHARE else "not_found"
            res = out(result, f"{y:.1f} of {level:g} years" if level > 0 else f"{y:.1f} years", used)
            res["fact_ids"] = []
            res["years"] = round(y, 2)
            return res
        # no date can be read: never met, and no unrelated CV line as the quote (the AI reply is not used)
        return out("not_found", NO_LINE, []) if asked or judged else out("not_checked", "not_asked", [])

    if kind == "language":
        want = LANG_RANK.get(str(c.get("level") or "working"), 2)
        if read_found:
            best = max(read_found, key=lambda f: LANG_RANK.get(f.get("level") or "working", 2))
            have = LANG_RANK.get(best.get("level") or "working", 2)
            return out("met", matches(best["tag"]), [best]) if have >= want else out("partly", "below_level", [best])
        if judged:
            return out(judged[0]["judged"] or "not_found", "judge", judged)
        return out("not_found", "not_in_cv", []) if asked else out("not_checked", "not_asked", [])

    # skill, certificate, field
    full = [f for f in read_found if (f.get("level") or "") != "partial"]
    if full:
        return out("met", matches(full[0]["tag"]), full)
    jm = [f for f in judged if f.get("judged") == "met"]
    if jm:
        return out("met", "judge", jm)
    partial = [f for f in read_found if (f.get("level") or "") == "partial"]
    jp = [f for f in judged if f.get("judged") == "partly"]
    if partial or jp:
        return out("partly", "fact_partial" if partial else "judge", partial or jp)
    if judged:
        return out("not_found", "judge", judged)
    if kind in TOOL_KINDS and c.get("must"):
        lk = _likely(c, S, roles, read_found_family(facts, S), today, years_needed, work_years, out)
        if lk:
            return lk
    return out("not_found", "not_in_cv", []) if asked else out("not_checked", "not_asked", [])


def read_found_family(facts: list[dict], S: set[str]) -> list[dict]:
    fam = family(S)
    return [f for f in facts if f.get("source", "read") == "read" and f.get("status", "found") == "found"
            and (f.get("level") or "") != "partial" and f["tag"] in fam]


def _likely(c: dict, S: set[str], roles: list[dict], fam_facts: list[dict], today: date, years_needed: float,
            work_years: float | None, out) -> dict | None:
    """`likely`: the tool is not named, but the CV shows a tool of its family behind real work:
    (a) roles that used the family tool for the years needed, or
    (b) the family tool named in the CV and the job's years must-have met (the kind of work done for those years).
    A tool named with no years of the work behind it is never likely. Reason: likely:<family tag>:<years>."""
    fam = family(S)
    if not fam:
        return None
    spans, used, via = [], [], []
    for r in roles:
        hit = [t for t in r.get("tags") or [] if t in fam]
        if hit:
            spans.append((r.get("start") or r.get("start_ym"), r.get("end") or r.get("end_ym")))
            used.append({"id": r.get("id"), "lines": (r.get("lines") or [])[:1]})
            via += [t for t in hit if t not in via]
    y = dates.months(spans, today) / 12 if spans else 0.0
    if not via or y < years_needed:
        if not fam_facts or work_years is None or work_years < years_needed:
            return None
        via, y, used = [fam_facts[0]["tag"]], work_years, fam_facts[:1]
    res = out("likely", f"likely:{via[0]}:{y:.1f}", used)
    res["fact_ids"] = []
    res["years"] = round(y, 2)
    res["via"] = via[0]
    return res


def band_of(criteria: list[dict], verdicts: list[dict], nice_half: float) -> str | None:
    """score.v3 (v2 plus years from CV dates): a core must-have not found: Low. A must-have partly met, or a tool must-have not found: Partial.
    A must-have not checked: None. A must-have `likely`: Good at best (confirm in an interview)."""
    musts = [(c, v) for c, v in zip(criteria, verdicts) if c.get("must")]
    nices = [v for c, v in zip(criteria, verdicts) if not c.get("must")]
    if any(v["result"] == "not_found" and c.get("kind") not in TOOL_KINDS for c, v in musts):
        return "low"
    if any(v["result"] == "partly" or (v["result"] == "not_found" and c.get("kind") in TOOL_KINDS) for c, v in musts):
        return "partial"
    if any(v["result"] == "not_checked" for _, v in musts):
        return None
    if any(v["result"] == "likely" for _, v in musts):
        return "good"
    if not nices:
        return "strong"
    met = sum(1 for v in nices if v["result"] == "met")
    return "strong" if met >= math.ceil(nice_half * len(nices)) else "good"


def score(criteria: list[dict], roles: list[dict], facts: list[dict], tl: TagList, read_tags: set[str],
          nice_half: float = 0.5, today: date | None = None) -> dict:
    today = today or date.today()
    yn = need_years(criteria)
    yv = [verdict(c, roles, facts, tl, read_tags, today) for c in criteria if c.get("must") and c["kind"] == "years"]
    work = min((v.get("years", 0.0) for v in yv), default=None) if yv and all(v["result"] == "met" for v in yv) else None
    vs = [verdict(c, roles, facts, tl, read_tags, today, yn, work) for c in criteria]
    band = band_of(criteria, vs, nice_half)
    nice_met = sum(1 for c, v in zip(criteria, vs) if not c.get("must") and v["result"] == "met")
    musts_partly = sum(1 for c, v in zip(criteria, vs) if c.get("must") and (
        v["result"] in ("partly", "likely") or (v["result"] == "not_found" and c.get("kind") in TOOL_KINDS)))
    over = sum(min(max(v.get("years", 0) - _num(c.get("level")), 0), 5)
               for c, v in zip(criteria, vs) if c["kind"] == "years")
    not_checked = sum(1 for v in vs if v["result"] == "not_checked")
    return {
        "band": band, "verdicts": vs, "rule_version": RULE_VERSION,
        "order_key": [nice_met, -musts_partly, round(over, 2), -not_checked],
        "missing_musts": sum(1 for c, v in zip(criteria, vs) if c.get("must") and v["result"] in ("not_found",
                                                                                                  "not_checked")),
        "not_checked": not_checked,
        "open": [v["id"] for v in vs if v["result"] == "not_checked"],
    }


def band_distance(a: str | None, b: str | None) -> int | None:
    if a not in BANDS or b not in BANDS:
        return None
    return abs(BANDS.index(a) - BANDS.index(b))


# ---------------------------------------------------------------- reading the inputs from the database
def load(cur, cv_id: str, job_id: str) -> dict:
    """Inputs for score() from the tables, in the caller's transaction (r_jobs or r_ai, app.client_id set)."""
    from app.ai import tags as tagmod

    cur.execute("select id::text, must, kind, tag, any_of, level, text from criteria where job_id = %s "
                "order by position", (job_id,))
    criteria = [dict(r) for r in cur.fetchall()]
    cur.execute("select id::text, start_ym as start, end_ym as \"end\", tags, lines, source from cv_roles "
                "where cv_id = %s order by created_at, id", (cv_id,))
    roles = [dict(r) for r in cur.fetchall()]
    cur.execute("select id::text, kind, tag, status, judged, level, lines, source from facts where cv_id = %s",
                (cv_id,))
    facts = [dict(r) for r in cur.fetchall()]
    cur.execute("select tag_list_version from cv_reads where cv_id = %s", (cv_id,))
    row = cur.fetchone()
    read_version = row["tag_list_version"] if row else None
    cur.execute("select coalesce(max(list_version), 1) as v from skill_tags")
    version = cur.fetchone()["v"]
    cur.execute("select tag_id, kind, names, implies from skill_tags where list_version = %s", (version,))
    tl = tagmod.from_rows([dict(r) for r in cur.fetchall()], version)
    read_tags: set[str] = set()
    if read_version is not None:
        cur.execute("select tag_id from skill_tags where list_version = %s", (read_version,))
        read_tags = {r["tag_id"] for r in cur.fetchall()}
    nice_half = 0.5
    cur.execute("select job_nice_half(%s) as v", (job_id,))   # r_ai reads no column of jobs: this one number, by function
    r = cur.fetchone()
    if r and r["v"] is not None:
        nice_half = float(r["v"])
    return {"criteria": criteria, "roles": roles, "facts": facts, "tl": tl, "read_tags": read_tags,
            "nice_half": nice_half}


def apply(cur, cv_id: str, job_id: str, today: date | None = None) -> dict:
    """The backend's `score` work kind can call this as r_jobs: scores one CV against one job from stored facts
    and writes the application's band, order key and counts, and one verdict row per criterion. No AI call.
    Returns score()'s result plus `application_id`. `open` lists criteria to send to ai_judge (screening runs)."""
    inp = load(cur, cv_id, job_id)
    res = score(inp["criteria"], inp["roles"], inp["facts"], inp["tl"], inp["read_tags"], inp["nice_half"], today)
    cur.execute("select person_id, client_id from cvs where id = %s", (cv_id,))
    cv = cur.fetchone()
    cur.execute("""insert into applications (client_id, job_id, cv_id, person_id, status, band, order_key, missing_musts,
                       not_checked, rule_version, scored_at)
                   values (%s, %s, %s, %s, 'screened', %s, %s, %s, %s, %s, now())
                   on conflict (job_id, cv_id) do update set band = excluded.band, order_key = excluded.order_key,
                       missing_musts = excluded.missing_musts, not_checked = excluded.not_checked,
                       rule_version = excluded.rule_version, scored_at = excluded.scored_at,
                       status = case when applications.status = 'new' then 'screened' else applications.status end
                   returning id::text""",
                (cv["client_id"], job_id, cv_id, cv["person_id"], res["band"], [float(x) for x in res["order_key"]], res["missing_musts"],
                 res["not_checked"], res["rule_version"]))
    app_id = cur.fetchone()["id"]
    cur.execute("delete from verdicts where application_id = %s", (app_id,))
    for v in res["verdicts"]:
        cur.execute("""insert into verdicts (application_id, criterion_id, client_id, job_id, cv_id, person_id, result,
                           lines, reason, fact_ids, rule_version)
                       values (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s::uuid[], %s)""",
                    (app_id, v["id"], cv["client_id"], job_id, cv_id, cv["person_id"], v["result"], v["lines"],
                     v["reason"], [f for f in v["fact_ids"] if len(f) == 36], res["rule_version"]))
    return {**res, "application_id": app_id}
