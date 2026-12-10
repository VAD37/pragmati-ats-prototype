"""The ai part's work kinds: ai_read, ai_draft, ai_judge. Each runs as r_ai with app.client_id from the work row.

Payloads (ids only):
    ai_read   {"cv_id", "run_id"?, "job_id"?, "item_no"?}  read one masked CV into roles, facts and the card
    ai_draft  {"job_id"}                                    draft criteria from the job's stored text
    ai_judge  {"cv_id", "job_id", "run_id"?}                ask about the job's criteria that no stored fact answers

After ai_read with a job_id, and after every ai_judge, a `score` work row is added for the backend:
    score     {"cv_id", "job_id", "run_id"?}  key "score:<job_id>:<cv_id>[:<suffix>]"

The order of one call (AI contract 4, brief step 1): masked text only -> last scan -> reuse a stored reply under the
call key -> hold the money -> call the mock or the provider -> schema check -> store usage and the reply under the
call key -> only then the facts, the card and the criteria.
"""
from __future__ import annotations

import json
import logging
import re
import uuid
from dataclasses import dataclass
from datetime import date, datetime, timezone
from typing import NoReturn

import psycopg

from app.ai import budget, calls, client, dates, patterns, rules, scoring, tenant_budget
from app.ai.tags import TagList, from_rows
from app.core import db, queue
from app.core.ops import ai_control

log = logging.getLogger("ai.work")
ROLE = "r_ai"
LANG = ("basic", "working", "fluent", "native")
YM = re.compile(r"^(?:19|20)\d{2}(?:-(?:0[1-9]|1[0-2]))?$")


class Stop(Exception):
    """A plain end to one work item. retry=False: the item fails at once with `code`."""

    def __init__(self, code: str, retry: bool = False):
        super().__init__(code)
        self.code, self.retry = code, retry


class Fallback(Stop):
    """The client's AI is off, or a demo fault is on (app/core/ops/ai_control.py). No call went out. A read or a
    judge turns it into a rules-only answer; a draft ends with this code and the person writes the criteria."""

    def __init__(self, mode: str):
        super().__init__("ai_off" if mode == "off" else "ai_tenant_budget" if mode == "tenant_budget"
                         else "ai_fault_" + mode)
        self.mode = mode


@dataclass
class Result:
    reply: dict
    call_key: str
    usage_id: str | None
    reused: bool
    model: str


def tx(client_id: str):
    return db.tx(ROLE, client_id=client_id)


def control(client_id: str) -> dict:
    with tx(client_id) as cur:
        return ai_control.read(cur)


def _guard(client_id: str, ctl: dict, purpose: str, key: str, base: dict, job_id, run_id, subject_key) -> None:
    """Switch off or a demo fault: no call goes out. A fault stores one failed call at $0 (what a real timeout or a
    bad reply leaves), so the run page's retry and down notices show the same as for a real failure."""
    mode = ctl["fallback"]
    fail = {"timeout": "timeout", "invalid": "malformed"}.get(mode)
    with tx(client_id) as cur:
        if fail:
            budget.settle(cur, "fault:" + uuid.uuid4().hex, {**base, "call_key": key, "model": "mock",
                                                              "status": "failed", "cost_usd": 0, "fail_code": fail,
                                                              "origin": "mock"})
        event(cur, "ai.call_refused", {"reason": "switch_off" if mode == "off" else "fault_" + mode,
                                       "purpose": purpose}, job_id=job_id, run_id=run_id, subject_key=subject_key)
    raise Fallback(mode)


def event(cur, name: str, details: dict, **kw) -> None:
    cur.execute("select event_add(%s, %s::jsonb, %s::uuid, %s::uuid, null, %s, %s::uuid, %s)",
                (name, json.dumps(details), kw.get("job_id"), kw.get("run_id"), kw.get("item_no"),
                 kw.get("subject_key"), kw.get("stage")))


def tag_list(cur) -> TagList:
    cur.execute("select coalesce(max(list_version), 1) as v from skill_tags")
    v = cur.fetchone()["v"]
    cur.execute("select tag_id, kind, names, implies from skill_tags where list_version = %s order by tag_id", (v,))
    return from_rows([dict(r) for r in cur.fetchall()], v)


