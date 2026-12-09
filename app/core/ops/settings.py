"""Settings that edit (DONE@d995f05 default 63; api.md section 5): units and their managers, reviewers, review routes,
sources, tags, job templates and the client's own values. Every change is one named operation in the caller's
transaction and one `settings.changed` event naming the user. Words and numbers a client's screens use are rows."""

from __future__ import annotations

import json
import re
from datetime import datetime

import psycopg

from app.core import floors, limits
from app.core import mask as M
from app.core.errors import NOT_FOUND, Refused, blocked, uid
from app.core.runstate import event

MUSTS_MAX = 8
KINDS = ("skill", "years", "certificate", "language", "field")
SOURCE_KINDS = ("job_board", "referral", "other")
CODE = re.compile(r"^[a-z][a-z0-9_]{0,39}$")
HEX = re.compile(r"^#[0-9a-fA-F]{6}$")
VALUE_KEYS = (
    "brand",
    "unit_kinds",
    "reviewer_roles",
    "link_levels_offered",
    "link_default_level",
    "link_hours",
    "link_max_wrong",
    "level_hides",
    "next_stage_label",
    "nice_half",
    "session_idle_minutes",
    "cv_max_age_months",
    "cv_download",
    "job_ref",
)
DEFAULTS = {"cv_max_age_months": 24, "cv_download": False}
# Floors and ceilings in code, for the numbers that guard the data (any user of the client can set them: no staff-role
# guard, DONE default 70). The screens read the same numbers from the refusal text.
WRONG_MIN, WRONG_MAX = 3, 10
IDLE_MIN, IDLE_MAX = 5, 240


def _bad(message: str, field: str | None = None) -> Refused:
    return Refused(422, "bad_request", message, field)


def changed(cur, area: str, change: str, count: int = 1, key: str | None = None) -> None:
    event(cur, "settings.changed", {"area": area, "change": change, "count": count, "key": key})


def _text(v, field: str, limit: int = 80) -> str:
    s = " ".join(str(v or "").split())
    if not s:
        raise _bad("This needs a name.", field)
    if len(s) > limit:
        raise _bad(f"This is over {limit} characters. Shorten it.", field)
    return s


def _int(v, lo: int, hi: int, field: str = "value") -> int:
    if isinstance(v, bool) or not isinstance(v, (int, float)) or int(v) != v or not lo <= v <= hi:
        raise _bad(f"This is a whole number from {lo} to {hi}.", field)
    return int(v)


# ---------------------------------------------------------------- values
def values(cur) -> dict:
    cur.execute("select key, value from settings where key = any(%s)", (list(VALUE_KEYS),))
    out = {r["key"]: r["value"] for r in cur.fetchall()}
    for k, d in DEFAULTS.items():
        out.setdefault(k, d)
    return out


def _words(v, keys: tuple[str, str, str] | tuple[str, str], field: str = "value") -> list[dict]:
    if not isinstance(v, list) or not v or len(v) > 40:
        raise _bad("This is a list with at least one word.", field)
    out, seen = [], set()
    for w in v:
        if not isinstance(w, dict) or not CODE.match(str(w.get(keys[0]) or "")) or w[keys[0]] in seen:
            raise _bad("Each word has its own code of lower-case letters and underscores.", field)
        seen.add(w[keys[0]])
        out.append({k: _text(w.get(k), field, 40) for k in keys[1:]} | {keys[0]: w[keys[0]]})
    return out


