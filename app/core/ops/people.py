"""Decisions on the screened list, people (split, typed name, kept to units), notes and tags (steps 3, 4, 9, 10, 11).

Free text (a reason, a note) goes on add-only rows tied to the person, never into an event: the event holds its
length only (d995f05:.agents/conflicts.md 1; events.md section 1).
"""

from __future__ import annotations

import psycopg

from app.core import modules, queue, words
from app.core.errors import NOT_FOUND, Refused, blocked, uid
from app.core.runstate import event

BANDS = ("strong", "good", "partial", "low")
DECISIONS = ("pass", "hold", "reject")
REASON_MIN = 20


def _bad(msg: str, field: str | None = None) -> Refused:
    return Refused(422, "bad_request", msg, field)


def decide(cur, facts: dict, app_id: str, body: dict) -> str:
    field, value, reason = body.get("field"), body.get("value"), str(body.get("reason") or "").strip()
    if field not in ("band", "decision"):
        raise _bad("Choose a band or a decision.", "field")
    if (field == "band" and value not in BANDS) or (field == "decision" and value not in DECISIONS):
        raise _bad("The value is not one of the choices. Pick one from the list.", "value")
    if len(reason) < REASON_MIN:
        raise Refused(422, "reason_too_short", "The reason needs 20 characters or more. Add a few words.", "reason")
    if len(reason) > 2000:
        raise _bad("The reason is over 2,000 characters. Shorten it.", "reason")
    cur.execute(
        "select a.*, c.event_key from applications a join cvs c on c.id = a.cv_id where a.id = %s for update of a",
        (uid(app_id),),
    )
    a = cur.fetchone()
    if not a:
        raise NOT_FOUND
    old = (a["person_band"] or a["band"]) if field == "band" else a["decision"]
    cur.execute(
        """insert into decisions (client_id, application_id, job_id, cv_id, person_id, field, old, new, reason,
                                          by_kind, by_role, by_user)
                   values (%s, %s, %s, %s, %s, %s, %s, %s, %s, 'user', %s, %s) returning id""",
        (
            facts["client_id"],
            a["id"],
            a["job_id"],
            a["cv_id"],
            a["person_id"],
            field,
            old,
            value,
            reason,
            facts["role"],
            facts["user_id"],
        ),
    )
    did = str(cur.fetchone()["id"])
    col = "person_band" if field == "band" else "decision"
    cur.execute(f"update applications set {col} = %s where id = %s", (value, a["id"]))
    details = {"field": field, "old": old or "none", "new": value, "reason_chars": len(reason), "decision_id": did}
    event(cur, "application.decided", details, job_id=str(a["job_id"]), subject_key=str(a["event_key"]))
    modules.emit(cur, facts, "application.decided", {"job_id": str(a["job_id"]), "details": details})
    return did


def split(cur, facts: dict, person_id: str, cv_id: str | None) -> list[str]:
    cur.execute("select id from cvs where person_id = %s order by created_at desc", (uid(person_id),))
    cvs = [str(r["id"]) for r in cur.fetchall()]
    if not cvs:
        raise NOT_FOUND
    if len(cvs) < 2:
        raise _bad("This person has one CV, so there is nothing to split.")
    target = uid(cv_id) if cv_id else cvs[0]
    if target not in cvs:
        raise NOT_FOUND
    cur.execute("select split_person(%s) as id", (target,))  # writes person.split with the user who split
    new_id = str(cur.fetchone()["id"])
    return [str(uid(person_id)), new_id]


RESTRICT_REASONS = ("by_hand", "client_exclusive")


