"""The client's skill tag list, and finding tag spellings in text.

A tag: {"id", "kind", "names": [...], "implies": [...]}. Shared by the AI calls (the list is sent with the read and
draft prompts), the mock's keyword rule, the judge's line picking and the scoring rule (implies).

Spelling rule (AI contract 4.3): a spelling matches as a whole word. Spellings of 3 characters or less, and spellings
written in capitals (REST, SQL, AWS, SWIFT), match case-sensitive; the rest ignore case.
"""
from __future__ import annotations

import re
import unicodedata
from functools import lru_cache


def nfc(s: str) -> str:
    return unicodedata.normalize("NFC", s or "")


def _pattern(spelling: str) -> re.Pattern:
    s = nfc(spelling).strip()
    letters = [c for c in s if c.isalpha()]
    exact = len(s) <= 3 or (letters and all(c.isupper() for c in letters))
    return re.compile(r"(?<![\w])" + re.escape(s) + r"(?![\w])", 0 if exact else re.IGNORECASE)


class TagList:
    def __init__(self, tags: list[dict], version: int = 1):
        self.version = version
        self.tags = {t["id"]: t for t in tags}
        self._pats = [(t["id"], _pattern(n)) for t in tags for n in (t.get("names") or []) if n and n.strip()]

    def __contains__(self, tag_id: str) -> bool:
        return tag_id in self.tags

    def kind(self, tag_id: str) -> str | None:
        t = self.tags.get(tag_id)
        return t["kind"] if t else None

    def find(self, text: str) -> list[str]:
        """Tag ids whose spelling is in the text, in order of first appearance, each once."""
        text = nfc(text)
        hits = []
        for tid, p in self._pats:
            m = p.search(text)
            if m:
                hits.append((m.start(), tid))
        seen, out = set(), []
        for _, tid in sorted(hits):
            if tid not in seen:
                seen.add(tid)
                out.append(tid)
        return out

    def spellings(self, tag_id: str) -> list[re.Pattern]:
        t = self.tags.get(tag_id)
        names = list(t.get("names") or []) if t else [tag_id.removeprefix("new:").replace("-", " ")]
        return [_pattern(n) for n in names if n and n.strip()]

    def implied(self, tag_id: str) -> set[str]:
        """Every tag this tag implies, followed to any depth (Spring implies Java)."""
        return _closure(self, tag_id)

    def map_tag(self, raw: str) -> str:
        """A tag the model wrote: an id on the list, a spelling of one, or new:<name> (AI contract 3.3)."""
        raw = (raw or "").strip()
        if raw in self.tags or raw.startswith("new:"):
            return raw[:44]
        low = raw.lower()
        for tid, t in self.tags.items():
            if low == tid.lower() or low in (n.lower() for n in t.get("names") or []):
                return tid
        return ("new:" + raw)[:44] if raw else ""

    def prompt_block(self) -> str:
        return "\n".join(
            f"{t['id']} | {t['kind']} | {', '.join(t.get('names') or [])} | {', '.join(t.get('implies') or [])}"
            for t in self.tags.values())


def _closure(tl: TagList, tag_id: str) -> set[str]:
    out: set[str] = set()
    todo = list((tl.tags.get(tag_id) or {}).get("implies") or [])
    while todo:
        t = todo.pop()
        if t in out or t == tag_id:
            continue
        out.add(t)
        todo.extend((tl.tags.get(t) or {}).get("implies") or [])
    return out


@lru_cache(maxsize=8)
def _cached(key: tuple) -> TagList:  # pragma: no cover - small helper for repeated loads
    version, rows = key
    return TagList([dict(id=r[0], kind=r[1], names=list(r[2]), implies=list(r[3])) for r in rows], version)


def from_rows(rows: list[dict], version: int) -> TagList:
    """From skill_tags rows (tag_id, kind, names, implies)."""
    key = (version, tuple((r["tag_id"], r["kind"], tuple(r["names"] or []), tuple(r["implies"] or [])) for r in rows))
    return _cached(key)