def set_value(cur, facts: dict, key: str, value) -> dict:
    if key not in VALUE_KEYS:
        raise NOT_FOUND
    cur_values = values(cur)
    if key == "brand":
        if not isinstance(value, dict) or not HEX.match(str(value.get("accent") or "")):
            raise _bad("The colour is six hex digits after #, like #1F6F5C.", "value")
        logo = value.get("logo", cur_values.get("brand", {}).get("logo"))
        value = {"accent": value["accent"], "logo": logo if isinstance(logo, str) or logo is None else None}
    elif key in ("unit_kinds", "reviewer_roles"):
        used = _used_words(cur, key)
        first = ("kind", "word", "plural") if key == "unit_kinds" else ("role", "word")
        value = _words(value, first)
        for w in used - {x[first[0]] for x in value}:
            raise Refused(
                409, "word_in_use", f"A row still uses the word {w}. Move it first, then take the word away.", "value"
            )
    elif key == "link_levels_offered":
        hides = set((cur_values.get("level_hides") or {}).keys())
        if (
            not isinstance(value, list)
            or not value
            or any(x not in hides for x in value)
            or len(set(value)) != len(value)
        ):
            raise Refused(
                422, "level_not_offered", "A level is one the client can make. Pick from the levels listed.", "value"
            )
        if cur_values.get("link_default_level") not in value:
            raise Refused(422, "level_not_offered", "The default level must be one of the levels offered.", "value")
    elif key == "link_default_level":
        if value not in (cur_values.get("link_levels_offered") or []):
            raise Refused(422, "level_not_offered", "The default level must be one of the levels offered.", "value")
    elif key == "link_hours":
        value = _int(value, limits.LINK_HOURS_MIN, limits.LINK_HOURS_MAX)  # one range: app/core/limits.py
    elif key == "link_max_wrong":
        value = _int(value, WRONG_MIN, WRONG_MAX)  # 1 would lock a link on a typo; over 10 is no lock
    elif key == "session_idle_minutes":
        value = _int(value, IDLE_MIN, IDLE_MAX)
    elif key == "cv_max_age_months":
        value = _int(value, 0, 600)
    elif key == "nice_half":
        if isinstance(value, bool) or not isinstance(value, (int, float)) or not 0 <= value <= 1:
            raise _bad("This is a number from 0 to 1.", "value")
    elif key == "cv_download":
        if not isinstance(value, bool):
            raise _bad("This is on or off.", "value")
    elif key == "next_stage_label":
        value = _text(value, "value", 40)
    elif key == "level_hides":
        if not isinstance(value, dict) or not value or any(not isinstance(v, list) for v in value.values()):
            raise _bad("This is a list of what each level hides.", "value")
        for level, hidden in value.items():
            if any(k not in M.KINDS for k in hidden):
                raise _bad("A level hides only these: " + ", ".join(floors.KIND_WORDS.values()) + ".", "value")
            lacking = floors.level_missing(level, hidden)
            if lacking:
                words = ", ".join(floors.KIND_WORDS[k] for k in lacking)
                raise Refused(
                    422,
                    "level_below_floor",
                    f"The {level} level must hide at least what the platform keeps hidden. Add to it: {words}.",
                    "value",
                    {"level": level, "missing": lacking},
                )
        gone = set(cur_values.get("link_levels_offered") or []) - set(value)
        if gone:
            raise Refused(
                409, "word_in_use", "A level that is offered cannot be taken away. Stop offering it first.", "value"
            )
    elif key == "job_ref":
        if not isinstance(value, dict):
            raise _bad("This is a label and a yes or no.", "value")
        value = {"label": _text(value.get("label"), "value", 60), "required": bool(value.get("required"))}
    cur.execute(
        """insert into settings (client_id, key, value) values (%s, %s, %s::jsonb)
                   on conflict (client_id, key) do update set value = excluded.value""",
        (facts["client_id"], key, json.dumps(value)),
    )
    changed(cur, "values", "set", 1, key)
    return {"key": key, "value": value}


def _used_words(cur, key: str) -> set[str]:
    if key == "unit_kinds":
        cur.execute("select distinct kind as w from units")
    else:
        cur.execute("select distinct role as w from reviewers")
    return {r["w"] for r in cur.fetchall()}


# ---------------------------------------------------------------- units
def _kind(cur, kind) -> str:
    words = [str(k.get("kind")) for k in (values(cur).get("unit_kinds") or []) if isinstance(k, dict)]
    if kind not in words:
        raise _bad("Pick one of the kinds this client has.", "kind")
    return str(kind)


def _unit_err(e: psycopg.Error):
    msg = str(e).splitlines()[0] if str(e) else ""
    if "unit_not_found" in msg:
        return NOT_FOUND
    if "unit_name_bad" in msg:
        return _bad("A unit name is 1 to 80 characters.", "name")
    if "unit_in_use" in msg:
        return Refused(
            409, "unit_in_use", "This unit still holds jobs, notes or other units. Move or remove them first."
        )
    if "unit_not_yours" in msg:
        return Refused(422, "bad_request", "That move would put the unit out of your reach.", "parent_id")
    return None


