"""Operations of background work (system-map.md section 4; api.md slice A). Called by the thin kinds in
app/jobs/screen.py. Each opens its own transaction as r_jobs with the work row's client.

mask_cv(client, cv_id, item_no)        the same person by email or phone (one record, every source kept), then
                                        identity hidden in four layers with no AI call (app/core/mask.py), lines that
                                        look like instructions held back from the AI. No name found: the CV stops with
                                        no_name_found until the recruiter types the name. Then `ai_read` for the AI part.
score_cv(client, payload, key, run_id) the band in code from stored facts (app/ai/scoring.py, AI contract 3.4). A
                                        must-have nobody has answered yet: one `ai_judge` for the AI part, which adds a
                                        `score` again when it is done. Then the application, its verdicts, cv.scored.
                                        A rescreen (no cv_id) fans out one score per CV already on the job.
store_job_text(client, job_id, raw, file_id)    a job file's text, cleaned, then `ai_draft`; None: the draft failed.

No name, email, phone or file name in a log line.
"""

from __future__ import annotations

import hashlib
import json
import logging
import re

from app.core import db, jobtext, mask as M, queue, runstate

log = logging.getLogger("ops.work")
event = runstate.event


class Stop(Exception):
    """A plain, final failure of one work item."""

    def __init__(self, code: str):
        super().__init__(code)
        self.code = code


def _tidy(kind: str, value: str) -> str:
    if kind == "email":
        return value.strip().lower()
    d = re.sub(r"\D", "", value)
    return "0" + d[2:] if d.startswith("84") else d


def _key_hash(salt: str, kind: str, value: str) -> str:
    return hashlib.sha256(f"{salt}:{kind}:{_tidy(kind, value)}".encode()).hexdigest()


# Tables that hold rows of one CV with its person, at the time of the mask step (and after a typed name).
CV_TABLES = ("cv_files", "cv_pages", "cv_text", "person_sources", "mask_spans", "cv_masked", "cv_masked_lines")


def _merge(cur, cv: dict, client: str) -> tuple[str, str | None, dict]:
    """The same person by email or phone: move this CV to the person already held.
    -> (person_id, matched_on, the email and phone read from this CV)."""
    pid = str(cv["person_id"])
    cur.execute("select key_salt from clients where id = %s", (client,))
    salt = (cur.fetchone() or {}).get("key_salt") or client
    cur.execute("select name, email, phone from persons where id = %s", (pid,))
    me = cur.fetchone() or {}
    keys = [(k, _key_hash(salt, k, me[k])) for k in ("email", "phone") if me.get(k) and _tidy(k, me[k])]
    for kind, h in keys:
        cur.execute(
            """select person_id from person_keys where kind = %s and key_hash = %s and not no_merge
                       and person_id <> %s order by created_at limit 1""",
            (kind, h, pid),
        )
        row = cur.fetchone()
        if not row:
            continue
        target = str(row["person_id"])
        cur.execute("update cvs set person_id = %s where id = %s", (target, cv["id"]))
        for t in CV_TABLES:
            cur.execute(f"update {t} set person_id = %s where cv_id = %s", (target, cv["id"]))
        cur.execute("select count(*) as n from cvs where person_id = %s", (pid,))
        if cur.fetchone()["n"] == 0:
            cur.execute("delete from persons where id = %s", (pid,))
        return target, kind, me
    for kind, h in keys:
        cur.execute(
            """insert into person_keys (client_id, person_id, kind, key_hash) values (%s, %s, %s, %s)
                       on conflict (person_id, kind, key_hash) do nothing""",
            (client, pid, kind, h),
        )
    return pid, None, me


