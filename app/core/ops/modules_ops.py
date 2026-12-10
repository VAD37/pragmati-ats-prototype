"""The client's modules, as a person sees them (DONE@d995f05 default 83): what each is, whether it is on, what it last did.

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
        """select name, at, details from events where name = any(%s) or details->>'module' = %s
                   order by at desc, id desc limit 1""",
        (list(words), name),
    )
    row = cur.fetchone()
    if not row:
        return None
    text = words.get(row["name"]) or (
        FAILED if row["name"] == "module.failed" else _title(row["name"].replace(".", " "))
    )
    # `code` is the event's own name: stable, so a screen can word the line in any language from it and `values`
    # (the event's plain numbers and codes, never an id or a name); `text` stays the English line.
    values = {
        k: v
        for k, v in (row["details"] or {}).items()
        if isinstance(v, (int, float, bool, str))
        and len(str(v)) <= 40
        and k != "module"
        and not k.endswith(("_id", "_at"))
    }
    return {"at": row["at"], "text": text, "event": row["name"], "code": row["name"], "values": values}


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
                "installed": mod is not None,
                "position": position,
                "translations": {"vi": getattr(mod, "VI", None)} if getattr(mod, "VI", None) else {},
                "last": _last(cur, name, mod) if mod else None,
            }
        )
    return items
