"""Jobs and criteria (DONE@d995f05 step 1; api.md "Jobs and criteria").

make_job, attach_file, patch_job, put_criteria, confirm_job, rescreen. Each runs in the caller's r_user transaction.
"""

from __future__ import annotations

import json
import re

import psycopg

from app.core import jobtext, modules, queue, words
from app.core.errors import NOT_FOUND, Refused, blocked, uid
from app.core.module_api import OutsideDown
from app.core.runstate import event

KINDS = ("skill", "years", "certificate", "language", "field")
LEVELS = ("junior", "mid", "senior", "lead", "manager")
MUSTS_MAX = 8
TITLE_MAX = 80  # the AI contract stores a title of 80 characters at most (.agents/docs/ai/ai-contract.md)
REF_MAX = 80


def _bad(msg: str, field: str | None = None) -> Refused:
    return Refused(422, "bad_request", msg, field)


def outside_down(cur, e: OutsideDown) -> Refused:
    return Refused(
        503, "outside_system_down", f"{modules.connector_label(cur, e.system)} is not answering. Try again in a minute."
    )


def _check(cur, facts, name: str, payload: dict, allowed=(), confirmed: bool = False) -> tuple[dict, list[dict]]:
    """The modules' check. -> (values they filled, the questions the person said "continue anyway" to). A question
    with no `confirmed: true` stops the action with 409 confirm_needed and nothing is written (api.md section 7)."""
    try:
        msgs, values, field, asks = modules.check(cur, facts, name, payload, allowed)
    except OutsideDown as e:
        raise outside_down(cur, e)
    if msgs:
        raise Refused(422, "bad_request", msgs[0], field)
    if asks and not confirmed:
        a = asks[0]
        raise Refused(409, "confirm_needed", a["message"], a["field"], {"module": a["module"], "reason": a["reason"]})
    return values, asks


def _confirmed(cur, asks: list[dict], action: str, job_id: str) -> None:
    """One event for each question answered "continue anyway": it names the person (the event's actor)."""
    for a in asks:
        event(cur, "module.confirmed", {"module": a["module"], "reason": a["reason"], "action": action}, job_id=job_id)


def _job_ref(cur) -> dict:
    """The client's setting job_ref ({label, required}); {} when the client keeps no such id."""
    cur.execute("select value from settings where key = 'job_ref'")
    row = cur.fetchone()
    return row["value"] if row and isinstance(row["value"], dict) else {}


def _title(value) -> str:
    t = re.sub(r"\s+", " ", str(value or "")).strip()
    if not t:
        raise _bad("Title is missing. Type the job's title.", "title")
    if len(t) > TITLE_MAX:
        raise _bad(f"Title is over {TITLE_MAX} characters. Shorten it.", "title")
    return t


def _job(cur, job_id: str, lock: bool = False) -> dict:
    cur.execute(
        "select j.*, t.criteria_state from jobs j left join job_texts t on t.job_id = j.id where j.id = %s"
        + (" for update of j" if lock else ""),
        (uid(job_id),),
    )
    row = cur.fetchone()
    if not row:
        blocked(cur, "job", job_id)
        raise NOT_FOUND
    return row


def _names(cur) -> list[str]:
    cur.execute("select name from clients")
    names = [r["name"] for r in cur.fetchall()]
    cur.execute("select name from units")
    return names + [r["name"] for r in cur.fetchall()]


def _drafts_this_hour(cur) -> int:
    cur.execute(
        "select count(*) as n from events where name = 'job.made' and at > now() - interval '1 hour'"
        " and details->>'made_from' <> 'template'"
    )
    return cur.fetchone()["n"]


def _limits(cur) -> dict:
    cur.execute("select value from settings where key = 'upload_limits'")
    return (cur.fetchone() or {}).get("value") or {}


