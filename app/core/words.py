"""The client's own words for its units (setting `unit_kinds`: [{kind, word, plural}]). The core has no word of its
own for a unit: a screen or a message says "store", "region" or "department" because the client's rows do."""

from __future__ import annotations


def unit_kinds(cur) -> list[dict]:
    cur.execute("select value from settings where key = 'unit_kinds'")
    row = cur.fetchone()
    value = row["value"] if row else None
    return [k for k in value if isinstance(k, dict) and k.get("kind")] if isinstance(value, list) else []


def label(kinds: list[dict], kind: str, plural: bool = False) -> str:
    """The word for one kind. A kind the setting does not list: the kind itself, spaces for underscores."""
    for k in kinds:
        if k.get("kind") == kind:
            return str(k.get("plural" if plural else "word") or kind)
    word = str(kind or "unit").replace("_", " ")
    return word + "s" if plural else word


def join(words: list[str], last: str = "and") -> str:
    words = [w for w in words if w]
    if len(words) <= 1:
        return "".join(words)
    return ", ".join(words[:-1]) + f" {last} " + words[-1]


def any_unit(cur) -> str:
    """ "region or store", "department"; "unit" for a client that named no kinds."""
    return join([str(k.get("word") or k["kind"]) for k in unit_kinds(cur)], "or") or "unit"
