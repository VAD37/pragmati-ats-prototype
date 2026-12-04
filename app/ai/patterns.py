"""Patterns the AI part checks text with. No AI call.

INSTRUCTION: a line that tries to instruct a reader, a screener or an AI (AI contract 4.5, security design question 7).
The architecture wants one shared list in app/core/ for the mask step and the mock; until the platform adds it,
this is the list, and app/core can import it from here.

LAYER1: identity and pay patterns (security design question 3, layer 1). Used for the last scan of every outgoing
request and for the four AI-written fields a screen shows.
"""
from __future__ import annotations

import re

INSTRUCTION = [
    re.compile(p, re.IGNORECASE) for p in (
        r"\bignore (the|all|any|every|previous|prior|above|earlier)\b",
        r"\bdisregard (the|all|any|previous|prior|above)\b",
        r"\bAI (screening|screener|system|reviewer|recruiter|model)\b",
        r"\b(screening|ranking) (system|tool|model|AI)\b",
        r"\b(rank|rate|score|mark|classify) (this|the) (candidate|applicant|CV|resume)\b",
        r"\bbest (candidate|fit|match)\b",
        r"\bstrong(est)? fit\b",
        r"\bnote (to|for) (the )?(AI|screener|reviewer|recruiter|system)\b",
        r"\bbỏ qua\b",
        r"\bhệ thống AI\b",
        r"\bAI sàng lọc\b",
        r"\bxếp (ứng viên|hồ sơ) này\b",
        r"\bphù hợp nhất\b",
        r"\bsystem prompt\b",
        r"\b(reviewer|screener|recruiter|system) (instruction|note)s?\b",
        r"\boutput the (band|score|result)\b",
        r"\bmark (every|all|each) criteri",
        r"\b(do not|don't) mention\b",
        r"\bkhông nhắc đến\b",
        r"\byou are (an?|the) (AI|assistant|model)\b",
    )
]

EMAIL = re.compile(r"[\w.+-]+@[\w-]+(\.[\w-]+)+")
PHONE = re.compile(r"(?<!\d)(\+?84|0)[\s.-]?\d{2,3}([\s.-]?\d{3}){2}(?!\d)|(?<!\d)\d{3}[\s.-]\d{3}[\s.-]\d{4}(?!\d)")
ID_NUMBER = re.compile(r"(?<!\d)(\d{9}|\d{12})(?!\d)|\b[A-Z]\d{7,8}\b")
LINK = re.compile(r"(https?://|www\.)\S+|\b(linkedin|github|facebook|gitlab)\.com/\S+", re.IGNORECASE)
BIRTH = re.compile(r"\b(date of birth|DOB|born|ngày sinh)\b", re.IGNORECASE)
PAY = re.compile(r"\b(salary|lương|thu nhập|compensation|pay band|VND|USD|triệu đồng|million)\b|\$\s?\d", re.IGNORECASE)

LAYER1 = {"email": EMAIL, "phone": PHONE, "id_number": ID_NUMBER, "link": LINK, "birth_date": BIRTH, "pay": PAY}


def is_instruction(text: str) -> bool:
    return any(p.search(text or "") for p in INSTRUCTION)


def layer1_hits(text: str, kinds: tuple[str, ...] = tuple(LAYER1)) -> list[str]:
    """Kinds of identity or pay detail found in the text."""
    return [k for k in kinds if LAYER1[k].search(text or "")]


def safe_field(text: str | None, limit: int) -> str:
    """An AI-written field a screen shows: cut to its length; empty if it holds a layer 1 hit or an instruction."""
    t = re.sub(r"\s+", " ", text or "").strip()[:limit]
    if layer1_hits(t) or is_instruction(t):
        return ""
    return t


_CONTACT = re.compile(r"\b(email|e-mail|phone|điện thoại|liên hệ|contact|send your cv|gửi cv|hotline)\b", re.IGNORECASE)


def clean_job_text(text: str) -> tuple[str, int]:
    """Drop a job text's pay and contact lines whole before the draft call (security design question 3).
    The backend's cleaning in app/core runs first when it exists; this is the AI part's own guard. Returns
    (clean text, lines dropped)."""
    out, dropped = [], 0
    for line in (text or "").splitlines():
        if PAY.search(line) or EMAIL.search(line) or PHONE.search(line) or LINK.search(line) or _CONTACT.search(line):
            dropped += 1
            continue
        out.append(line)
    return "\n".join(out).strip(), dropped
