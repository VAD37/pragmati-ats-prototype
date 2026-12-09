"""Erase one person, and the user's recently viewed list (DONE@d995f05 step 17, default 50; api.md section 5).

Every write here is one named operation in the caller's r_user transaction. The erase walk itself is the database
function erase_person (security design, section 3): this file checks the caller's way in, maps its refusals and reads
the receipt back. A receipt holds numbers, never a personal field.
"""

from __future__ import annotations

import psycopg

from app.core import modules
from app.core.errors import NOT_FOUND, Refused, blocked, uid

RECENT_KEEP = 50


def erase_person(cur, facts: dict, person_id: str) -> dict:
    """The person's file, read text, masked text, search facts, stored AI results, notes, tags, links' views and
    answers are gone; their name left in other people's notes and reasons is replaced. -> the receipt."""
    pid = uid(person_id)
    cur.execute("savepoint erase_one")
    try:
        cur.execute("select erase_person(%s) as id", (pid,))
        rid = cur.fetchone()["id"]
        cur.execute("release savepoint erase_one")
    except psycopg.errors.NoDataFound:
        cur.execute("rollback to savepoint erase_one")
        blocked(cur, "person", person_id)
        raise NOT_FOUND from None
    except psycopg.Error as e:
        cur.execute("rollback to savepoint erase_one")
        if e.sqlstate == "53400":
            raise Refused(429, "slow_down", "Too many erases this hour. Wait a few minutes and try again.") from None
        raise
    receipt = receipt_by_id(cur, rid)
    modules.emit(cur, facts, "person.erased", {"details": {"receipt_id": str(rid)}})
    return receipt


def receipt_shape(r: dict) -> dict:
    return {"id": r["id"], "at": r["at"], "by": {"name": r.get("by_name"), "role": r["by_role"]}, "counts": r["counts"]}


def receipt_by_id(cur, rid) -> dict:
    cur.execute(
        """select e.id, e.at, e.by_role, e.counts, u.name as by_name from erasure_receipts e
                   left join users u on u.id = e.by_user where e.id = %s""",
        (rid,),
    )
    return receipt_shape(cur.fetchone())


# ---------------------------------------------------------------- recently viewed (DONE@d995f05 default 50)
def touch_recent(cur, facts: dict, kind: str, target_id: str) -> None:
    """The user opened a CV or a job: one row per user and target, newest first. Reading is not a change: no event."""
    if kind == "cv":
        cur.execute("select id, person_id from cvs where id = %s", (uid(target_id),))
        row = cur.fetchone()
        if not row:
            raise NOT_FOUND
        cur.execute(
            """insert into recent_views (client_id, user_id, target_kind, cv_id, person_id)
                       values (%s, %s, 'cv', %s, %s)
                       on conflict (user_id, target_kind, (coalesce(cv_id, job_id))) do update set at = now()""",
            (facts["client_id"], facts["user_id"], row["id"], row["person_id"]),
        )
    elif kind == "job":
        cur.execute("select id from jobs where id = %s and not is_template", (uid(target_id),))
        row = cur.fetchone()
        if not row:
            raise NOT_FOUND
        cur.execute(
            """insert into recent_views (client_id, user_id, target_kind, job_id) values (%s, %s, 'job', %s)
                       on conflict (user_id, target_kind, (coalesce(cv_id, job_id))) do update set at = now()""",
            (facts["client_id"], facts["user_id"], row["id"]),
        )
    else:
        raise Refused(422, "bad_request", "Kind is cv or job.", "kind")
    cur.execute(
        """delete from recent_views where user_id = %s and id not in
                   (select id from recent_views where user_id = %s order by at desc limit %s)""",
        (facts["user_id"], facts["user_id"], RECENT_KEEP),
    )
