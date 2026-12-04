"""Identity and instruction patterns shared by the mask step and the job text cleaner (security design question 3, 7).

The regular expressions are the same as app/ai/patterns.py (the AI part's last scan), so a line the mask step passes
also passes the last scan. Kept here as well so the backend does not depend on the AI part's files (architecture
report, backend item 11: one list in app/core/). If the two drift, the last scan blocks the call: a safe failure.
"""
from __future__ import annotations

import re
import unicodedata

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
ADDRESS = re.compile(r"^\s*(address|địa chỉ|home address|current address)\b", re.IGNORECASE)
CONTACT = re.compile(r"\b(email|e-mail|phone|điện thoại|liên hệ|contact|send your cv|gửi cv|hotline)\b", re.IGNORECASE)

LAYER1 = {"email": EMAIL, "phone": PHONE, "id_number": ID_NUMBER, "link": LINK, "birth_date": BIRTH, "pay": PAY}
# What the AI part's last scan blocks on (app/ai/work.py ai_call): the mask step must leave none of these.
LAST_SCAN = ("email", "phone", "id_number", "link")

# Employer words (security design question 3, layer 4). A capitalised run next to one of these is an employer.
_CAP = r"[A-ZĐÀ-Ỹ][\w&.'’-]*"
EMPLOYER = [
    re.compile(rf"\b(?:Ngân hàng|Công ty|Tập đoàn|NH)(?:\s+(?:TNHH|CP|TMCP|Cổ phần|MTV))*(?:\s+{_CAP}){{1,5}}"),
    re.compile(rf"(?:\b{_CAP}\s+){{1,4}}(?:Bank|JSC|Ltd\.?|LLC|Inc\.?|Group|Corporation|Corp\.?|Company|Outsourcing|"
               rf"Solutions|Technologies|Software|Labs|Studio|Consulting|Securities|Holdings|Partners)\b"),
]


def is_instruction(text: str) -> bool:
    return any(p.search(text or "") for p in INSTRUCTION)


def layer1_hits(text: str, kinds: tuple[str, ...] = tuple(LAYER1)) -> list[str]:
    return [k for k in kinds if LAYER1[k].search(text or "")]


def fold(text: str) -> str:
    """Lower case with tone marks removed, one character for one character (so offsets stay the same)."""
    out = []
    for ch in text:
        if ch in "đĐ":
            out.append("d")
            continue
        low = unicodedata.normalize("NFD", ch)[0].lower()
        out.append(low[0] if low else ch)
    return "".join(out)
