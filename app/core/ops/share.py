"""Slice B: sharing a shortlist (DONE steps 12 to 16). Every write here is one named operation in the caller's
transaction (`cur`, as r_user): the shortlist flag, the views a reviewer may see, a link, taking a link back, the
recruiter's confirm. The client's words and rules come from settings rows (`link_levels_offered`,
`link_default_level`, `level_hides`, `next_stage_label`) and from the unit's review route, never from this file.

Free text (a reviewer's comment) lives on `link_answers`, tied to the person; an event holds its length only.
A link's code and password exist in plain only in the answer of `make` and in the two mock messages: the database
holds a hash of each, and neither goes in the queue, an event or a log.
"""

from __future__ import annotations

import hashlib
import hmac
import re
import secrets

from app.core import floors, limits
from app.core import mask as M
from app.core import modules, queue
from app.core import patterns as P
from app.core.errors import NOT_FOUND, Refused, blocked, uid
from app.core.runstate import event

# Look-alike characters (0 O 1 l I) left out. 10 characters of 31 for the code, 12 of 54 for the password.
CODE_CHARS = "abcdefghjkmnpqrstuvwxyz23456789"
PW_CHARS = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789"
CODE_LEN, PW_LEN = 10, 12
SCRYPT = {"n": 2**14, "r": 8, "p": 1, "dklen": 32}  # 16 MiB a call, about 40 ms
COMMENT_MAX = 2000


# ---------------------------------------------------------------- secrets
def new_code() -> str:
    return "".join(secrets.choice(CODE_CHARS) for _ in range(CODE_LEN))


def new_password() -> str:
    return "".join(secrets.choice(PW_CHARS) for _ in range(PW_LEN))


def code_hash(code: str) -> str:
    return hashlib.sha256((code or "").strip().lower().encode()).hexdigest()


def new_salt() -> str:
    return secrets.token_hex(16)


def pw_hash(password: str, salt_hex: str) -> str:
    return hashlib.scrypt((password or "").encode(), salt=bytes.fromhex(salt_hex), **SCRYPT).hex()


def pw_ok(password: str, salt_hex: str, expected: str) -> bool:
    return hmac.compare_digest(pw_hash(password, salt_hex), expected or "")


# ---------------------------------------------------------------- settings
def settings(cur) -> dict:
    cur.execute("select key, value from settings")
    return {r["key"]: r["value"] for r in cur.fetchall()}


def offered(st: dict) -> list[str]:
    v = st.get("link_levels_offered")
    return [x for x in v if x != "original"] if isinstance(v, list) else []


def default_level(st: dict) -> str | None:
    lv = offered(st)
    d = st.get("link_default_level")
    return d if d in lv else (lv[0] if lv else None)


def check_level(st: dict, level: str | None) -> str:
    """The level to use: the client's default when none is named. `original` is never offered (DONE default 24)."""
    level = level or default_level(st)
    if not level or level not in offered(st):
        raise Refused(403, "level_not_offered", "This level is not offered here. Pick one from the list.", "level")
    return level


def hides(st: dict, level: str) -> set[str]:
    v = (st.get("level_hides") or {}).get(level)
    got = {k for k in v if k in M.KINDS} if isinstance(v, list) else set(M.KINDS)
    return floors.with_floor(level, got)  # a level never shows more than the platform's floor, whatever the row says


# ---------------------------------------------------------------- step 12: the shortlist
def set_shortlist(cur, facts: dict, app_id: str, on: object) -> None:
    if not isinstance(on, bool):
        raise Refused(422, "bad_request", "Say whether the person is on the shortlist: true or false.", "on")
    cur.execute(
        "select a.id, a.job_id, a.shortlisted, c.event_key from applications a join cvs c on c.id = a.cv_id"
        " where a.id = %s for update of a",
        (uid(app_id),),
    )
    a = cur.fetchone()
    if not a:
        raise NOT_FOUND
    if a["shortlisted"] != on:
        cur.execute(
            "update applications set shortlisted = %s, shortlisted_at = case when %s then now() end where id = %s",
            (on, on, a["id"]),
        )
    cur.execute("select count(*) as n from applications where job_id = %s and shortlisted", (a["job_id"],))
    n = cur.fetchone()["n"]
    event(cur, "shortlist.changed", {"on": on, "count": n}, job_id=str(a["job_id"]), subject_key=str(a["event_key"]))
    modules.emit(cur, facts, "shortlist.changed", {"job_id": str(a["job_id"]), "details": {"on": on, "count": n}})