# ---------------------------------------------------------------- one call
def input_too_large(client_id: str, kind: str, job_id=None, run_id=None) -> NoReturn:
    with tx(client_id) as cur:
        event(cur, "ai.call_blocked", {"reason": "input_too_large", "purpose": calls.PURPOSE[kind]},
              job_id=job_id, run_id=run_id)
    if kind == "draft":
        raise Stop("ai_input_too_large")
    raise Fallback("needs_person")


def ai_call(client_id: str, kind: str, req: dict, *, person_id=None, cv_id=None, job_id=None, run_id=None,
            subject_key=None, tag_list_version=None, masking_version=None) -> Result:
    if not calls.fits_request(req):
        input_too_large(client_id, kind, job_id, run_id)
    pv = calls.PROMPT[kind]
    purpose = calls.PURPOSE[kind]
    ctl = control(client_id)
    if ctl["fallback"]:  # this client's switch, before anything is looked up or held
        _guard(client_id, ctl, purpose, f"switch:{kind}:{uuid.uuid4().hex}", {"purpose": purpose, "prompt_version": pv,
               "run_id": run_id, "subject_key": subject_key}, job_id, run_id, subject_key)
    m = client.mode()
    model = client.answering_model(req, m)
    key = calls.call_key(kind, pv, model, req)
    sent_text = calls.request_text(req)
    base = {"purpose": purpose, "call_key": key, "model": model, "prompt_version": pv, "run_id": run_id,
            "subject_key": subject_key}

    with tx(client_id) as cur:  # a stored reply: 0 calls, $0
        cur.execute("select reply, usage_id::text from keep.ai_calls where call_key = %s", (key,))
        row = cur.fetchone()
        if row and row["reply"] is not None:
            uid = budget.settle(cur, "reuse:" + uuid.uuid4().hex, {**base, "status": "reused", "cost_usd": 0})
            return Result(row["reply"], key, uid, True, model)

    hits = patterns.layer1_hits(sent_text, ("email", "phone", "id_number", "link"))
    if hits:  # the last scan (security design question 3): block the call, one event
        with tx(client_id) as cur:
            event(cur, "ai.call_blocked", {"reason": hits[0], "purpose": purpose}, job_id=job_id, run_id=run_id,
                  subject_key=subject_key)
        raise Stop("ai_call_blocked")

    worst = calls.worst_case(calls.MODEL if model == "mock" else model, req)
    # Reserve per outbound attempt: overlapping identical cache misses may both incur cost.
    monthly = False
    reservation = uuid.uuid4().hex
    with tx(client_id) as cur:
        ok, _ = budget.hold(cur, reservation, worst)
        if not ok:
            monthly = tenant_budget.over(tenant_budget.read(cur, client_id), worst)
            reason = "tenant_budget" if monthly else "budget"
            budget.settle(cur, "refused:" + reservation, {**base, "status": "refused", "cost_usd": 0})
            event(cur, "ai.call_refused", {"reason": reason, "purpose": purpose}, job_id=job_id, run_id=run_id,
                  subject_key=subject_key)
    if not ok:
        if monthly:
            raise Fallback("tenant_budget")
        raise Stop("ai_budget_reached")

    sent = client.send(kind, pv, req, m)
    price_model = sent.model if sent.model in calls.PRICE else model
    usd = calls.cost(price_model, sent.usage) if model != "mock" else 0.0
    use = {**base, "model": sent.model or model, "ms": sent.ms, "cost_usd": usd,
           "origin": "mock" if model == "mock" else "product",
           "input_tokens": sent.usage.get("input_tokens", 0), "output_tokens": sent.usage.get("output_tokens", 0),
           "cache_read_tokens": sent.usage.get("cache_read_input_tokens", 0),
           "cache_write_tokens": sent.usage.get("cache_creation_input_tokens", 0)}

    if sent.status != "ok" or sent.reply is None:
        if sent.status == "ok":
            sent.status = "malformed"
        missing_usage = not {"input_tokens", "output_tokens"} <= sent.usage.keys()
        estimated = model != "mock" and (sent.status == "timeout" or
                                        (sent.status == "malformed" and sent.http == 200 and missing_usage))
        if estimated:  # A paid request may have completed. Retain the reserve without inventing token counts.
            use["cost_usd"] = worst
        fail_code = "malformed_cost_estimated" if estimated and sent.status == "malformed" else sent.status
        use.update(fail_code=fail_code, cost_basis="reserved_estimate" if estimated else "provider_usage")
        status = "refused" if sent.status == "refused" else "failed"
        with tx(client_id) as cur:
            budget.settle(cur, reservation, {**use, "status": status})
            if sent.status == "refused":
                event(cur, "ai.call_refused", {"reason": "budget", "purpose": purpose}, job_id=job_id,
                      run_id=run_id, subject_key=subject_key)
            elif sent.status == "malformed":  # telemetry: a code and the purpose only, never the reply
                event(cur, "ai.schema_rejected", {"purpose": purpose}, job_id=job_id, run_id=run_id,
                      subject_key=subject_key)
        budget.spend_file({**use, "status": status})
        if sent.status == "refused":
            raise Stop("ai_budget_reached")
        if sent.status in ("down", "timeout"):
            raise Stop("ai_unavailable", retry=True)
        if sent.status == "malformed":
            log.info("%s reply failed the schema check", kind)
            raise Stop("ai_reply_malformed")
        raise Stop("ai_request_refused")

    with tx(client_id) as cur:
        uid = budget.settle(cur, reservation, {**use, "status": "ok"})
        budget.maybe_warn(cur)
    budget.spend_file({**use, "status": "ok"})
    try:  # the reply, stored under its call key before anything else
        with tx(client_id) as cur:
            cur.execute(
                """insert into keep.ai_calls (client_id, call_key, purpose, person_id, cv_id, job_id, request_text,
                       reply, prompt_version, model, tag_list_version, masking_version, usage_id)
                   values (%s, %s, %s, %s, %s, %s, %s, %s::jsonb, %s, %s, %s, %s, %s)
                   on conflict (client_id, call_key) do nothing""",
                (client_id, key, purpose, person_id, cv_id, job_id, sent_text, json.dumps(sent.reply), pv,
                 sent.model or model, tag_list_version, masking_version, uid))
    except psycopg.errors.ForeignKeyViolation:
        raise Stop("person_erased")  # erased meanwhile: drop the reply, never retry (architecture, AI item 6)
    return Result(sent.reply, key, uid, False, sent.model or model)