def make_job(cur, facts: dict, body: dict) -> str:
    made_from = body.get("made_from")
    if made_from not in ("template", "text", "file"):
        raise _bad("Pick how to make the job: from a saved job, pasted text or a file.", "made_from")
    unit_id = body.get("unit_id")
    if not unit_id or str(unit_id) not in [str(u) for u in facts.get("unit_ids") or []]:
        raise _bad(f"Pick the {words.any_unit(cur)} this job belongs to.", "unit_id")
    lim = _limits(cur)
    text, tpl = None, None
    if made_from == "text":
        raw = body.get("text") or ""
        if len(raw) > int(lim.get("job_text_chars_max") or jobtext.TEXT_MAX):
            raise Refused(
                422, "text_too_long", "The job text is over 20,000 characters. Shorten it and try again.", "text"
            )
        text, _ = jobtext.clean(raw, _names(cur))
        if len(text.strip()) < 20:
            raise _bad("The job text is too short. Paste the whole job description.", "text")
    if made_from != "template" and _drafts_this_hour(cur) >= int(lim.get("drafts_per_hour") or 30):
        raise Refused(429, "slow_down", "Too many new jobs this hour. Wait a few minutes and try again.")
    if made_from == "template":
        cur.execute("select * from jobs where id = %s and is_template", (uid(body.get("template_id")),))
        tpl = cur.fetchone()
        if not tpl:
            raise _bad("Saved job is missing. Pick one from the list.", "template_id")
    # The job's id in the client's own system.
    ref = str(body.get("external_ref") or "").strip() or None
    rule = _job_ref(cur)
    if ref and len(ref) > REF_MAX:
        raise _bad(f"{rule.get('label') or 'The reference'} is over {REF_MAX} characters. Shorten it.", "external_ref")
    # The modules look first: one that asks about a missing reference turns the refusal into a question, and
    # "continue anyway" (confirmed: true) goes on. With no module asking, a required reference is refused.
    values, answered = _check(
        cur,
        facts,
        "job.make",
        {"external_ref": ref, "unit_id": str(unit_id), "made_from": made_from},
        allowed=("pay_band", "external_ref"),
        confirmed=body.get("confirmed") is True,
    )
    if rule.get("required") and not ref and not answered:
        raise _bad(f"{rule.get('label') or 'The reference'} is missing. Pick one from the list.", "external_ref")
    pay_band = values.get("pay_band") or body.get("pay_band") or (tpl or {}).get("pay_band")
    if not pay_band:
        # Nothing named a band (no module, no form field, no saved job): the maker's own band, the highest at or under
        # their rank (as the session reads it), never the lowest, which every rank of the unit would see. A client with
        # no ladder stores none.
        cur.execute(
            "select code from pay_bands where rank <= %s order by rank desc limit 1", (facts.get("pay_rank") or 0,)
        )
        pay_band = (cur.fetchone() or {}).get("code")
    # A title the person typed is refused when too long; one taken from the pasted text is cut to fit.
    title = (
        _title(body["title"])
        if body.get("title")
        else ((tpl or {}).get("title") or (jobtext.title_of(text) if text else "") or "New job")[:TITLE_MAX]
    )
    level = body.get("level") or (tpl or {}).get("level")
    try:
        cur.execute("savepoint mk")
        cur.execute(
            """insert into jobs (client_id, unit_id, external_ref, title, level, place, pay_band, made_from,
                                 template_id, status, nice_half, made_by)
               values (%s, %s, %s, %s, %s, %s, %s, %s, %s, 'draft', coalesce(%s, 0.5), %s) returning id""",
            (
                facts["client_id"],
                unit_id,
                values.get("external_ref") or ref,
                title,
                level,
                body.get("place") or (tpl or {}).get("place"),
                pay_band,
                made_from,
                (tpl or {}).get("id"),
                (tpl or {}).get("nice_half"),
                facts["user_id"],
            ),
        )
        job_id = str(cur.fetchone()["id"])
        cur.execute("release savepoint mk")
    except psycopg.errors.CheckViolation:
        cur.execute("rollback to savepoint mk")
        raise _bad("Pay band is missing. Pick the pay band for this job.", "pay_band")
    except psycopg.errors.ForeignKeyViolation:
        cur.execute("rollback to savepoint mk")
        raise _bad(f"Pick the {words.any_unit(cur)} this job belongs to.", "unit_id")
    state = {"template": "drafted", "text": "drafting", "file": "none"}[made_from]
    if tpl:
        cur.execute("select source_text, source_text_hash from job_texts where job_id = %s", (tpl["id"],))
        t = cur.fetchone() or {}
        src, h = t.get("source_text") or "", t.get("source_text_hash")
    else:
        src, h = text or "", jobtext.text_hash(text) if text else None
    cur.execute(
        "insert into job_texts (job_id, client_id, source_text, source_text_hash, criteria_state)"
        " values (%s, %s, %s, %s, %s)",
        (job_id, facts["client_id"], src, h, state),
    )
    if tpl:
        cur.execute(
            """insert into criteria (client_id, job_id, position, must, kind, tag, any_of, level, text, drafted_by,
                                     edited, ai_draft)
               select client_id, %s, position, must, kind, tag, any_of, level, text, drafted_by, false, ai_draft
               from criteria where job_id = %s order by position""",
            (job_id, tpl["id"]),
        )
    event(cur, "job.made", {"made_from": made_from}, job_id=job_id)
    _confirmed(cur, answered, "job.make", job_id)
    modules.emit(cur, facts, "job.made", {"job_id": job_id, "details": {"made_from": made_from}})
    if made_from == "text":
        queue.add_draft(cur, job_id, f"ai_draft:{job_id}")
    return job_id


