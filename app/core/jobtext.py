"""One job text cleaner for api (pasted text) and jobs (an uploaded job file): security design question 3, "Job text".

A line with pay, an email, a phone, a link or a contact word is dropped whole. Layer 1 runs on the rest. The client's
name and its units' names become [CLIENT]. The hash is of the cleaned text, spaces collapsed, lower case: the same
hash the AI part uses to reuse a stored draft (AI contract 3.1).
"""

from __future__ import annotations

import hashlib
import re

from app.core import patterns as P

TEXT_MAX = 20000


def clean(text: str, names: list[str] | None = None) -> tuple[str, int]:
    """-> (cleaned text, lines dropped). `names`: the client's and its units' names, replaced by [CLIENT]."""
    out, dropped = [], 0
    for line in (text or "").replace("\r\n", "\n").replace("\r", "\n").split("\n"):
        if (
            P.PAY.search(line)
            or P.EMAIL.search(line)
            or P.PHONE.search(line)
            or P.LINK.search(line)
            or P.CONTACT.search(line)
        ):
            dropped += 1
            continue
        line = P.ID_NUMBER.sub("[ID]", line)
        for n in sorted({n for n in (names or []) if n and len(n) >= 3}, key=len, reverse=True):
            line = re.sub(re.escape(n), "[CLIENT]", line, flags=re.IGNORECASE)
            first = n.split(",")[0].split("(")[0].strip()
            if len(first) >= 6 and first != n:
                line = re.sub(re.escape(first), "[CLIENT]", line, flags=re.IGNORECASE)
        out.append(line.rstrip())
    return "\n".join(out).strip(), dropped


def text_hash(text: str) -> str:
    """sha256 of the cleaned text after collapsing spaces and lower case (AI contract 3.1)."""
    return hashlib.sha256(re.sub(r"\s+", " ", text or "").strip().lower().encode("utf-8")).hexdigest()


def title_of(text: str) -> str:
    """The first non-empty line, cut to 120 characters: a job's title when none is given."""
    for line in (text or "").splitlines():
        t = re.sub(r"^[#*\s-]+", "", line).strip()
        if t:
            return t[:120]
    return "New job"