# ---------------------------------------------------------------- checks on a read reply
def clean_read(reply: dict, sent: list[tuple[str, str]], tl: TagList) -> dict:
    """Code checks every reply before it is stored (AI contract 3.3, security design question 7)."""
    text_of = dict(sent)
    cited = {i for key in ("roles", "facts") for entry in reply.get(key) or [] for i in entry.get("lines") or []}
    bad = {i for i in reply.get("instruction_lines") or [] if i in text_of}
    bad.update(i for i in cited & text_of.keys() if patterns.is_instruction(text_of[i]))
    instr = [i for i, _ in sent if i in bad]

    def keep_lines(ls):
        good = [x for x in ls or [] if x in text_of and x not in bad]
        return good, len(good) != len(ls or [])

    roles = []
    for r in reply.get("roles") or []:
        quoted = r.get("lines") or []
        ls, _ = keep_lines(quoted)
        start, end = (r.get("start") or "").strip(), (r.get("end") or "").strip().lower()
        if not ls or ls[0] != quoted[0] or not YM.fullmatch(start) or end != "present" and not YM.fullmatch(end):
            continue
        headers = [text_of[ls[0]]]
        if len(quoted) > 1 and quoted[1] in ls and adjacent_lines(quoted[0], quoted[1]):
            headers.append(text_of[quoted[1]])
        if not any(dates.find_range(text) == (start, end) for text in headers):
            continue
        tags = []
        for t in r.get("tags") or []:
            mt = tl.map_tag(t)
            if mt and mt not in tags:
                tags.append(mt)
        roles.append({"title": patterns.safe_field(r.get("title"), 80),
                      "employer_kind": patterns.safe_field(r.get("employer_kind"), 40),
                      "start": start, "end": end, "tags": tags, "lines": ls})
    facts: dict[str, dict] = {}
    for f in reply.get("facts") or []:
        tag = tl.map_tag(f.get("tag", ""))
        if tag.startswith("new:"):
            name = patterns.safe_field(tag[4:], 40)
            tag = "new:" + name if name else ""
        if not tag:
            continue
        ls, flagged = keep_lines(f.get("lines"))
        if not ls:
            continue
        kind = f.get("kind") if f.get("kind") in ("skill", "certificate", "language", "field") else "skill"
        level = (f.get("level") or "").strip().lower()
        if kind == "language":
            level = level if level in LANG else ""
        elif level != "partial":
            level = level if kind == "certificate" and re.fullmatch(r"(19|20)\d{2}", level) else ""
        old = facts.get(tag)
        if old and not (old["level"] == "partial" and level != "partial"):
            old["lines"] = (old["lines"] + [x for x in ls if x not in old["lines"]])[:3]
            continue
        facts[tag] = {"kind": kind, "tag": tag, "level": level, "lines": ls[:3], "flagged": flagged}
    return {"roles": roles, "facts": list(facts.values()), "instruction_lines": instr,
            "short_line": patterns.safe_field(reply.get("short_line"), 90)}