def _call(cur, sql: str, args: tuple):
    cur.execute("savepoint settings_one")
    try:
        cur.execute(sql, args)
        row = cur.fetchone()
        cur.execute("release savepoint settings_one")
        return row
    except psycopg.Error as e:
        cur.execute("rollback to savepoint settings_one")
        err = _unit_err(e)
        if err:
            raise err from None
        raise


def unit_row(cur, unit_id: str) -> dict:
    cur.execute(
        """select u.id, u.name, u.code, u.kind, u.parent_id, (select count(*) from jobs j where j.unit_id = u.id
                   and not j.is_template) as job_count from units u where u.id = %s""",
        (unit_id,),
    )
    u = cur.fetchone()
    if not u:
        raise NOT_FOUND
    from app.core import words

    kinds = words.unit_kinds(cur)
    cur.execute(
        """select id as reviewer_id, label, role, mock_address from reviewers where unit_id = %s
                   order by created_at, id limit 1""",
        (unit_id,),
    )
    m = cur.fetchone()
    return {
        **u,
        "kind_label": words.label(kinds, u["kind"]),
        "kind_label_plural": words.label(kinds, u["kind"], True),
        "manager": m,
    }


def make_unit(cur, facts: dict, fields: dict) -> dict:
    name, kind = _text(fields.get("name"), "name"), _kind(cur, fields.get("kind"))
    parent = uid(fields["parent_id"]) if fields.get("parent_id") else None
    row = _call(cur, "select unit_make(%s, %s, %s::uuid) as id", (name, kind, parent))
    changed(cur, "units", "add")
    return unit_row(cur, str(row["id"]))


def edit_unit(cur, facts: dict, unit_id: str, fields: dict) -> dict:
    unit_id = uid(unit_id)
    name = _text(fields["name"], "name") if "name" in fields else None
    kind = _kind(cur, fields.get("kind")) if "kind" in fields else None
    set_parent = "parent_id" in fields
    parent = uid(fields["parent_id"]) if fields.get("parent_id") else None
    if parent:
        cur.execute(
            """with recursive d(id) as (select %s::uuid union select u.id from units u join d on u.parent_id = d.id)
                       select 1 from d where id = %s""",
            (unit_id, parent),
        )
        if cur.fetchone():
            raise Refused(422, "unit_tree_loop", "A unit cannot sit under itself or under one of its own.", "parent_id")
    _call(cur, "select unit_edit(%s, %s, %s, %s::uuid, %s) as x", (unit_id, name, kind, parent, set_parent))
    changed(cur, "units", "edit")
    return unit_row(cur, unit_id)


def drop_unit(cur, facts: dict, unit_id: str) -> None:
    unit_id = uid(unit_id)
    cur.execute("select count(*) as n from reviewers where unit_id = %s", (unit_id,))
    gone = cur.fetchone()["n"]
    _call(cur, "select unit_drop(%s) as x", (unit_id,))
    changed(cur, "units", "remove", 1 + gone)


def _roles(cur) -> list[str]:
    return [str(r.get("role")) for r in (values(cur).get("reviewer_roles") or []) if isinstance(r, dict)]


def set_manager(cur, facts: dict, unit_id: str, fields: dict) -> dict:
    unit_id = uid(unit_id)
    cur.execute("select id from units where id = %s", (unit_id,))
    if not cur.fetchone() or unit_id not in {str(u) for u in facts.get("unit_ids") or []}:
        raise NOT_FOUND
    label = _text(fields.get("label"), "label", 80)
    address = _text(fields.get("mock_address"), "mock_address", 120)
    roles = _roles(cur)
    role = fields.get("role") or (roles[0] if roles else None)
    if not role or (roles and role not in roles):
        raise _bad("Pick one of the reviewer roles this client has.", "role")
    cur.execute("select id from reviewers where unit_id = %s order by created_at, id limit 1 for update", (unit_id,))
    r = cur.fetchone()
    if r:
        cur.execute(
            "update reviewers set label = %s, mock_address = %s, role = %s where id = %s",
            (label, address, role, r["id"]),
        )
        rid = r["id"]
    else:
        cur.execute(
            "insert into reviewers (client_id, unit_id, label, role, mock_address) values (%s, %s, %s, %s, %s) returning id",
            (facts["client_id"], unit_id, label, role, address),
        )
        rid = cur.fetchone()["id"]
    cur.execute("select 1 from review_routes where unit_id = %s", (unit_id,))
    if not cur.fetchone():
        level = (values(cur).get("link_default_level")) or "masked"
        cur.execute(
            "insert into review_routes (client_id, unit_id, step, reviewer_id, level) values (%s, %s, 1, %s, %s)",
            (facts["client_id"], unit_id, rid, level),
        )
    changed(cur, "units", "manager")
    return {"reviewer_id": rid, "label": label, "role": role, "mock_address": address}