def restrict(cur, facts: dict, person_id: str, unit_ids: list[str], reason: str | None) -> list[str]:
    """Only users with one of these units may see the person from now on; an empty list opens the person again.
    The database function checks the person and the units are the caller's, and writes person.restricted."""
    try:
        units = sorted({uid(u) for u in unit_ids or []})
    except Refused:
        raise _bad("One of these units is not yours to pick.", "unit_ids") from None
    if len(units) > 50:
        raise _bad("That is too many units. Pick 50 at most.", "unit_ids")
    code = reason or "by_hand"
    if code not in RESTRICT_REASONS:
        raise _bad("Reason is by_hand or client_exclusive.", "reason")
    try:
        cur.execute("savepoint rp")
        cur.execute("select restrict_person(%s, %s::uuid[], %s)", (uid(person_id), units, code))
        cur.execute("release savepoint rp")
    except psycopg.errors.NoDataFound as e:
        cur.execute("rollback to savepoint rp")
        if "unit_not_found" in str(e):
            raise _bad("One of these units is not yours to pick.", "unit_ids") from None
        blocked(cur, "person", person_id)
        raise NOT_FOUND from None
    return units


def type_name(cur, facts: dict, person_id: str, name: str) -> int:
    """A CV stopped with no_name_found: the recruiter types the name; the mask runs again for the person's CVs."""
    name = " ".join(str(name or "").split())
    if len(name) < 2 or len(name) > 120:
        raise _bad("Name is missing or too long. Type the person's full name.", "name")
    cur.execute("select id, event_key from persons where id = %s for update", (uid(person_id),))
    p = cur.fetchone()
    if not p:
        raise NOT_FOUND
    cur.execute("update persons set name = %s where id = %s", (name, p["id"]))
    cur.execute(
        "select c.id, c.run_id, i.no from cvs c left join run_items i on i.cv_id = c.id and i.run_id = c.run_id"
        " where c.person_id = %s and c.state = 'failed' and c.fail_code = 'no_name_found'",
        (p["id"],),
    )
    rows = cur.fetchall()
    cur.execute("select (extract(epoch from clock_timestamp()) * 1000)::bigint as t")
    t = cur.fetchone()["t"]
    for r in rows:
        queue.add(
            cur,
            "mask",
            f"mask:{r['id']}:named:{t}",
            {"cv_id": str(r["id"]), **({"item_no": r["no"]} if r["no"] else {})},
            str(r["run_id"]) if r["run_id"] else None,
        )
    event(cur, "person.name_typed", {}, subject_key=str(p["event_key"]))
    return len(rows)


# ---------------------------------------------------------------- notes and tags (step 10)
TARGETS = ("person", "cv", "job", "application")


def _target(cur, kind: str, target_id: str) -> dict:
    """The ids a note or a tag link needs: {person_id, cv_id, job_id, application_id} of a visible target."""
    tid = uid(target_id)
    if kind == "job":
        cur.execute("select id as job_id from jobs where id = %s", (tid,))
    elif kind == "application":
        cur.execute("select id as application_id, job_id, person_id, cv_id from applications where id = %s", (tid,))
    elif kind == "cv":
        cur.execute("select id as cv_id, person_id from cvs where id = %s", (tid,))
    elif kind == "person":
        cur.execute("select id as person_id from persons where id = %s", (tid,))
    else:
        raise _bad("Target kind is not one of person, cv, job or application.", "target_kind")
    row = cur.fetchone()
    if not row:
        raise NOT_FOUND
    return {k: str(v) for k, v in row.items()}


def _unit(cur, facts: dict, kind: str, unit_id: str | None) -> str | None:
    """The unit a note or tag link belongs to. Job and application: the job's (the database sets it). Person or CV:
    the one named, which must be the user's; a user with one unit need not name it (unit_of_row trigger)."""
    if kind in ("job", "application") or not unit_id:
        return None
    if str(unit_id) not in [str(u) for u in facts.get("unit_ids") or []]:
        raise _bad(f"That {words.any_unit(cur)} is not one of yours. Pick one from the list.", "unit_id")
    return str(unit_id)


def _unit_refused(cur, e: Exception) -> Refused:
    word = words.any_unit(cur)
    return _bad(
        f"Pick the {word} this belongs to."
        if "unit_required" in str(e)
        else f"That {word} is not one of yours. Pick one from the list.",
        "unit_id",
    )