def job_of(cur, job_id: str) -> dict:
    cur.execute("select j.id, j.title, j.unit_id, j.status from jobs j where j.id = %s", (uid(job_id),))
    j = cur.fetchone()
    if not j:
        blocked(cur, "job", job_id)
        raise NOT_FOUND
    return j


def shortlisted(cur, job_id) -> list[dict]:
    cur.execute(
        """select a.id, a.cv_id, a.person_id, a.job_id, a.client_id, c.event_key, p.name, p.email, p.phone,
                          a.shortlisted_at
                   from applications a join cvs c on c.id = a.cv_id join persons p on p.id = a.person_id
                   where a.job_id = %s and a.shortlisted order by a.shortlisted_at nulls last, a.created_at, a.id""",
        (job_id,),
    )
    return cur.fetchall()


# ---------------------------------------------------------------- the views a reviewer may see
def _spans(cur, cv_id) -> dict:
    cur.execute(
        "select page, line, start, len, kind, found_by from mask_spans where cv_id = %s order by page, line, start",
        (cv_id,),
    )
    out: dict = {}
    for s in cur.fetchall():
        out.setdefault((s["page"], s["line"]), []).append(
            (s["start"], s["start"] + s["len"], "referee" if s["found_by"] == "referee" else s["kind"])
        )
    return out


def lines_at(cur, cv_id, hidden: set[str]) -> tuple[list[dict], dict]:
    """The CV's lines with only the kinds in `hidden` replaced, in order, and a count of replacements by kind. A line
    held back as an instruction is dropped. The original lines are never changed."""
    cur.execute("select page, line, text from cv_text where cv_id = %s order by page, line", (cv_id,))
    text = cur.fetchall()
    cur.execute("select page, line from cv_masked_lines where cv_id = %s and held_back", (cv_id,))
    held = {(r["page"], r["line"]) for r in cur.fetchall()}
    spans = _spans(cur, cv_id)
    counts = {k: 0 for k in sorted(hidden)}
    out = []
    for t in text:
        key = (t["page"], t["line"])
        if key in held:
            continue
        sp = [s for s in spans.get(key, []) if s[2] in hidden or s[2] == "referee"]  # a referee: hidden at every level
        for s in sp:
            if s[2] in counts:
                counts[s[2]] += 1
        out.append({"id": M.line_id(t["page"], t["line"]), "page": t["page"], "text": M._apply(t["text"], sp)})
    return out, counts


def employer_names(cur, cv_id) -> list[str]:
    """The employer names this CV writes where only the position tells: what the mask step hid on every line."""
    cur.execute("select page, line, text from cv_text where cv_id = %s order by page, line", (cv_id,))
    pages: dict = {}
    for r in cur.fetchall():
        pages.setdefault(r["page"], {"page": r["page"], "lines": []})["lines"].append(r["text"])
    return M.learned_employers([pages[k] for k in sorted(pages)])


def left_over(lines: list[dict], person: dict, hidden: set[str], employers: list[str] | None = None) -> list[str]:
    """What of the hidden kinds is still in the lines: the kinds found. Empty: nothing of them is left. `employers`:
    the learned employer names, looked for when the employer kind is hidden."""
    text = "\n".join(x["text"] for x in lines)
    found = P.layer1_hits(text, tuple(k for k in hidden if k in P.LAYER1))
    values = M.value_patterns(
        {
            "email": [str(person["email"])] if "email" in hidden and person.get("email") else [],
            "phone": [str(person["phone"])] if "phone" in hidden and person.get("phone") else [],
        }
    )
    found += [k for k, rx in values if rx.search(text)]
    if "name" in hidden and person.get("name"):
        folded = P.fold(text)
        if any(re.search(rf"(?<![\w]){re.escape(t)}(?![\w])", folded) for t in M._name_tokens([person["name"]], [])):
            found.append("name")
    if "employer" in hidden:
        folded = P.fold(text)
        if any(re.search(rf"(?<![\w]){re.escape(P.fold(e))}(?![\w])", folded) for e in employers or []):
            found.append("employer")
    return sorted(set(found))


def _results(cur, app_id, rendered: dict) -> list[dict]:
    cur.execute(
        """select c.position, c.must, c.kind, c.text, v.result, v.lines from verdicts v
                   join criteria c on c.id = v.criterion_id where v.application_id = %s order by c.position""",
        (app_id,),
    )
    out = []
    for r in cur.fetchall():
        quote = next(
            (
                {"line_id": ln, "page": rendered[ln]["page"], "text": rendered[ln]["text"]}
                for ln in r["lines"] or []
                if ln in rendered
            ),
            None,
        )
        out.append(
            {
                "position": r["position"],
                "must": r["must"],
                "kind": r["kind"],
                "text": r["text"],
                "result": r["result"],
                "quote": quote,
            }
        )
    return out