# ---------------------------------------------------------------- reviewers and routes
def reviewer_row(cur, rid) -> dict:
    cur.execute("select id, label, role, mock_address, unit_id from reviewers where id = %s", (rid,))
    r = cur.fetchone()
    if not r:
        raise NOT_FOUND
    word = {w.get("role"): w.get("word") for w in (values(cur).get("reviewer_roles") or []) if isinstance(w, dict)}
    return {**r, "role_label": word.get(r["role"]) or r["role"].replace("_", " ")}


def _reviewer_fields(cur, facts: dict, fields: dict, partial: bool) -> dict:
    out: dict = {}
    if not partial or "label" in fields:
        out["label"] = _text(fields.get("label"), "label")
    if not partial or "mock_address" in fields:
        out["mock_address"] = _text(fields.get("mock_address"), "mock_address", 120)
    if not partial or "role" in fields:
        roles = _roles(cur)
        if not CODE.match(str(fields.get("role") or "")) or (roles and fields["role"] not in roles):
            raise _bad("Pick one of the reviewer roles this client has.", "role")
        out["role"] = fields["role"]
    if "unit_id" in fields:
        if fields["unit_id"]:
            u = uid(fields["unit_id"])
            if u not in {str(x) for x in facts.get("unit_ids") or []}:
                raise _bad("Pick a unit you can see.", "unit_id")
            out["unit_id"] = u
        else:
            out["unit_id"] = None
    return out


def add_reviewer(cur, facts: dict, fields: dict) -> dict:
    f = _reviewer_fields(cur, facts, fields, False)
    cur.execute(
        "insert into reviewers (client_id, label, role, mock_address, unit_id) values (%s, %s, %s, %s, %s) returning id",
        (facts["client_id"], f["label"], f["role"], f["mock_address"], f.get("unit_id")),
    )
    rid = cur.fetchone()["id"]
    changed(cur, "reviewers", "add")
    return reviewer_row(cur, rid)


def _reviewer_in_reach(cur, facts: dict, rid: str, lock: bool = False) -> None:
    """The reviewer is in a unit the caller has, or has no unit (a client-wide row). Another unit's reviewer is not
    found, the same answer as one that does not exist."""
    if lock:
        cur.execute("select unit_id from reviewers where id = %s for update", (rid,))
    else:
        cur.execute("select unit_id from reviewers where id = %s", (rid,))
    r = cur.fetchone()
    if not r or (r["unit_id"] and str(r["unit_id"]) not in {str(u) for u in facts.get("unit_ids") or []}):
        raise NOT_FOUND


def patch_reviewer(cur, facts: dict, rid: str, fields: dict) -> dict:
    rid = uid(rid)
    _reviewer_in_reach(cur, facts, rid, lock=True)
    f = _reviewer_fields(cur, facts, fields, True)
    cur.execute(
        """update reviewers set label = coalesce(%s, label), mock_address = coalesce(%s, mock_address),
                      role = coalesce(%s, role) where id = %s""",
        (f.get("label"), f.get("mock_address"), f.get("role"), rid),
    )
    if "unit_id" in f:
        cur.execute("update reviewers set unit_id = %s where id = %s", (f["unit_id"], rid))
    changed(cur, "reviewers", "edit")
    return reviewer_row(cur, rid)