def adjacent_lines(a: str, b: str) -> bool:
    page_a, _, row_a = a.partition(".")
    page_b, _, row_b = b.partition(".")
    return page_a == page_b and row_a.isdecimal() and row_b.isdecimal() and abs(int(row_a) - int(row_b)) == 1


def card(clean: dict, tl: TagList, today: date) -> dict:
    roles = sorted(clean["roles"], key=lambda r: (r["end"] == "present", r["end"], r["start"]), reverse=True)
    years = dates.months([(r["start"], r["end"]) for r in clean["roles"]], today) / 12
    tags = [f["tag"] for f in clean["facts"] if f["level"] != "partial" and f["kind"] in ("skill", "certificate")]
    return {"short_line": clean["short_line"] or None, "title": roles[0]["title"] if roles else None,
            "years": round(years, 1), "tags": tags[:6], "flagged": bool(clean["instruction_lines"])}


# ---------------------------------------------------------------- ai_read
def masked_lines(cur, cv_id: str) -> list[tuple[str, str]] | None:
    """A whole CV or no evidence payload. The database withholds text exceeding the worker budget."""
    cur.execute("""select line_id, case when sum(octet_length(text) + octet_length(line_id) + 2) over () <= %s
                                 then text end as text
                     from (select line_id, text, page, line from cv_masked_lines where cv_id = %s
                            order by page, line limit %s) as visible
                    order by page, line""", (calls.MAX_REQUEST_BYTES, cv_id, calls.MAX_CV_LINES + 1))
    rows = cur.fetchall()
    if len(rows) > calls.MAX_CV_LINES or (rows and rows[0]["text"] is None):
        return None
    # Use today's instruction filter even for evidence masked by an older version.
    return [(r["line_id"], r["text"]) for r in rows if not patterns.is_instruction(r["text"])]