def mask_cv(client: str, cv_id: str, item_no: int | None) -> None:
    with db.tx("r_jobs", client_id=client) as cur:
        cur.execute(
            "select c.*, r.job_id from cvs c left join runs r on r.id = c.run_id where c.id = %s for update of c",
            (cv_id,),
        )
        cv = cur.fetchone()
        if not cv or cv["state"] not in ("read", "failed"):
            return
        if cv["state"] == "failed" and cv["fail_code"] != "no_name_found":
            return
        rid, job_id = cv["run_id"], cv["job_id"]
        if rid:
            cur.execute("select status from runs where id = %s", (rid,))
            if (cur.fetchone() or {}).get("status") == "stopped":
                return
        person_id, matched, own = _merge(cur, cv, client)
        if matched:
            cur.execute("select count(*) as n from person_sources where person_id = %s", (person_id,))
            event(
                cur,
                "person.merged",
                {"matched_on": matched, "sources": cur.fetchone()["n"]},
                job_id=job_id,
                run_id=rid,
                item_no=item_no,
                stage="identity_hidden",
            )
        cur.execute("select page, status from cv_pages where cv_id = %s order by page", (cv_id,))
        pages = [{"page": r["page"], "status": r["status"], "lines": []} for r in cur.fetchall()]
        by_page = {pg["page"]: pg for pg in pages}
        cur.execute("select page, line, text from cv_text where cv_id = %s order by page, line", (cv_id,))
        for r in cur.fetchall():
            by_page.setdefault(r["page"], {"page": r["page"], "lines": []})["lines"].append(r["text"])
        cur.execute("select name, email, phone from persons where id = %s", (person_id,))
        held = cur.fetchone() or {}
        # The person's own stored email and phone (this CV's and, after a merge, the held person's) are hidden as
        # exact values, whatever their format, and the last scan fails if one is left (gate 3, fix now 1).
        values = {k: [v for v in (held.get(k), own.get(k)) if v] for k in ("email", "phone")}
        m = M.mask_cv(
            sorted(by_page.values(), key=lambda x: x["page"]),
            [n for n in (held.get("name"), own.get("name")) if n],
            known_values=values,
        )
        for t in ("mask_spans", "cv_masked_lines", "cv_masked"):
            cur.execute(f"delete from {t} where cv_id = %s", (cv_id,))
        if not m["name"]:
            cur.execute(
                "insert into cv_masked (cv_id, client_id, person_id, masking_version, scan_ok, counts)"
                " values (%s, %s, %s, %s, false, %s::jsonb)",
                (cv_id, client, person_id, M.VERSION, json.dumps(m["counts"])),
            )
            cur.execute("update cvs set state = 'failed', fail_code = 'no_name_found' where id = %s", (cv_id,))
            cur.execute(
                "update run_items set outcome = 'failed', fail_code = 'no_name_found' where cv_id = %s and run_id = %s",
                (cv_id, rid),
            )
            event(
                cur,
                "cv.failed",
                {"fail_code": "no_name_found"},
                job_id=job_id,
                run_id=rid,
                item_no=item_no,
                subject_key=str(cv["event_key"]),
                stage="identity_hidden",
            )
            if rid:
                runstate.advance(cur, rid)
            return
        cur.execute(
            "update persons set name = coalesce(name, %s), provisional = false where id = %s",
            (m["name"][:200], person_id),
        )
        for s in m["spans"]:
            cur.execute(
                """insert into mask_spans (cv_id, page, line, start, len, client_id, person_id, kind, found_by,
                               masking_version) values (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)""",
                (
                    cv_id,
                    s["page"],
                    s["line"],
                    s["start"],
                    s["len"],
                    client,
                    person_id,
                    s["kind"],
                    s["found_by"],
                    M.VERSION,
                ),
            )
        for ln in m["lines"]:
            cur.execute(
                """insert into cv_masked_lines (cv_id, page, line, client_id, person_id, line_id, text, held_back, ai_visible)
                           values (%s, %s, %s, %s, %s, %s, %s, %s, %s)""",
                (
                    cv_id,
                    ln["page"],
                    ln["line"],
                    client,
                    person_id,
                    ln["line_id"],
                    ln["text"],
                    ln["held_back"],
                    ln["ai_visible"],
                ),
            )
        text_hash = hashlib.sha256("\n".join(ln["text"] for ln in m["lines"]).encode()).hexdigest()
        cur.execute(
            """insert into cv_masked (cv_id, client_id, person_id, masking_version, text_hash, scan_ok, counts)
                       values (%s, %s, %s, %s, %s, %s, %s::jsonb)""",
            (cv_id, client, person_id, M.VERSION, text_hash, m["scan_ok"], json.dumps(m["counts"])),
        )
        if not m["scan_ok"]:
            cur.execute("update cvs set state = 'failed', fail_code = 'identity_scan_failed' where id = %s", (cv_id,))
            cur.execute(
                "update run_items set outcome = 'failed', fail_code = 'identity_scan_failed' where cv_id = %s"
                " and run_id = %s",
                (cv_id, rid),
            )
            event(
                cur,
                "cv.failed",
                {"fail_code": "identity_scan_failed"},
                job_id=job_id,
                run_id=rid,
                item_no=item_no,
                subject_key=str(cv["event_key"]),
                stage="identity_hidden",
            )
            if rid:
                runstate.advance(cur, rid)
            return
        cur.execute("update cvs set state = 'identity_hidden', fail_code = null where id = %s", (cv_id,))
        cur.execute(
            "update run_items set stage = 'identity_hidden', outcome = null, fail_code = null"
            " where cv_id = %s and run_id = %s",
            (cv_id, rid),
        )
        event(
            cur,
            "cv.identity_hidden",
            {**m["counts"], "held_back": m["held_back"], "masking_version": M.VERSION, "scan_ok": True},
            job_id=job_id,
            run_id=rid,
            item_no=item_no,
            subject_key=str(cv["event_key"]),
            stage="identity_hidden",
        )
        if m["held_back"]:
            event(
                cur,
                "cv.instruction_flagged",
                {"lines": m["held_back"], "by": "pattern"},
                job_id=job_id,
                run_id=rid,
                item_no=item_no,
                subject_key=str(cv["event_key"]),
                stage="identity_hidden",
            )
        payload = {
            "cv_id": str(cv_id),
            **({"run_id": str(rid)} if rid else {}),
            **({"job_id": str(job_id)} if job_id else {}),
            **({"item_no": item_no} if item_no else {}),
        }
        queue.add(cur, "ai_read", f"ai_read:{cv_id}", payload, str(rid) if rid else None)
        if rid:
            runstate.advance(cur, rid)