def drop_reviewer(cur, facts: dict, rid: str) -> None:
    rid = uid(rid)
    _reviewer_in_reach(cur, facts, rid)
    cur.execute("savepoint drop_rv")
    try:
        cur.execute("delete from reviewers where id = %s", (rid,))
        n = cur.rowcount
        cur.execute("release savepoint drop_rv")
    except psycopg.errors.ForeignKeyViolation:
        cur.execute("rollback to savepoint drop_rv")
        raise Refused(
            409, "reviewer_in_use", "A link was already sent to this person, so the row stays. Rename it instead."
        ) from None
    if not n:
        raise NOT_FOUND
    changed(cur, "reviewers", "remove")


def route_items(cur, unit_id: str) -> list[dict]:
    cur.execute(
        """select rr.step, rr.level, rv.id as reviewer_id, rv.label from review_routes rr
                   join reviewers rv on rv.id = rr.reviewer_id where rr.unit_id = %s order by rr.step, rv.label""",
        (unit_id,),
    )
    return [dict(r) for r in cur.fetchall()]


def put_route(cur, facts: dict, unit_id: str, fields: dict) -> None:
    unit_id = uid(unit_id)
    if unit_id not in {str(u) for u in facts.get("unit_ids") or []}:
        raise NOT_FOUND
    items = fields.get("items")
    if not isinstance(items, list) or len(items) > 20:
        raise _bad("The route is a list of people, 20 at most.", "items")
    offered = values(cur).get("link_levels_offered") or []
    rows, seen = [], set()
    for it in items:
        if not isinstance(it, dict):
            raise _bad("Each step names a person and a level.", "items")
        step = _int(it.get("step"), 1, 20, "items")
        rid = uid(it.get("reviewer_id"))
        if it.get("level") not in offered:
            raise Refused(422, "level_not_offered", "That level is not one this client offers.", "items")
        if (step, rid) in seen:
            raise _bad("A person is named twice in one step.", "items")
        seen.add((step, rid))
        rows.append((step, rid, it["level"]))
    for _, rid, _l in rows:
        try:
            _reviewer_in_reach(cur, facts, rid)
        except Refused:
            raise _bad("A person in the route is not in the list of reviewers.", "items") from None
    cur.execute("delete from review_routes where unit_id = %s", (unit_id,))
    for step, rid, level in rows:
        cur.execute(
            "insert into review_routes (client_id, unit_id, step, reviewer_id, level) values (%s, %s, %s, %s, %s)",
            (facts["client_id"], unit_id, step, rid, level),
        )
    changed(cur, "routes", "set", len(rows))


# ---------------------------------------------------------------- sources
def _consent(v):
    if v in (None, ""):
        return None
    try:
        return datetime.fromisoformat(str(v).replace("Z", "+00:00")).isoformat()
    except ValueError:
        raise _bad("This is a date and time, like 2026-09-01T09:00:00Z.", "consent_default") from None


def source_row(cur, sid) -> dict:
    cur.execute(
        """select s.id, s.name, s.kind, s.consent_default, (select count(*) from cvs c where c.source_id = s.id)
                   + (select count(*) from runs r where r.source_id = s.id) as uses from sources s where s.id = %s""",
        (sid,),
    )
    r = cur.fetchone()
    if not r:
        raise NOT_FOUND
    return r


def add_source(cur, facts: dict, fields: dict) -> dict:
    name = _text(fields.get("name"), "name")
    kind = fields.get("kind") or "other"
    if kind not in SOURCE_KINDS:
        raise _bad("The kind is job_board, referral or other.", "kind")
    cur.execute("select 1 from sources where lower(name) = lower(%s)", (name,))
    if cur.fetchone():
        raise Refused(409, "name_taken", "A source with this name is already there.", "name")
    cur.execute(
        "insert into sources (client_id, name, kind, consent_default) values (%s, %s, %s, %s) returning id",
        (facts["client_id"], name, kind, _consent(fields.get("consent_default"))),
    )
    sid = cur.fetchone()["id"]
    changed(cur, "sources", "add")
    return source_row(cur, sid)