def attach_file(cur, facts: dict, job_id: str, file_id: str) -> None:
    """Queue extraction of this attachment and replace any earlier pending upload for the job."""
    job = _job(cur, job_id, lock=True)
    if job["status"] != "draft":
        raise Refused(
            409, "job_locked", "This job is confirmed, so its criteria are fixed. Make a new job to change them."
        )
    cur.execute("update job_texts set criteria_state = 'drafting', pending_file_id = %s where job_id = %s",
                (file_id, job["id"]))
    queue.add(cur, "job_file", f"job_file:{job['id']}:{file_id}", {"job_id": str(job["id"]), "file_id": file_id})


PATCH_FIELDS = ("description", "title", "level", "place", "nice_half")


def patch_job(cur, facts: dict, job_id: str, body: dict) -> None:
    job = _job(cur, job_id, lock=True)
    if job["status"] != "draft":
        # `field`: the one field the request tried to change, so the form puts the text beside it
        asked = [k for k in PATCH_FIELDS if k in body]
        raise Refused(
            409,
            "job_locked",
            "This job is confirmed, so its criteria are fixed. Make a new job to change them.",
            "description" if "description" in body else asked[0] if len(asked) == 1 else None,
        )
    if "description" in body:
        # The full text the job was made from. Cleaned like a pasted job text before it is stored (pay and contact
        # lines dropped, the client's names replaced). The criteria are not drafted again, so the hash of the text
        # they were drafted from stays: a later job with the old text still reuses them, one with the new text does not.
        raw = body["description"]
        if not isinstance(raw, str):
            raise _bad("Description is in the wrong form. Type the job text.", "description")
        if len(raw) > int(_limits(cur).get("job_text_chars_max") or jobtext.TEXT_MAX):
            raise Refused(
                422, "text_too_long", "The job text is over 20,000 characters. Shorten it and try again.", "description"
            )
        text, _ = jobtext.clean(raw, _names(cur))
        cur.execute(
            """insert into job_texts (job_id, client_id, source_text) values (%s, %s, %s)
                       on conflict (job_id) do update set source_text = excluded.source_text""",
            (job["id"], job["client_id"], text),
        )
    sets, args = [], []
    if "title" in body:
        sets.append("title = %s"), args.append(_title(body["title"]))
    if "level" in body:
        sets.append("level = %s"), args.append(str(body["level"] or "")[:40] or None)
    if "place" in body:
        sets.append("place = %s"), args.append(str(body["place"] or "")[:120] or None)
    if "nice_half" in body:
        try:
            nh = float(body["nice_half"])
        except (TypeError, ValueError):
            raise _bad("Nice-to-have share is missing or in the wrong form.", "nice_half")
        if not 0 <= nh <= 1:
            raise _bad("Nice-to-have share must be between 0 and 1.", "nice_half")
        sets.append("nice_half = %s"), args.append(nh)
    if sets:
        cur.execute(f"update jobs set {', '.join(sets)} where id = %s", (*args, job["id"]))


def _criterion(c: dict, pos: int) -> dict:
    if not isinstance(c, dict):
        raise _bad("Criteria are in the wrong form. Reload the page and try again.")
    text = re.sub(r"\s+", " ", str(c.get("text") or "")).strip()
    if not text:
        raise _bad(f"Criterion {pos} has no text. Write one line or remove it.")
    if len(text) > 90:
        raise _bad(f"Criterion {pos} is over 90 characters. Shorten it.")
    kind = c.get("kind") or "skill"
    if kind not in KINDS:
        raise _bad(f"Criterion {pos} has a kind that is not known.")
    tag = str(c.get("tag") or "").strip()[:80] or "new:" + text.lower()[:40]
    any_of = [str(x)[:80] for x in (c.get("any_of") or []) if x][:5]
    level = str(c.get("level") if c.get("level") is not None else "").strip()[:20]
    if kind == "years" and not re.fullmatch(r"\d{1,2}", level or ""):
        raise _bad(f"Criterion {pos} needs the number of years.")
    return {
        "id": c.get("id"),
        "must": bool(c.get("must")),
        "kind": kind,
        "tag": tag,
        "any_of": any_of,
        "level": level,
        "text": text,
    }