# ---------------------------------------------------------------- score
def score_cv(client: str, p: dict, key: str, run_id: str | None) -> None:
    from app.ai import scoring  # the AI part's rule, in code (AI contract 3.4)

    job_id, rid = p["job_id"], p.get("run_id") or run_id
    if not p.get("cv_id"):
        if p.get("rescreen"):
            _fan_out(client, job_id, rid)
        return
    cv_id = p["cv_id"]
    # A key with a suffix comes after a judge call (app/ai/work.py _after) or from a rescreen: never judge again.
    judged = str(key or "").count(":") >= 3 or bool(p.get("rescreen"))
    with db.tx("r_jobs", client_id=client) as cur:
        cur.execute("select status from jobs where id = %s", (job_id,))
        job = cur.fetchone()
        cur.execute("select person_id, event_key, state from cvs where id = %s", (cv_id,))
        cv = cur.fetchone()
        if not job or not cv:
            return
        if job["status"] != "confirmed":
            raise Stop("criteria_not_confirmed")
        inp = scoring.load(cur, cv_id, job_id)
        res = scoring.score(inp["criteria"], inp["roles"], inp["facts"], inp["tl"], inp["read_tags"], inp["nice_half"])
        cur.execute("select model from cv_reads where cv_id = %s", (cv_id,))
        model = (cur.fetchone() or {}).get("model")
        rules_mode = None if model else "no_evidence"
        if model and model.startswith("rules-only:"):
            rules_mode = model.split(":", 1)[1]
        rules_mode = p.get("rules_only") or rules_mode  # the judge step's fallback rides in the payload
        if (
            rules_mode
        ):  # AI off or a demo fault: never a fake AI verdict (the marker rides on applications.rule_version)
            judged = True
        if res["open"] and not judged:
            queue.add(
                cur,
                "ai_judge",
                f"ai_judge:{job_id}:{cv_id}-r{rid}" if rid else f"ai_judge:{job_id}:{cv_id}",
                {"cv_id": str(cv_id), "job_id": str(job_id), **({"run_id": str(rid)} if rid else {})},
                rid,
            )
            return
        app_band, app_rule = res["band"], res["rule_version"]
        order_key = [float(x) for x in res["order_key"] or []]
        missing_musts = res["missing_musts"]
        advisory = None
        ai_status = "completed"
        if rules_mode:
            ai_status = "unavailable" if rules_mode.startswith("provider_") else "skipped"
            if p.get("prior_ai_status"):  # no new judgment was available on a repeat
                ai_status = p["prior_ai_status"]
            if rules_mode not in ("low_confidence", "no_evidence", "needs_person", "unsafe_input"):
                advisory = _keyword_advisory(cur, cv_id, inp)
            app_rule += "+rules_only" if advisory is not None else "+needs_person"
            app_band, order_key, missing_musts = None, None, None
        cur.execute(
            """insert into applications (client_id, job_id, cv_id, person_id, status, band, order_key, missing_musts,
                                         not_checked, rule_version, ai_status, ats_advisory, scored_at)
               values (%s, %s, %s, %s, 'screened', %s, %s, %s, %s, %s, %s, %s::jsonb, now())
               on conflict (job_id, cv_id) do update set band = excluded.band, order_key = excluded.order_key,
                   missing_musts = excluded.missing_musts, not_checked = excluded.not_checked,
                   rule_version = excluded.rule_version, scored_at = excluded.scored_at,
                   ai_status = excluded.ai_status, ats_advisory = excluded.ats_advisory,
                   person_id = excluded.person_id,
                   status = case when applications.status = 'new' then 'screened' else applications.status end
               returning id""",
            (
                client,
                job_id,
                cv_id,
                cv["person_id"],
                app_band,
                order_key,
                missing_musts,
                res["not_checked"],
                app_rule,
                ai_status,
                json.dumps(advisory) if advisory is not None else None,
            ),
        )
        app_id = cur.fetchone()["id"]
        cur.execute("delete from verdicts where application_id = %s", (app_id,))
        for v in res["verdicts"] if not rules_mode or advisory is not None else []:
            if not v.get("id"):
                continue
            cur.execute(
                """insert into verdicts (application_id, criterion_id, client_id, job_id, cv_id, person_id,
                               result, lines, reason, fact_ids, rule_version)
                           values (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s::uuid[], %s)""",
                (
                    app_id,
                    v["id"],
                    client,
                    job_id,
                    cv_id,
                    cv["person_id"],
                    v["result"],
                    v["lines"],
                    v["reason"],
                    [f for f in v.get("fact_ids") or [] if len(str(f)) == 36],
                    res["rule_version"],
                ),
            )
        cur.execute("update cvs set state = 'profiled' where id = %s and state = 'identity_hidden'", (cv_id,))
        item_no = None
        if rid:
            cur.execute(
                "update run_items set stage = 'done', outcome = coalesce(outcome, 'ok') where run_id = %s"
                " and cv_id = %s and (outcome is null or outcome = 'already_held') returning no",
                (rid, cv_id),
            )
            row = cur.fetchone()
            item_no = row["no"] if row else None
        # tokens and cost of this CV's AI calls in this run; reused: a stored reply or a stored read was used
        cur.execute("select * from ai_usage_sum(%s, %s)", (rid, cv_id))
        use = cur.fetchone() or {}
        event(
            cur,
            "cv.scored",
            {
                "band": app_band,
                "model": re.sub(r"[^A-Za-z0-9_.:+-]", "", model or "")[:64] or None,
                "input_tokens": int(use.get("input_tokens") or 0),
                "output_tokens": int(use.get("output_tokens") or 0),
                "cost_usd": round(float(use.get("cost_usd") or 0), 6),
                "reused": (bool(p.get("rescreen")) or bool(use.get("reused"))
                           or (bool(model) and not model.startswith("rules-only:") and not use.get("read_fresh"))),
                "judge_calls": int(bool(p.get("judge_called"))),
                "rule_version": app_rule,
            },
            job_id=job_id,
            run_id=rid,
            item_no=item_no,
            subject_key=str(cv["event_key"]),
            stage="screened",
        )
        if rid:
            runstate.advance(cur, rid)