def patch_source(cur, facts: dict, sid: str, fields: dict) -> dict:
    sid = uid(sid)
    source_row(cur, sid)
    if "name" in fields:
        name = _text(fields["name"], "name")
        cur.execute("select 1 from sources where lower(name) = lower(%s) and id <> %s", (name, sid))
        if cur.fetchone():
            raise Refused(409, "name_taken", "A source with this name is already there.", "name")
        cur.execute("update sources set name = %s where id = %s", (name, sid))
    if "kind" in fields:
        if fields["kind"] not in SOURCE_KINDS:
            raise _bad("The kind is job_board, referral or other.", "kind")
        cur.execute("update sources set kind = %s where id = %s", (fields["kind"], sid))
    if "consent_default" in fields:
        cur.execute("update sources set consent_default = %s where id = %s", (_consent(fields["consent_default"]), sid))
    changed(cur, "sources", "edit")
    return source_row(cur, sid)


def drop_source(cur, facts: dict, sid: str) -> None:
    sid = uid(sid)
    if source_row(cur, sid)["uses"]:
        raise Refused(409, "source_in_use", "CVs or runs still come from this source, so it stays. Rename it instead.")
    cur.execute("delete from sources where id = %s", (sid,))
    changed(cur, "sources", "remove")


# ---------------------------------------------------------------- tags
def patch_tag(cur, facts: dict, tid: str, fields: dict) -> dict:
    tid = uid(tid)
    name = _text(fields.get("name"), "name", 60)
    cur.execute("select id from tags where id = %s", (tid,))
    if not cur.fetchone():
        raise NOT_FOUND
    cur.execute("select 1 from tags where lower(name) = lower(%s) and id <> %s", (name, tid))
    if cur.fetchone():
        raise Refused(409, "name_taken", "A tag with this name is already there.", "name")
    cur.execute("update tags set name = %s where id = %s", (name, tid))
    changed(cur, "tags", "edit")
    return {"id": tid, "name": name}


def drop_tag(cur, facts: dict, tid: str) -> None:
    tid = uid(tid)
    cur.execute("select count(*) as n from tag_links where tag_id = %s", (tid,))
    uses = cur.fetchone()["n"]
    cur.execute("delete from tags where id = %s", (tid,))
    if not cur.rowcount:
        raise NOT_FOUND
    changed(cur, "tags", "remove", uses)


# ---------------------------------------------------------------- job templates
def template_row(cur, tid, full: bool = True) -> dict:
    cur.execute(
        """select j.id, j.title, coalesce(j.level, '') as level, j.pay_band, j.unit_id, un.name as unit_name,
                          coalesce(t.source_text, '') as text from jobs j join units un on un.id = j.unit_id
                   left join job_texts t on t.job_id = j.id where j.id = %s and j.is_template""",
        (tid,),
    )
    r = cur.fetchone()
    if not r:
        raise NOT_FOUND
    cur.execute("select must, kind, tag, any_of, level, text from criteria where job_id = %s order by position", (tid,))
    crit = [dict(c) for c in cur.fetchall()]
    return {
        "id": r["id"],
        "title": r["title"],
        "name": r["title"],
        "level": r["level"],
        "pay_band": r["pay_band"],
        "unit": {"id": r["unit_id"], "name": r["unit_name"]},
        "text": r["text"],
        "criteria": crit,
        "criteria_count": len(crit),
    }


def _criteria(rows) -> list[dict]:
    from app.core.ops.jobs import _criterion

    if not isinstance(rows, list) or len(rows) > 40:
        raise _bad("Criteria are a list of 40 lines at most.", "criteria")
    out = [_criterion(c, i) for i, c in enumerate(rows, 1)]
    if sum(1 for c in out if c["must"]) > MUSTS_MAX:
        raise Refused(
            422, "too_many_musts", "A job can have 8 must-haves at most. Move one to nice-to-have.", "criteria"
        )
    return out


def _write_criteria(cur, facts: dict, job_id, crit: list[dict]) -> None:
    cur.execute("delete from criteria where job_id = %s", (job_id,))
    for i, c in enumerate(crit, 1):
        cur.execute(
            """insert into criteria (client_id, job_id, position, must, kind, tag, any_of, level, text, drafted_by)
                       values (%s, %s, %s, %s, %s, %s, %s, %s, %s, 'person')""",
            (facts["client_id"], job_id, i, c["must"], c["kind"], c["tag"], c["any_of"], c["level"], c["text"]),
        )


