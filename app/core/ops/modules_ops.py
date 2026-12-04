"""The client's modules, as a person sees them (DONE.md default 83): what each is, whether it is on, what it last did.

A read only: the list comes from `client_modules` (the client's own rows), each package says who it is (NAME, TITLE,
DESCRIPTION) and which events show what it did (LAST: {event name: plain line}). Nothing here knows a client or a
module by name.
"""

from __future__ import annotations

from app.core import modules

FAILED = "Stopped on an error and was skipped"


def _title(name: str) -> str:
    return name.replace("_", " ").capitalize()


def _last(cur, name: str, mod) -> dict | None:
    """The newest event that shows what this module did: one the package names in LAST, or any event that carries
    the module's name (module.confirmed, module.failed). The client's own events only (the caller's row filters)."""
    words: dict = dict(getattr(mod, "LAST", None) or {})
    cur.execute(
        """select name, at from events where name = any(%s) or details->>'module' = %s
                   order by at desc, id desc limit 1""",
        (list(words), name),
    )
    row = cur.fetchone()
    if not row:
        return None
    text = words.get(row["name"]) or (
        FAILED if row["name"] == "module.failed" else _title(row["name"].replace(".", " "))
    )
    return {"at": row["at"], "text": text, "event": row["name"]}


def list_modules(cur, facts: dict) -> list[dict]:
    items = []
    for name, _, on, position in modules.client_modules(cur, facts, only_on=False):
        mod = modules.package(name)
        items.append(
            {
                "name": name,
                "title": getattr(mod, "TITLE", None) or _title(name),
                "description": getattr(mod, "DESCRIPTION", None) or "This module is not installed on this site.",
                "on": on,
                "position": position,
                "last": _last(cur, name, mod) if mod else None,
            }
        )
    return items