def _keyword_advisory(cur, cv_id: str, inp: dict):
    from app.ai import patterns
    from app.ai.ats_match import match_profile
    from app.ai.evidence import masked_lines

    cur.execute("""select exists (select 1 from cv_masked_lines where cv_id = %s and held_back)
                         or exists (select 1 from cv_reads where cv_id = %s and cardinality(instruction_lines) > 0)
                         as flagged""", (cv_id, cv_id))
    if cur.fetchone()["flagged"]:
        return None
    lines = masked_lines(cur, cv_id)
    if not lines:
        return None
    evidence = [text for _, text in lines]
    if patterns.layer1_hits("\n".join(evidence), ("email", "phone", "id_number", "link")):
        return None
    terms = []
    for criterion in inp["criteria"]:
        if criterion["must"]:
            tag = criterion["tag"]
            names = (inp["tl"].tags.get(tag) or {}).get("names")
            terms.append(names[0] if names else tag.removeprefix("new:").replace("-", " "))
    result = match_profile(terms, evidence)
    return result if result["coverage_pct"] is not None else None


def _fan_out(client: str, job_id: str, rid: str | None) -> None:
    """Reuse completed AI results and retry the missing read or judgment for fallback results."""
    with db.tx("r_jobs", client_id=client) as cur:
        cur.execute(
            """select a.cv_id, a.rule_version, a.ai_status, r.model from applications a
               left join cv_reads r on r.cv_id = a.cv_id where a.job_id = %s order by a.created_at, a.id""", (job_id,)
        )
        cvs = cur.fetchall()
        for n, row in enumerate(cvs, 1):
            cv_id = str(row["cv_id"])
            cur.execute(
                """insert into run_items (run_id, client_id, no, cv_id, stage) values (%s, %s, %s, %s,
                           'identity_hidden') on conflict (run_id, no) do nothing""",
                (rid, client, n, cv_id),
            )
            payload: dict[str, str | bool] = {"cv_id": cv_id, "job_id": str(job_id), "run_id": str(rid)}
            model = row["model"] or ""
            version = row["rule_version"] or ""
            if model.startswith("rules-only:") and model != "rules-only:no_evidence":
                kind = "ai_read"
            elif model != "rules-only:no_evidence" and version.endswith(("+rules_only", "+needs_person")):
                kind = "ai_judge" if model else "ai_read"
                payload["prior_fallback"] = version.rsplit("+", 1)[-1]
                payload["prior_ai_status"] = row.get("ai_status") or "unknown"
            else:
                kind = "score"
                payload["rescreen"] = True
            queue.add(cur, kind, f"{kind}:{job_id}:{cv_id}:rescreen-{rid}", payload, rid)
        cur.execute("update runs set total = %s where id = %s", (len(cvs), rid))
        runstate.advance(cur, rid)