def _short_cv(cur, cv_id, rendered: dict, clean=lambda t: t) -> dict:
    """The anonymous body: roles by kind of employer and the facts found, each with its quotes at this level."""
    cur.execute(
        """select title, employer_kind, start_ym, end_ym, tags from cv_roles where cv_id = %s
                   order by end_ym desc nulls first, start_ym desc""",
        (cv_id,),
    )
    roles = [
        {
            "title": clean(r["title"] or ""),
            "employer_kind": r["employer_kind"] or "",
            "start": r["start_ym"] or "",
            "end": r["end_ym"] or "",
            "tags": r["tags"] or [],
        }
        for r in cur.fetchall()
    ]
    cur.execute(
        """select f.kind, f.tag, f.level, f.lines,
                          (select s.names[1] from skill_tags s where s.tag_id = f.tag
                           order by s.list_version desc limit 1) as tag_name
                   from facts f where f.cv_id = %s and f.source = 'read' and f.status = 'found'
                   order by f.kind, f.tag""",
        (cv_id,),
    )
    fs = []
    for f in cur.fetchall():
        q = [
            {"line_id": ln, "page": rendered[ln]["page"], "text": rendered[ln]["text"]}
            for ln in f["lines"] or []
            if ln in rendered
        ]
        fs.append(
            {
                "kind": f["kind"],
                "tag": f["tag"],
                "tag_name": f["tag_name"] or f["tag"],
                "level": f["level"] or "",
                "quotes": q,
            }
        )
    return {"kind": "short", "roles": roles, "facts": fs}


HELD_TEXT = {
    "identity_step_missing": "Identity was not hidden for this CV yet, or no name was found in it, so it cannot be shown.",
    "identity_left": "Some personal details could not be hidden fully, so this person is not shown to the reviewer.",
}


def _held_entry(p: dict, reason: str, kinds: list[str]) -> dict:
    return {
        "application_id": p["id"],
        "name": p["name"] or "Name not found",
        "reason": reason,
        "reason_text": HELD_TEXT[reason],
        "kinds": kinds,
    }


def judge(cur, p: dict, hidden: set[str]):
    """Can this person be shown with these kinds hidden? -> (the masking row, the reason held or None, the kinds
    left over, the lines at the level, the counts by kind)."""
    cur.execute("select masking_version, scan_ok from cv_masked where cv_id = %s", (p["cv_id"],))
    masked = cur.fetchone()
    if not masked or ("name" in hidden and not masked["scan_ok"]):
        return masked, "identity_step_missing", [], [], {}
    lines, counts = lines_at(cur, p["cv_id"], hidden)
    kinds = left_over(lines, p, hidden, employer_names(cur, p["cv_id"]) if "employer" in hidden else None)
    return masked, ("identity_left" if kinds else None), kinds, lines, counts


def held_now(cur, job_id, level: str, st: dict) -> list[dict]:
    """The shortlisted people who cannot be shown at this level right now, each with the reason. Writes nothing."""
    hidden = hides(st, level)
    out = []
    for p in shortlisted(cur, job_id):
        _, reason, kinds, _, _ = judge(cur, p, hidden)
        if reason:
            out.append(_held_entry(p, reason, kinds))
    return out


# Towns and provinces a CV's header line can be mistaken for a role (the reader takes the line above a date range).
_PLACES = {
    P.fold(x)
    for x in (
        "Hà Nội",
        "Hồ Chí Minh",
        "TP. Hồ Chí Minh",
        "Sài Gòn",
        "Đà Nẵng",
        "Hải Phòng",
        "Cần Thơ",
        "Huế",
        "Nha Trang",
        "Biên Hòa",
        "Vũng Tàu",
        "Bình Dương",
        "Đồng Nai",
        "Quy Nhơn",
        "Đà Lạt",
        "Hải Dương",
        "Bắc Ninh",
        "Thái Nguyên",
        "Vinh",
        "Buôn Ma Thuột",
        "Long An",
        "Quảng Ninh",
        "Hanoi",
        "Ho Chi Minh City",
        "Saigon",
        "Da Nang",
        "Vietnam",
        "Việt Nam",
        "Singapore",
        "Remote",
    )
}