def handle_read(work: dict) -> None:
    c = str(work["client_id"])
    p = work.get("payload") or {}
    cv_id, run_id, job_id = p.get("cv_id"), p.get("run_id") or work.get("run_id"), p.get("job_id")
    if not cv_id:
        raise Stop("bad_payload")
    with tx(c) as cur:
        cur.execute("select person_id::text, masking_version from cv_masked where cv_id = %s", (cv_id,))
        m = cur.fetchone()
        if not m:
            raise Stop("identity_not_hidden")  # no masked text this role may read (scan failed or not run)
        lines = masked_lines(cur, cv_id)
        tl = tag_list(cur)
        cur.execute("select call_id from cv_reads where cv_id = %s", (cv_id,))
        prev = cur.fetchone()
    try:
        if lines is None:
            input_too_large(c, "read", job_id, run_id)
        if not lines:
            raise Fallback("no_evidence")
        req = calls.read_request(lines, tl.prompt_block())
        if prev and calls.fits_request(req):
            key = calls.call_key("read", calls.PROMPT["read"], client.answering_model(req), req)
            if prev["call_id"] == key:
                _after(c, "read", cv_id, job_id, run_id, key)
                return
        res = ai_call(c, "read", req, person_id=m["person_id"], cv_id=cv_id, job_id=job_id, run_id=run_id,
                      tag_list_version=tl.version, masking_version=m["masking_version"])
    except Fallback as fb:  # AI off or a demo fault: the keyword rules read the masked lines, no AI is named
        lines = [] if fb.mode == "needs_person" else (lines or [])
        res = Result(rules.read(lines, tl), "rules-only:" + fb.mode, None, False, "rules-only:" + fb.mode)
    today = date.today()
    clean = clean_read(res.reply, lines, tl)
    versions = {"prompt_version": calls.PROMPT["read"], "model": res.model, "tag_list_version": tl.version,
                "masking_version": m["masking_version"]}
    with tx(c) as cur:
        cur.execute("delete from facts where cv_id = %s and source = 'read'", (cv_id,))
        cur.execute("delete from cv_roles where cv_id = %s and source = 'read'", (cv_id,))
        for r in clean["roles"]:
            cur.execute("""insert into cv_roles (client_id, person_id, cv_id, title, employer_kind, start_ym, end_ym,
                               tags, lines, source) values (%s, %s, %s, %s, %s, %s, %s, %s, %s, 'read')""",
                        (c, m["person_id"], cv_id, r["title"], r["employer_kind"], r["start"], r["end"], r["tags"],
                         r["lines"]))
        for f in clean["facts"]:
            cur.execute("""insert into facts (client_id, person_id, cv_id, kind, tag, status, level, lines, source,
                               asked_at_tag_list_version, call_id, prompt_version, model, tag_list_version,
                               masking_version, flagged)
                           values (%s, %s, %s, %s, %s, 'found', %s, %s, 'read', %s, %s, %s, %s, %s, %s, %s)""",
                        (c, m["person_id"], cv_id, f["kind"], f["tag"], f["level"], f["lines"], tl.version, res.call_key,
                         versions["prompt_version"], versions["model"], tl.version, versions["masking_version"],
                         f["flagged"]))
        cur.execute("""insert into cv_reads (cv_id, client_id, person_id, model, prompt_version, tag_list_version,
                           masking_version, read_at, usage_id, call_id, instruction_lines, card)
                       values (%s, %s, %s, %s, %s, %s, %s, now(), %s, %s, %s, %s::jsonb)
                       on conflict (cv_id) do update set model = excluded.model,
                           prompt_version = excluded.prompt_version, tag_list_version = excluded.tag_list_version,
                           masking_version = excluded.masking_version, read_at = excluded.read_at,
                           usage_id = excluded.usage_id, call_id = excluded.call_id,
                           instruction_lines = excluded.instruction_lines, card = excluded.card""",
                    (cv_id, c, m["person_id"], versions["model"], versions["prompt_version"], tl.version,
                     versions["masking_version"], res.usage_id, res.call_key, clean["instruction_lines"],
                     json.dumps(card(clean, tl, today))))
        if clean["instruction_lines"]:
            event(cur, "cv.instruction_flagged", {"lines": len(clean["instruction_lines"]), "by": "ai"},
                  run_id=run_id, item_no=p.get("item_no"))
    _after(c, "read", cv_id, job_id, run_id, res.call_key)


def _after(client_id: str, kind: str, cv_id: str, job_id: str | None, run_id: str | None, key: str,
           *, judge_called: bool = False) -> None:
    """Hand the CV to the backend's score kind when there is a job to score against."""
    if not job_id:
        return
    suffix = "" if kind == "read" else ":" + key[:12]
    if run_id:
        suffix += "-r" + str(run_id)  # each run needs its own completion, even for the same cached call
    with tx(client_id) as cur:
        queue.add(cur, "score", f"score:{job_id}:{cv_id}{suffix}",
                  {"cv_id": cv_id, "job_id": job_id, "judge_called": judge_called, **({"run_id": run_id} if run_id else {}),
                   **({"rules_only": key.split(":", 1)[1]} if key.startswith("rules-only:") else {})}, run_id)