def put_criteria(cur, facts: dict, job_id: str, body: dict) -> None:
    job = _job(cur, job_id, lock=True)
    if job["status"] != "draft":
        raise Refused(
            409, "job_locked", "This job is confirmed, so its criteria are fixed. Make a new job to change them."
        )
    rows = body.get("criteria")
    if not isinstance(rows, list) or len(rows) > 40:
        raise _bad("Criteria are missing or in the wrong form. Reload the page and try again.")
    new = [_criterion(c, i) for i, c in enumerate(rows, 1)]
    # Lock the same input row that extraction and AI drafting claim before writing criteria.
    cur.execute("update job_texts set pending_file_id = null, criteria_state = %s where job_id = %s",
                ("drafted" if new else "none", job["id"]))
    cur.execute(
        "select id::text, must, kind, tag, any_of, level, text, drafted_by, edited, ai_draft from criteria"
        " where job_id = %s",
        (job["id"],),
    )
    old = {r["id"]: r for r in cur.fetchall()}
    cur.execute("delete from criteria where job_id = %s", (job["id"],))
    for i, c in enumerate(new, 1):
        o = old.get(str(c["id"])) if c["id"] else None
        changed = bool(o) and any(o[k] != c[k] for k in ("must", "kind", "tag", "any_of", "level", "text"))
        by = o["drafted_by"] if o else "person"
        cur.execute(
            """insert into criteria (client_id, job_id, position, must, kind, tag, any_of, level, text, drafted_by,
                                     edited, ai_draft) values (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s::jsonb)""",
            (
                facts["client_id"],
                job["id"],
                i,
                c["must"],
                c["kind"],
                c["tag"],
                c["any_of"],
                c["level"],
                c["text"],
                by,
                bool(o and (o["edited"] or changed)),
                json.dumps(o["ai_draft"]) if o and o["ai_draft"] else None,
            ),
        )


def confirm_job(cur, facts: dict, job_id: str, confirmed: bool = False) -> None:
    job = _job(cur, job_id, lock=True)
    if job["status"] != "draft":
        raise Refused(
            409, "job_locked", "This job is confirmed, so its criteria are fixed. Make a new job to change them."
        )
    cur.execute("select pending_file_id, criteria_state from job_texts where job_id = %s for update", (job["id"],))
    draft = cur.fetchone()
    if draft and (draft["pending_file_id"] or draft["criteria_state"] == "drafting"):
        raise Refused(409, "criteria_pending", "The criteria are being drafted. Wait for the draft or save your own criteria.")
    cur.execute(
        "select count(*) as n, count(*) filter (where must) as musts, count(*) filter (where edited) as edited"
        " from criteria where job_id = %s",
        (job["id"],),
    )
    c = cur.fetchone()
    if not c["n"]:
        raise _bad("Criteria are missing. Add at least one and try again.")
    if c["musts"] > MUSTS_MAX:
        raise Refused(422, "too_many_musts", "A job can have 8 must-haves at most. Move one to nice-to-have.")
    values, answered = _check(
        cur,
        facts,
        "job.confirm",
        {"job_id": str(job["id"]), "external_ref": job["external_ref"], "unit_id": str(job["unit_id"])},
        allowed=("pay_band",),
        confirmed=confirmed,
    )
    cur.execute(
        """update jobs set status = 'confirmed', confirmed_by = %s, confirmed_role = %s, confirmed_at = now(),
                       pay_band = coalesce(%s, pay_band) where id = %s""",
        (facts["user_id"], facts["role"], values.get("pay_band"), job["id"]),
    )
    details = {"count": c["n"], "must_count": c["musts"], "edited_count": c["edited"]}
    event(cur, "criteria.confirmed", details, job_id=str(job["id"]))
    _confirmed(cur, answered, "job.confirm", str(job["id"]))
    modules.emit(cur, facts, "criteria.confirmed", {"job_id": str(job["id"]), "details": details})


def rescreen(cur, facts: dict, job_id: str) -> str:
    """Repeat the job using stored AI evidence; fallback results retry the missing AI step."""
    job = _job(cur, job_id)
    if job["status"] != "confirmed":
        raise Refused(
            409, "criteria_not_confirmed", "Screening starts after the criteria are confirmed. Confirm them first."
        )
    cur.execute("select count(*) as n from applications where job_id = %s", (job["id"],))
    n = cur.fetchone()["n"]
    cur.execute(
        """insert into runs (client_id, kind, job_id, unit_id, stage, made_by, by_role, closed_at, total)
                   values (%s, 'rescreen', %s, %s, 'identity_hidden', %s, %s, now(), %s) returning id""",
        (facts["client_id"], job["id"], job["unit_id"], facts["user_id"], facts["role"], n),
    )
    run_id = str(cur.fetchone()["id"])
    event(cur, "run.started", {"kind": "rescreen"}, job_id=str(job["id"]), run_id=run_id)
    queue.add(
        cur, "score", f"rescreen:{run_id}", {"job_id": str(job["id"]), "run_id": run_id, "rescreen": True}, run_id
    )
    return run_id