def pick_title(titles: list, place: str | None = None) -> str | None:
    """The card's role line: the first of `titles` (newest role first) that reads as a role, never a town or the
    CV's own place. None when there is none: the page then says so in plain words."""
    here = P.fold(place or "").strip(" ,.")
    for t in titles:
        t = (t or "").strip()
        f = P.fold(t).strip(" ,.")
        if f and f not in _PLACES and f != here:
            return t
    return None


def safe_title(title, person: dict, hidden: set[str], employers: list[str] | None, place: str | None) -> str:
    """A role title as a level may show it: "" when it holds something of a hidden kind (this person's name, an
    employer, a town) or is the CV's own place. Narrows only; at a level that hides none of those it is unchanged."""
    t = (title or "").strip()
    if not t:
        return ""
    if P.fold(t).strip(" ,.") in _PLACES or left_over([{"text": t}], person, hidden, employers):
        return ""
    if "address" in hidden and place and P.fold(place).strip(" ,.") and P.fold(place).strip(" ,.") in P.fold(t):
        return ""
    return t


def build_views(cur, facts: dict, job_id, cards: dict, levels: list[str], st: dict) -> dict:
    """The shared view of each shortlisted person at each level: what a reviewer sees, made ready, so a guest never
    reads the CV tables. No AI call. One `share.view_made` event per CV and level, with counts by kind. A person
    whose text still holds something of a hidden kind after the replacement, or whose identity-hiding step has not
    run, gets no view at that level: they are not silently dropped. Each is counted in `held`, listed in
    `held_people` with the reason, and written as one `share.held` event (default 24, gate 1 fail 6).
    -> {level: {made, held, held_people}, ...}."""
    people = shortlisted(cur, job_id)
    out = {lv: {"level": lv, "made": 0, "held": 0, "held_people": [], "counts": {}} for lv in levels}
    for p in people:
        card_in = cards.get(str(p["cv_id"])) or {}
        for lv in levels:
            hidden = hides(st, lv)
            masked, reason, kinds, lines, counts = judge(cur, p, hidden)
            if reason:
                out[lv]["held"] += 1
                out[lv]["held_people"].append(_held_entry(p, reason, kinds))
                event(
                    cur,
                    "share.held",
                    {"level": lv, "reason": reason, "count": len(kinds)},
                    job_id=str(p["job_id"]),
                    subject_key=str(p["event_key"]),
                )
                continue
            rendered = {x["id"]: x for x in lines}
            cur.execute(
                "select title from cv_roles where cv_id = %s order by end_ym desc nulls first, start_ym desc",
                (p["cv_id"],),
            )
            employers = employer_names(cur, p["cv_id"]) if "employer" in hidden else None
            place = card_in.get("place")

            def clean(t, p=p, hidden=hidden, employers=employers, place=place):
                return safe_title(t, p, hidden, employers, place)

            titles = [clean(x) for x in [card_in.get("title")] + [r["title"] for r in cur.fetchall()]]
            card = {"title": pick_title(titles, place), "years": card_in.get("years")}
            if "employer" not in hidden:
                card["employer"] = card_in.get("employer")
            if "address" not in hidden:
                card["place"] = card_in.get("place")
            if lv == "anonymous":
                body = _short_cv(cur, p["cv_id"], rendered, clean)
            else:
                pages: dict = {}
                for x in lines:
                    pages.setdefault(x["page"], []).append({"id": x["id"], "text": x["text"]})
                body = {"kind": "text", "pages": [{"page": n, "lines": v} for n, v in sorted(pages.items())]}
            label = None if "name" in hidden else (p["name"] or None)
            cur.execute(
                """insert into shared_views (application_id, level, client_id, job_id, cv_id, person_id, label,
                                                     card, body, results, counts, masking_version)
                           values (%s, %s, %s, %s, %s, %s, %s, %s::jsonb, %s::jsonb, %s::jsonb, %s::jsonb, %s)
                           on conflict (application_id, level) do update set label = excluded.label,
                              card = excluded.card, body = excluded.body, results = excluded.results,
                              counts = excluded.counts, masking_version = excluded.masking_version,
                              created_at = now()
                           returning created_at""",
                (
                    p["id"],
                    lv,
                    p["client_id"],
                    p["job_id"],
                    p["cv_id"],
                    p["person_id"],
                    label,
                    _json(card),
                    _json(body),
                    _json(_results(cur, p["id"], rendered)),
                    _json(counts),
                    masked["masking_version"],
                ),
            )
            made_at = (cur.fetchone() or {}).get("created_at")
            if made_at:  # round 004: the CV's pages at this level, made by the jobs part (app/core/pageview.py)
                queue.add(
                    cur,
                    "guest_pages",
                    f"guest_pages:{p['id']}:{lv}:{made_at.isoformat()}",
                    {
                        "cv_id": str(p["cv_id"]),
                        "application_id": str(p["id"]),
                        "level": lv,
                        "view_at": made_at.isoformat(),
                        "hidden": sorted(hidden),
                    },
                )
            out[lv]["made"] += 1
            for k, n in counts.items():
                out[lv]["counts"][k] = out[lv]["counts"].get(k, 0) + n
            event(
                cur,
                "share.view_made",
                {"level": lv, **counts},
                job_id=str(p["job_id"]),
                subject_key=str(p["event_key"]),
            )
    return out