# ---------------------------------------------------------------- ai_draft
def handle_draft(work: dict) -> None:
    c = str(work["client_id"])
    job_id = (work.get("payload") or {}).get("job_id")
    if not job_id:
        raise Stop("bad_payload")
    with tx(c) as cur:
        cur.execute("""select case when octet_length(source_text) <= %s then source_text end as source_text,
                              source_text_hash, criteria_state, pending_file_id, draft_work_id from job_texts where job_id = %s""",
                    (calls.MAX_REQUEST_BYTES, job_id))
        jt = cur.fetchone()
        if not jt:
            raise Stop("job_not_found")
        if jt["pending_file_id"] or jt["criteria_state"] != "drafting" or jt["draft_work_id"] not in (None, work["id"]):
            return  # a replacement attachment or a recruiter's saved criteria superseded this draft
        tl = tag_list(cur)
        h = jt["source_text_hash"]
        reuse = None
        if h:  # the same text at this client: copy its drafted criteria, 0 calls (DONE@d995f05 default 4)
            cur.execute("""select c.job_id, c.must, c.kind, c.tag, c.any_of, c.level, c.text, c.ai_draft
                           from job_texts t join criteria c on c.job_id = t.job_id
                           where t.source_text_hash = %s and t.job_id <> %s and c.drafted_by = 'ai'
                             and t.criteria_state = 'drafted'
                           order by t.created_at, c.job_id, c.position""", (h, job_id))
            rows = [dict(r) for r in cur.fetchall()]
            if rows:  # one job's set only
                reuse = [r for r in rows if r["job_id"] == rows[0]["job_id"]]
        cur.execute("select count(*) as n from criteria where job_id = %s and (drafted_by = 'person' or edited)",
                    (job_id,))
        if cur.fetchone()["n"]:
            raise Stop("criteria_already_set")
    if reuse:
        _write_criteria(c, job_id, work["id"], h, reuse, reused=True, usage_id=None)
        return
    try:
        if jt["source_text"] is None:
            input_too_large(c, "draft", job_id)
        text, _ = patterns.clean_job_text(jt["source_text"])
        if not text.strip():
            raise Stop("no_text_to_read")
        req = calls.draft_request(text, tl.prompt_block())
        res = ai_call(c, "draft", req, job_id=job_id, tag_list_version=tl.version)
    except Stop as e:
        if not e.retry:
            with tx(c) as cur:
                _finish_draft(cur, job_id, work["id"], h, "failed")
        raise
    _write_criteria(c, job_id, work["id"], h, parse_draft(res.reply.get("criteria") or [], tl), reused=False,
                    usage_id=res.usage_id)


def parse_draft(criteria: list[dict], tl) -> list[dict]:
    """The draft reply's criteria as rows: tags mapped, levels cleaned, at most 8 must-haves (code's cap; the
    prompt asks for 5 at most). A years must-have under 1 year (a number of months) becomes a nice-to-have."""
    out = []
    for cr in criteria:
        tag = tl.map_tag(cr.get("tag", ""))
        if not tag:
            continue
        kind = cr.get("kind") if cr.get("kind") in ("skill", "years", "certificate", "language", "field") else "skill"
        level = str(cr.get("level") or "").strip()
        must = bool(cr.get("must"))
        if kind == "years":
            m = re.search(r"\d+", level)
            level = m.group(0) if m else "1"
            if int(level) < 1:  # months, not years: never a years must-have
                level, must = "1", False
        elif kind == "language":
            level = level.lower() if level.lower() in LANG else "working"
        else:
            level = ""
        any_of = [t for t in (tl.map_tag(x) for x in cr.get("any_of") or []) if t and t != tag][:5]
        line = re.sub(r"\s+", " ", cr.get("text") or "").strip()[:90] or tag
        out.append({"must": must, "kind": kind, "tag": tag, "any_of": any_of, "level": level,
                    "text": line, "ai_draft": cr})
    musts = 0
    for o in out:  # code enforces at most 8 must-haves: the extra become nice-to-haves
        if o["must"]:
            musts += 1
            o["must"] = musts <= 8
    return out


def _finish_draft(cur, job_id: str, work_id: int, text_hash: str | None, state: str) -> bool:
    """Apply a result only while its input is current and its criteria are still open."""
    cur.execute("""update job_texts set criteria_state = %s
                   where job_id = %s and source_text_hash is not distinct from %s and pending_file_id is null
                     and (draft_work_id is null or draft_work_id = %s) and criteria_state = 'drafting'
                   returning job_id""", (state, job_id, text_hash, work_id))
    return cur.fetchone() is not None


def _write_criteria(c: str, job_id: str, work_id: int, text_hash: str | None, rows: list[dict], reused: bool,
                    usage_id: str | None) -> None:
    with tx(c) as cur:
        if not _finish_draft(cur, job_id, work_id, text_hash, "drafted"):
            return
        cur.execute("delete from criteria where job_id = %s and drafted_by = 'ai' and not edited", (job_id,))
        for i, r in enumerate(rows, 1):
            cur.execute("""insert into criteria (client_id, job_id, position, must, kind, tag, any_of, level, text,
                               drafted_by, edited, ai_draft) values (%s, %s, %s, %s, %s, %s, %s, %s, %s, 'ai', false,
                               %s::jsonb)""",
                        (c, job_id, i, r["must"], r["kind"], r["tag"], list(r.get("any_of") or []), r["level"],
                         r["text"], json.dumps(r.get("ai_draft"))))
        event(cur, "criteria.drafted", {"count": len(rows), "must_count": sum(1 for r in rows if r["must"]),
                                        "reused": reused, "usage_id": usage_id}, job_id=job_id)


