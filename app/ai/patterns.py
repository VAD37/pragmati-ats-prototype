"""Patterns the AI part checks text with. No AI call.

The lists themselves live in app/core/patterns.py: one list for the mask step, the job text cleaner and this
part's last scan (gate 3, 4 Dec: the two copies had to be kept equal by hand). This file imports them and adds
the AI part's own two helpers.

INSTRUCTION: a line that tries to instruct a reader, a screener or an AI (AI contract 4.5, security design question 7).
LAYER1: identity and pay patterns (security design question 3, layer 1). Used for the last scan of every outgoing
request and for the four AI-written fields a screen shows.
"""
from __future__ import annotations

import re

from app.core.patterns import (
    BIRTH,
    CONTACT,
    EMAIL,
    ID_NUMBER,
    INSTRUCTION,
    LAYER1,
    LINK,
    PAY,
    PHONE,
    is_instruction,
    layer1_hits,
)

# The AI part and evals read the lists from here.
__all__ = ["BIRTH", "CONTACT", "EMAIL", "ID_NUMBER", "INSTRUCTION", "LAYER1", "LINK", "PAY", "PHONE",
           "is_instruction", "layer1_hits", "safe_field", "clean_job_text"]


def safe_field(text: str | None, limit: int) -> str:
    """An AI-written field a screen shows: cut to its length; empty if it holds a layer 1 hit or an instruction."""
    t = re.sub(r"\s+", " ", text or "").strip()[:limit]
    if layer1_hits(t) or is_instruction(t):
        return ""
    return t


def clean_job_text(text: str) -> tuple[str, int]:
    """Drop a job text's pay and contact lines whole before the draft call (security design question 3).
    The backend's cleaning in app/core runs first when it exists; this is the AI part's own guard. Returns
    (clean text, lines dropped)."""
    out, dropped = [], 0
    for line in (text or "").splitlines():
        if PAY.search(line) or EMAIL.search(line) or PHONE.search(line) or LINK.search(line) or CONTACT.search(line):
            dropped += 1
            continue
        out.append(line)
    return "\n".join(out).strip(), dropped