def _json(v) -> str:
    import json

    return json.dumps(v, ensure_ascii=False, default=str)


# ---------------------------------------------------------------- who checks: the unit's review route
def route_of(cur, unit_id) -> list[dict]:
    cur.execute(
        """select rr.step, rr.level, rv.id as reviewer_id, rv.label, rv.role, rv.mock_address, rv.unit_id,
                          un.name as unit_name
                   from review_routes rr join reviewers rv on rv.id = rr.reviewer_id
                   left join units un on un.id = rv.unit_id
                   where rr.unit_id = %s order by rr.step, rv.label""",
        (unit_id,),
    )
    return cur.fetchall()


def role_words(st: dict) -> dict:
    v = st.get("reviewer_roles")
    return {r.get("role"): r.get("word") for r in v if isinstance(r, dict)} if isinstance(v, list) else {}


def reviewer_item(r: dict, words: dict) -> dict:
    return {
        "id": r["reviewer_id"] if "reviewer_id" in r else r["id"],
        "label": r["label"],
        "role": r["role"],
        "role_label": words.get(r["role"]) or str(r["role"]).replace("_", " "),
        "unit": {"id": r["unit_id"], "name": r["unit_name"]} if r.get("unit_id") else None,
    }


def link_hours(days: object) -> int | None:
    """The sender's choice of when a link ends, in whole days (the range of app/core/limits.py). None: the client's
    own setting `link_hours`."""
    if days is None:
        return None
    try:
        d = float(str(days))
    except ValueError:
        d = 0
    if isinstance(days, bool) or d != int(d) or not limits.LINK_DAYS_MIN <= d <= limits.LINK_DAYS_MAX:
        raise Refused(
            422,
            "bad_request",
            f"Pick when the link ends: {limits.LINK_DAYS_MIN} to {limits.LINK_DAYS_MAX} days.",
            "expires_in_days",
        )
    return int(d) * 24


# ---------------------------------------------------------------- step 13: a link
def reviewer_of(cur, reviewer_id) -> dict:
    cur.execute("select id, label, role, mock_address from reviewers where id = %s", (uid(reviewer_id),))
    r = cur.fetchone()
    if not r:
        raise Refused(404, "not_found", "Nothing found. Check the search, or go back to the list.", "reviewer_id")
    return r


def check_ready(cur, job_id) -> int:
    """People on the shortlist, 1 at least. A job still a draft cannot be sent."""
    n = len(shortlisted(cur, job_id))
    if not n:
        raise Refused(422, "nothing_to_send", "The shortlist is empty. Add at least one person, then send it.")
    return n


def make(
    cur,
    facts: dict,
    job_id,
    reviewer_id,
    level: str,
    code: str,
    password: str,
    box: str | None,
    hours: int | None = None,
) -> dict:
    """The link row, with the hash of the code and of the password only. Writes `link.made` (the function) and the
    two `message.sent` events. The messages themselves were posted before this transaction (api/share.py)."""
    salt = new_salt()
    cur.execute(
        "select link_make(%s, %s, %s, %s, %s, %s, %s, %s) as id",
        (job_id, reviewer_id, level, code_hash(code), pw_hash(password, salt), salt, box, hours),
    )
    link_id = str(cur.fetchone()["id"])
    for kind in ("link", "password"):
        event(cur, "message.sent", {"kind": kind}, job_id=str(job_id))
    cur.execute("select l.ends_at, l.sent_at from links l where l.id = %s", (link_id,))
    row = cur.fetchone()
    modules.emit(cur, facts, "link.made", {"job_id": str(job_id), "details": {"level": level}})
    return {"id": link_id, "ends_at": row["ends_at"], "sent_at": row["sent_at"]}