# ---------------------------------------------------------------- ai_judge
def pick_lines(lines: list[tuple[str, str]], roles: list[dict], open_crit: list[dict], tl: TagList
               ) -> list[tuple[str, str]]:
    """Lines holding a spelling of an open criterion's tag, plus every role header line; fewer than 5 matched:
    every role line too (AI contract 4.3)."""
    pats = []
    for cr in open_crit:
        for t in [cr["tag"], *(cr.get("any_of") or [])]:
            pats += tl.spellings(t)
    matched = {i for i, t in lines if any(p.search(t) for p in pats)}
    heads = {r["lines"][0] for r in roles if r.get("lines")}
    pick = matched | heads
    if len(matched) < 5:
        for r in roles:
            pick |= set(r.get("lines") or [])
    return [(i, t) for i, t in lines if i in pick]


def judge_evidence(reply: dict, sent: dict[str, str]) -> tuple[str, list[str], set[str]]:
    cited = reply.get("lines") or []
    instructions = {i for i in cited if i in sent and patterns.is_instruction(sent[i])}
    lines = [i for i in cited if i in sent and i not in instructions][:3]
    verdict = reply.get("result")
    if verdict not in ("met", "partly", "not_found") or not lines:
        return "not_found", [], instructions
    return verdict, lines, instructions


def handle_judge(work: dict) -> None:
    c = str(work["client_id"])
    p = work.get("payload") or {}
    cv_id, job_id, run_id = p.get("cv_id"), p.get("job_id"), p.get("run_id") or work.get("run_id")
    if not cv_id or not job_id:
        raise Stop("bad_payload")
    with tx(c) as cur:
        inp = scoring.load(cur, cv_id, job_id)
        cur.execute("select person_id::text, masking_version from cv_masked where cv_id = %s", (cv_id,))
        m = cur.fetchone()
        if not m:
            raise Stop("identity_not_hidden")
        lines = masked_lines(cur, cv_id)
        if lines is None:
            event(cur, "ai.call_blocked", {"reason": "input_too_large", "purpose": calls.PURPOSE["judge"]},
                  job_id=job_id, run_id=run_id)
    if lines is None:
        _after(c, "judge", cv_id, job_id, run_id, "rules-only:needs_person")
        return
    tl = inp["tl"]
    result = scoring.score(inp["criteria"], inp["roles"], inp["facts"], tl, inp["read_tags"], inp["nice_half"])
    open_ids = set(result["open"])
    open_crit = [cr for cr in inp["criteria"] if cr["id"] in open_ids]
    if not open_crit:  # every criterion has a stored answer: 0 calls
        previous = p.get("prior_fallback")
        _after(c, "judge", cv_id, job_id, run_id, "rules-only:" + previous if previous else "nothing-open")
        return
    if not lines:
        _after(c, "judge", cv_id, job_id, run_id, "rules-only:no_evidence")
        return
    picked = pick_lines(lines, inp["roles"], open_crit, tl)
    ask = [{"id": f"c{n}", "kind": cr["kind"], "tag": cr["tag"], "text": cr["text"],
            "names": (tl.tags.get(cr["tag"]) or {}).get("names") or [cr["tag"].removeprefix("new:")]}
           for n, cr in enumerate(open_crit, 1)]
    by_ask = {a["id"]: cr for a, cr in zip(ask, open_crit)}
    req = calls.judge_request(ask, picked)
    try:
        res = ai_call(c, "judge", req, person_id=m["person_id"], cv_id=cv_id, job_id=job_id, run_id=run_id,
                      tag_list_version=tl.version, masking_version=m["masking_version"])
    except Fallback as fb:  # no judge: the open criteria stay "not checked" and the band says a person must look
        _after(c, "judge", cv_id, job_id, run_id, "rules-only:" + fb.mode)
        return
    sent = dict(picked)
    flagged: set[str] = set()
    with tx(c) as cur:
        for r in res.reply.get("results") or []:
            cr = by_ask.get(r.get("id"))
            if not cr:
                continue
            judged, ls, instructions = judge_evidence(r, sent)
            flagged.update(instructions)
            kind = cr["kind"] if cr["kind"] != "years" else "skill"
            cur.execute("delete from facts where cv_id = %s and tag = %s and source = 'judge'", (cv_id, cr["tag"]))
            cur.execute("""insert into facts (client_id, person_id, cv_id, kind, tag, status, judged, level, lines,
                               source, asked_at_tag_list_version, call_id, prompt_version, model, tag_list_version,
                               masking_version, flagged)
                           values (%s, %s, %s, %s, %s, %s, %s, '', %s, 'judge', %s, %s, %s, %s, %s, %s, %s)""",
                        (c, m["person_id"], cv_id, kind, cr["tag"], "not_found" if judged == "not_found" else "found",
                         judged, ls, tl.version, res.call_key, calls.PROMPT["judge"], res.model, tl.version,
                         m["masking_version"], len(ls) != len(r.get("lines") or [])))
        if flagged:
            cur.execute("""update cv_reads
                              set card = jsonb_set(card, '{flagged}', 'true'),
                                  instruction_lines = array(
                                    select distinct unnest(instruction_lines || %s::text[]))
                            where cv_id = %s""", (sorted(flagged), cv_id))
            event(cur, "cv.instruction_flagged", {"lines": len(flagged), "by": "pattern"},
                  job_id=job_id, run_id=run_id, item_no=p.get("item_no"))
    _after(c, "judge", cv_id, job_id, run_id, res.call_key, judge_called=not res.reused)