# ---------------------------------------------------------------- job_file
def store_job_text(client: str, job_id: str, raw: str | None, file_id: str | None) -> None:
    """Write only the current attachment. Clearing its ID and queuing the draft commit together."""
    with db.tx("r_jobs", client_id=client) as cur:
        cur.execute(
            "update job_texts set pending_file_id = null where job_id = %s"
            " and pending_file_id is not distinct from %s::uuid and criteria_state = 'drafting'"
            " returning job_id", (job_id, file_id),
        )
        if not cur.fetchone():
            return
        if raw is None:
            cur.execute("update job_texts set criteria_state = 'failed' where job_id = %s", (job_id,))
            return
        cur.execute("select name from clients where id = %s", (client,))
        names = [r["name"] for r in cur.fetchall()]
        cur.execute("select name from units")
        names += [r["name"] for r in cur.fetchall()]
        text, _ = jobtext.clean(raw[: jobtext.TEXT_MAX], names)
        if len(text.strip()) < 20:
            cur.execute("update job_texts set criteria_state = 'failed' where job_id = %s", (job_id,))
            return
        h = jobtext.text_hash(text)
        cur.execute(
            "update job_texts set source_text = %s, source_text_hash = %s, criteria_state = 'drafting'"
            " where job_id = %s",
            (text, h, job_id),
        )
        cur.execute("select title from jobs where id = %s", (job_id,))
        if (cur.fetchone() or {}).get("title") == "New job":
            pass  # r_jobs may not write jobs; the title stays as the recruiter gave it
        queue.add_draft(cur, str(job_id), f"ai_draft:{job_id}:{file_id or h[:16]}")