def links(cur, job_id: str | None = None, link_id: str | None = None) -> list[dict]:
    """The "Waiting" list: per link, the reviewer, the level, when it was sent, opened and ends, and how many of the
    people have been answered."""
    args = [uid(job_id) if job_id else None] * 2 + [uid(link_id) if link_id else None] * 2
    cur.execute(
        """select l.id, l.job_id, j.title, l.level,
                           case when l.state = 'taken_back' then 'taken_back' when l.ends_at <= now() then 'ended'
                                when l.state = 'locked' then 'locked' else 'live' end as state, l.sent_at, l.ends_at,
                           l.first_opened_at, l.taken_back_at, l.confirmed_at, l.wrong_tries,
                           rv.id as reviewer_id, rv.label, rv.role, rv.unit_id, un.name as unit_name,
                           (select count(*) from applications a where a.job_id = l.job_id and a.shortlisted) as people,
                           (select count(*) from link_answers la where la.link_id = l.id) as answered,
                           (select count(*) from link_answers la where la.link_id = l.id and la.value = 'yes') as yes,
                           (select count(*) from link_answers la where la.link_id = l.id and la.value = 'hold') as hold,
                           (select count(*) from link_answers la where la.link_id = l.id and la.value = 'no') as no,
                           (select count(*) from link_answers la where la.link_id = l.id
                              and la.confirmed_at is null) as waiting
                    from links l join jobs j on j.id = l.job_id
                    left join reviewers rv on rv.id = l.reviewer_id left join units un on un.id = rv.unit_id
                    where (%s::uuid is null or l.job_id = %s::uuid) and (%s::uuid is null or l.id = %s::uuid)
                    order by l.sent_at desc, l.id""",
        args,
    )
    rows = cur.fetchall()
    words = role_words(settings(cur))
    out = []
    for r in rows:
        if r["confirmed_at"]:
            status = "confirmed"
        elif r["state"] != "live":
            status = r["state"]
        elif r["people"] and r["answered"] >= r["people"]:
            status = "answered"
        elif r["first_opened_at"]:
            status = "opened"
        else:
            status = "sent"
        out.append(
            {
                "id": r["id"],
                "job": {"id": r["job_id"], "title": r["title"]},
                "level": r["level"],
                "state": r["state"],
                "status": status,
                "sent_at": r["sent_at"],
                "opened_at": r["first_opened_at"],
                "ends_at": r["ends_at"],
                "taken_back_at": r["taken_back_at"],
                "confirmed_at": r["confirmed_at"],
                "wrong_tries": r["wrong_tries"],
                "reviewer": reviewer_item({**r, "id": r["reviewer_id"]}, words) if r["reviewer_id"] else None,
                "people": r["people"],
                "answered": r["answered"],
                "waiting": r["waiting"],
                "answers": {"yes": r["yes"], "hold": r["hold"], "no": r["no"]},
            }
        )
    return out


def link_answers(cur, link_id: str) -> list[dict]:
    """The answers on one link, oldest first, each with the person's name and the reviewer's comment."""
    cur.execute(
        """select la.application_id, la.cv_id, p.name, la.value, la.comment, la.created_at, la.confirmed_at
           from link_answers la join persons p on p.id = la.person_id
           where la.link_id = %s order by la.created_at, la.id""",
        (uid(link_id),),
    )
    return cur.fetchall()


# ---------------------------------------------------------------- step 15: take back
def take_back(cur, facts: dict, link_id: str) -> None:
    cur.execute("select count(*) as n from links where id = %s", (uid(link_id),))
    if not cur.fetchone()["n"]:
        blocked(cur, "job", link_id)
        raise NOT_FOUND
    cur.execute("select link_take_back(%s)", (uid(link_id),))