def handle_eval(work: dict) -> None:
    """One round of the AI check over the client's golden pairs (api: POST /api/ai-check/rounds).

    ai_eval  {"pairs", "started_by"}   for each pair: the expected band, the band the product gave the same CV on the
    same job text (db function eval_collect), same or not. Stores the round (keep.eval_runs, with the client and the
    mode the stack runs in) and one result per pair (keep.eval_results), then one eval.run_stored event. It makes no
    new AI call: it measures what the product stored, so it costs $0 (a new read or fit is a priced, deliberate act).
    A round holds no CV text and no name: bands and counts."""
    c = str(work["client_id"])
    with tx(c) as cur:
        cur.execute("select pg_advisory_xact_lock(hashtextextended('eval:' || %s, 0))", (c,))
        cur.execute("select pair_id::text, person_id::text, expected, got, hidden, model from eval_collect()")
        rows = cur.fetchall()
        if not rows:
            raise Stop("no_golden_set")
        order = {b: i for i, b in enumerate(("strong", "good", "partial", "low"))}
        same = [r["got"] is not None and r["got"] == r["expected"] for r in rows]
        near = [r["got"] is not None and abs(order[r["got"]] - order[r["expected"]]) <= 1 for r in rows]
        hid = [r["hidden"] for r in rows]
        models = [r["model"] for r in rows if r["model"]]
        model = max(set(models), key=models.count) if models else calls.MODEL
        mode = "real" if client.mode() == "real" else "mock"
        cur.execute("select coalesce(max(round), 0) + 1 as n from keep.eval_runs")
        rnd = cur.fetchone()["n"]
        cur.execute("select coalesce(max(list_version), 1) as v from skill_tags")
        tlv = cur.fetchone()["v"]
        cur.execute("""insert into keep.eval_runs (client_id, round, what_changed, prompt_version, model, tag_list_version,
                           pairs, same_band, within_one, verdicts_total, verdicts_same, hidden_total, hidden_kept,
                           cost_usd, mode)
                       values (%s, %s, %s, %s, %s, %s, %s, %s, %s, null, null, %s, %s, 0, %s) returning id""",
                    (c, rnd, "A check started by a user, over the stored reading of each golden pair",
                     calls.PROMPT["read"], model, tlv, len(rows), sum(same), sum(near), sum(hid),
                     sum(1 for h, s_ in zip(hid, same) if h and s_), mode))
        run_id = cur.fetchone()["id"]
        for r, s_ in zip(rows, same):
            cur.execute("""insert into keep.eval_results (client_id, eval_run_id, golden_pair_id, person_id, band, verdicts)
                           values (%s, %s, %s, %s, %s, %s::jsonb)""",
                        (c, run_id, r["pair_id"], r["person_id"], r["got"],
                         json.dumps({"expected": r["expected"], "same": s_})))
        event(cur, "eval.run_stored", {"round": rnd, "pairs": len(rows), "same_band": sum(same),
                                       "within_one": sum(near), "cost_usd": 0})


KINDS = {"ai_read": handle_read, "ai_draft": handle_draft, "ai_judge": handle_judge, "ai_eval": handle_eval}


def now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")