def add_note(cur, facts: dict, body: dict) -> str:
    kind, text = body.get("target_kind"), str(body.get("body") or "").strip()
    if not text or len(text) > 4000:
        raise _bad("The note is empty or over 4,000 characters.", "body")
    t = _target(cur, kind, body.get("target_id"))
    try:
        cur.execute("savepoint n")
        cur.execute(
            """insert into notes (client_id, unit_id, target_kind, person_id, cv_id, job_id, application_id,
                                          body, by_user, by_role)
                       values (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s) returning id, unit_id, job_id""",
            (
                facts["client_id"],
                _unit(cur, facts, kind, body.get("unit_id")),
                kind,
                t.get("person_id"),
                t.get("cv_id"),
                t.get("job_id"),
                t.get("application_id"),
                text,
                facts["user_id"],
                facts["role"],
            ),
        )
        n = cur.fetchone()
        cur.execute("release savepoint n")
    except psycopg.errors.CheckViolation as e:
        cur.execute("rollback to savepoint n")
        raise _unit_refused(cur, e)
    event(cur, "note.written", {"target_kind": kind, "chars": len(text)}, job_id=n["job_id"], unit_id=n["unit_id"])
    return str(n["id"])


def make_tag(cur, facts: dict, name: str) -> str:
    name = " ".join(str(name or "").split())
    if not name or len(name) > 60:
        raise _bad("Tag name is empty or over 60 characters.", "name")
    cur.execute(
        "insert into tags (client_id, name) values (%s, %s) on conflict (client_id, name) do update"
        " set name = excluded.name returning id",
        (facts["client_id"], name),
    )
    return str(cur.fetchone()["id"])


def set_tags(cur, facts: dict, kind: str, target_id: str, tag_ids: list, unit_id: str | None = None) -> None:
    """Sets the tags on one thing, for one unit (api.md: PUT /api/{cvs|jobs|applications}/{id}/tags)."""
    t = _target(cur, kind, target_id)
    unit = _unit(cur, facts, kind, unit_id)
    want = {uid(x) for x in tag_ids or []}
    col = {"job": "job_id", "application": "application_id", "cv": "cv_id", "person": "person_id"}[kind]
    cur.execute(
        f"select id, tag_id::text, unit_id, job_id from tag_links where target_kind = %s and {col} = %s", (kind, t[col])
    )
    have = {r["tag_id"]: r for r in cur.fetchall()}
    for tag_id in want - set(have):
        cur.execute("select id from tags where id = %s", (tag_id,))
        if not cur.fetchone():
            raise _bad("A tag is not in the list. Reload the page and try again.")
        try:
            cur.execute("savepoint t")
            cur.execute(
                """insert into tag_links (client_id, unit_id, tag_id, target_kind, person_id, cv_id, job_id,
                                                  application_id, by_user)
                           values (%s, %s, %s, %s, %s, %s, %s, %s, %s) returning unit_id, job_id""",
                (
                    facts["client_id"],
                    unit,
                    tag_id,
                    kind,
                    t.get("person_id"),
                    t.get("cv_id"),
                    t.get("job_id"),
                    t.get("application_id"),
                    facts["user_id"],
                ),
            )
            r = cur.fetchone()
            cur.execute("release savepoint t")
        except psycopg.errors.CheckViolation as e:
            cur.execute("rollback to savepoint t")
            raise _unit_refused(cur, e)
        event(
            cur,
            "tag.set",
            {"target_kind": kind, "tag_id": tag_id, "on": True},
            job_id=r["job_id"],
            unit_id=r["unit_id"],
        )
    for tag_id in set(have) - want:
        r = have[tag_id]
        cur.execute("delete from tag_links where id = %s", (r["id"],))
        event(
            cur,
            "tag.set",
            {"target_kind": kind, "tag_id": tag_id, "on": False},
            job_id=r["job_id"],
            unit_id=r["unit_id"],
        )