# ---------------------------------------------------------------- step 16: needs you, confirm
def needs_you(cur, job_id: str | None = None, kind: str | None = None) -> list[dict]:
    """Answers that wait for the recruiter's click, and other things that need one (criteria drafted and not yet
    confirmed). Newest first."""
    items: list[dict] = []
    if kind in (None, "answer"):
        args = [uid(job_id) if job_id else None] * 2
        cur.execute(
            """select l.id, l.job_id, j.title, rv.label, l.level,
                               case when l.state = 'taken_back' then 'taken_back' when l.ends_at <= now() then 'ended'
                                    when l.state = 'locked' then 'locked' else 'live' end as state,
                               count(la.*) as answered,
                               count(la.*) filter (where la.confirmed_at is null) as waiting,
                               count(la.*) filter (where la.confirmed_at is null and la.value = 'yes') as yes,
                               count(la.*) filter (where la.confirmed_at is null and la.value = 'hold') as hold,
                               count(la.*) filter (where la.confirmed_at is null and la.value = 'no') as no,
                               max(la.created_at) as at,
                               (select count(*) from applications a where a.job_id = l.job_id and a.shortlisted) as people
                        from links l join jobs j on j.id = l.job_id join link_answers la on la.link_id = l.id
                        left join reviewers rv on rv.id = l.reviewer_id
                        where (%s::uuid is null or l.job_id = %s::uuid) group by l.id, j.title, rv.label
                        having count(la.*) filter (where la.confirmed_at is null) > 0""",
            args,
        )
        for r in cur.fetchall():
            items.append(
                {
                    "kind": "answer",
                    "at": r["at"],
                    "link_id": r["id"],
                    "job": {"id": r["job_id"], "title": r["title"]},
                    "reviewer": {"label": r["label"]},
                    "level": r["level"],
                    "state": r["state"],
                    "people": r["people"],
                    "answered": r["answered"],
                    "waiting": r["waiting"],
                    "answers": {"yes": r["yes"], "hold": r["hold"], "no": r["no"]},
                }
            )
    if kind in (None, "criteria"):
        args = [uid(job_id) if job_id else None] * 2
        cur.execute(
            """select j.id, j.title, j.created_at from jobs j join job_texts t on t.job_id = j.id
                        where j.status = 'draft' and not j.is_template and t.criteria_state in ('drafted', 'failed')
                        and (%s::uuid is null or j.id = %s::uuid) order by j.created_at desc limit 20""",
            args,
        )
        for r in cur.fetchall():
            items.append({"kind": "criteria", "at": r["created_at"], "job": {"id": r["id"], "title": r["title"]}})
    items.sort(key=lambda i: i["at"] or 0, reverse=True)
    return items


def confirm(cur, facts: dict, link_id: str) -> dict:
    """The recruiter's click. Each "yes" moves the person to the next stage: one applications row, one decisions row
    and one event each (the function). Held and declined people stay as they are. Then the client's module hears
    `review.confirmed` with the people accepted, in the same transaction."""
    lid = uid(link_id)
    cur.execute("select id, job_id from links where id = %s", (lid,))
    link = cur.fetchone()
    if not link:
        blocked(cur, "job", link_id)
        raise NOT_FOUND
    cur.execute("select count(*) as n from link_answers where link_id = %s and confirmed_at is null", (lid,))
    if not cur.fetchone()["n"]:
        raise Refused(409, "nothing_to_confirm", "There is no new answer to confirm on this link.")
    cur.execute("select link_confirm(%s) as r", (lid,))
    res = cur.fetchone()["r"]
    cur.execute("select distinct person_id::text as id from link_answers where link_id = %s and value = 'yes'", (lid,))
    accepted = [r["id"] for r in cur.fetchall()]
    modules.emit(
        cur, facts, "review.confirmed", {"job_id": str(link["job_id"]), "details": res, "accepted_person_ids": accepted}
    )
    return res


# ---------------------------------------------------------------- step 16: one CV moved on by hand
STATUSES = ("screened", "in_review", "moved_on", "rejected", "withdrawn")
REASON_MIN = 20


def set_status(cur, facts: dict, app_id: str, status: object, reason: object) -> str:
    """Moves one application to a stage by hand (DONE default 49). The status lives on the link between the CV and the
    job: the CV is unchanged and no duplicate check runs. One decisions row (the reason, tied to the person) and one
    `application.status_changed` event (`via: by_hand`, no free text). Default stage: `moved_on`, the client's next
    stage."""
    status = status or "moved_on"
    why = str(reason or "").strip()
    if status not in STATUSES:
        raise Refused(422, "bad_request", "Pick a stage from the list.", "status")
    if len(why) < REASON_MIN:
        raise Refused(422, "reason_too_short", "The reason needs 20 characters or more. Add a few words.", "reason")
    if len(why) > 2000:
        raise Refused(422, "bad_request", "The reason is over 2,000 characters. Shorten it.", "reason")
    cur.execute(
        "select a.id, a.client_id, a.job_id, a.cv_id, a.person_id, a.status, c.event_key from applications a"
        " join cvs c on c.id = a.cv_id where a.id = %s for update of a",
        (uid(app_id),),
    )
    a = cur.fetchone()
    if not a:
        raise NOT_FOUND
    if a["status"] == status:
        raise Refused(409, "bad_request", "The person is already at this stage.", "status")
    cur.execute(
        """insert into decisions (client_id, application_id, job_id, cv_id, person_id, field, old, new, reason,
                                          by_kind, by_role, by_user)
                   values (%s, %s, %s, %s, %s, 'status', %s, %s, %s, 'user', %s, %s) returning id""",
        (
            a["client_id"],
            a["id"],
            a["job_id"],
            a["cv_id"],
            a["person_id"],
            a["status"],
            status,
            why,
            facts["role"],
            facts["user_id"],
        ),
    )
    did = str(cur.fetchone()["id"])
    cur.execute("update applications set status = %s where id = %s", (status, a["id"]))
    details = {"old": a["status"], "new": status, "via": "by_hand", "decision_id": did}
    event(cur, "application.status_changed", details, job_id=str(a["job_id"]), subject_key=str(a["event_key"]))
    modules.emit(cur, facts, "application.status_changed", {"job_id": str(a["job_id"]), "details": details})
    return did