def _unit_of(facts: dict, v) -> str:
    u = uid(v)
    if u not in {str(x) for x in facts.get("unit_ids") or []}:
        raise _bad("Pick a unit you can see.", "unit_id")
    return u


def _pay_band(cur, v):
    """A pay band code of the client, or the lowest one when the client has bands and none was named."""
    cur.execute("select code from pay_bands order by rank")
    codes = [r["code"] for r in cur.fetchall()]
    if not codes:
        return v or None
    if v and v not in codes:
        raise _bad("Pick one of the pay bands this client has.", "pay_band")
    return v or codes[0]


def add_template(cur, facts: dict, fields: dict) -> dict:
    src = None
    if fields.get("from_job_id"):
        cur.execute(
            "select j.id, j.title, j.level, j.pay_band, j.unit_id, coalesce(t.source_text, '') as text"
            " from jobs j left join job_texts t on t.job_id = j.id where j.id = %s and not j.is_template",
            (uid(fields["from_job_id"]),),
        )
        src = cur.fetchone()
        if not src:
            blocked(cur, "job", fields["from_job_id"])
            raise NOT_FOUND
        cur.execute(
            "select must, kind, tag, any_of, level, text from criteria where job_id = %s order by position",
            (src["id"],),
        )
        crit = [dict(c, id=None) for c in cur.fetchall()]
    else:
        crit = _criteria(fields.get("criteria") or [])
    title = _text(fields.get("title") or (src or {}).get("title"), "title")
    unit = _unit_of(facts, fields.get("unit_id") or (src or {}).get("unit_id"))
    text = str(fields.get("text") if fields.get("text") is not None else (src or {}).get("text") or "")[:20000]
    cur.execute(
        """insert into jobs (client_id, unit_id, title, level, pay_band, made_from, is_template, status, made_by,
                             confirmed_by, confirmed_role, confirmed_at)
                   values (%s, %s, %s, %s, %s, 'text', true, 'confirmed', %s, %s, %s, now()) returning id""",
        (
            facts["client_id"],
            unit,
            title,
            fields.get("level") or (src or {}).get("level") or None,
            _pay_band(cur, fields.get("pay_band") or (src or {}).get("pay_band")),
            facts["user_id"],
            facts["user_id"],
            facts["role"],
        ),
    )
    tid = cur.fetchone()["id"]
    cur.execute(
        "insert into job_texts (job_id, client_id, source_text, criteria_state) values (%s, %s, %s, %s)",
        (tid, facts["client_id"], text, "drafted" if crit else "none"),
    )
    _write_criteria(cur, facts, tid, crit)
    changed(cur, "templates", "add")
    return template_row(cur, tid)


def put_template(cur, facts: dict, tid: str, fields: dict) -> dict:
    tid = uid(tid)
    cur.execute("select id from jobs where id = %s and is_template for update", (tid,))
    if not cur.fetchone():
        raise NOT_FOUND
    crit = _criteria(fields.get("criteria") or [])
    title = _text(fields.get("title"), "title")
    unit = _unit_of(facts, fields.get("unit_id"))
    cur.execute(
        "update jobs set title = %s, unit_id = %s, level = %s, pay_band = %s where id = %s",
        (title, unit, fields.get("level") or None, _pay_band(cur, fields.get("pay_band")), tid),
    )
    cur.execute(
        """insert into job_texts (job_id, client_id, source_text, criteria_state) values (%s, %s, %s, %s)
                   on conflict (job_id) do update set source_text = excluded.source_text,
                   criteria_state = excluded.criteria_state""",
        (tid, facts["client_id"], str(fields.get("text") or "")[:20000], "drafted" if crit else "none"),
    )
    _write_criteria(cur, facts, tid, crit)
    changed(cur, "templates", "edit")
    return template_row(cur, tid)


def drop_template(cur, facts: dict, tid: str) -> None:
    tid = uid(tid)
    cur.execute("delete from jobs where id = %s and is_template", (tid,))
    if not cur.rowcount:
        raise NOT_FOUND
    changed(cur, "templates", "remove")