# ---------------------------------------------------------------- default 91: every shortlist, across jobs
def shortlists(cur, job_id: str | None = None) -> list[dict]:
    """Each job that has people on its shortlist: who is on it, the links sent for it (to whom, how far), and what
    still waits. `state`: not_sent (no link made, or every link taken back), waiting (a live link with people
    unanswered), answered (every person answered on every link, nothing confirmed yet or some still to confirm),
    confirmed (every answer confirmed), ended (links ended or locked with people unanswered). Newest shortlist first."""
    args = [uid(job_id) if job_id else None] * 2
    cur.execute(
        """select j.id, j.title, j.unit_id, un.name as unit_name, max(a.shortlisted_at) as at
                    from jobs j join applications a on a.job_id = j.id and a.shortlisted
                    left join units un on un.id = j.unit_id
                    where not j.is_template and (%s::uuid is null or j.id = %s::uuid)
                    group by j.id, j.title, j.unit_id, un.name order by max(a.shortlisted_at) desc nulls last, j.id""",
        args,
    )
    jobs = cur.fetchall()
    if not jobs:
        return []
    ids = [str(j["id"]) for j in jobs]
    cur.execute(
        """select a.job_id, a.id, a.cv_id, a.status, coalesce(a.person_band, a.band) as band, p.name
                   from applications a join persons p on p.id = a.person_id
                   where a.job_id = any(%s::uuid[]) and a.shortlisted
                   order by a.shortlisted_at nulls last, a.created_at, a.id""",
        (ids,),
    )
    people: dict[str, list] = {}
    for r in cur.fetchall():
        people.setdefault(str(r["job_id"]), []).append(r)
    cur.execute(
        """select la.link_id, la.application_id, la.value, la.confirmed_at from link_answers la
                   where la.job_id = any(%s::uuid[])""",
        (ids,),
    )
    answers: dict[tuple, dict] = {(str(r["link_id"]), str(r["application_id"])): r for r in cur.fetchall()}
    by_job: dict[str, list] = {}
    for lk in links(cur, job_id):
        by_job.setdefault(str(lk["job"]["id"]), []).append(lk)
    out = []
    for j in jobs:
        jid = str(j["id"])
        lks = [x for x in by_job.get(jid, []) if x["state"] != "taken_back"]
        ppl = []
        for p in people.get(jid, []):
            ppl.append(
                {
                    "application_id": p["id"],
                    "cv_id": p["cv_id"],
                    "name": p["name"] or "Name not found",
                    "band": p["band"],
                    "status": p["status"],
                    "answers": [
                        {
                            "link_id": x["id"],
                            "reviewer": x["reviewer"],
                            "value": (answers.get((str(x["id"]), str(p["id"]))) or {}).get("value"),
                            "confirmed": bool((answers.get((str(x["id"]), str(p["id"]))) or {}).get("confirmed_at")),
                        }
                        for x in lks
                    ],
                }
            )
        open_answers = sum(1 for p in ppl for a in p["answers"] if a["value"] is None)
        live_open = sum(
            1
            for p in ppl
            for a in p["answers"]
            if a["value"] is None and next(x for x in lks if x["id"] == a["link_id"])["state"] == "live"
        )
        unconfirmed = sum(1 for p in ppl for a in p["answers"] if a["value"] is not None and not a["confirmed"])
        if not lks:
            state = "not_sent"
        elif live_open:
            state = "waiting"
        elif open_answers:
            state = "ended"
        elif unconfirmed:
            state = "answered"
        else:
            state = "confirmed"
        out.append(
            {
                "job": {"id": j["id"], "title": j["title"], "unit": {"id": j["unit_id"], "name": j["unit_name"]}},
                "state": state,
                "count": len(ppl),
                "people": ppl,
                "links": lks,
                "waiting": live_open,
                "to_confirm": unconfirmed,
                "at": j["at"],
            }
        )
    return out
