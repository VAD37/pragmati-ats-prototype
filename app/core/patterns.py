"""Identity and instruction patterns: the one list (security design question 3, 7).

Used by the mask step, the job text cleaner, intake (the phone kept on the person) and, through app/ai/patterns.py
which imports these names, the AI part's last scan. One list means a line the mask step passes also passes the
last scan, and a format added here is hidden everywhere at once.

PHONE is any country's format, not one: a run of 8 to 20 digits with spaces, dots, dashes or brackets between
them, with or without "+". A run made only of years and one or two digit parts ("2019 - 2021", "03.2019 - 05.2021")
is a date, not a phone. A long number written in groups is hidden as a phone: hiding too much is the safe side.
"""
from __future__ import annotations

import re
import unicodedata
from collections.abc import Iterator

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

# An address with "@", or written around a scanner: "name (at) mail (dot) com", "name @ mail.com".
EMAIL = re.compile(r"[\w.+-]+(?:[ \t]?@[ \t]?|[ \t]?[(\[]at[)\]][ \t]?)[\w-]+(?:(?:\.|[ \t]?[(\[]dot[)\]][ \t]?)[\w-]+)+",
                   re.IGNORECASE)

# Not after a letter or digit, and not after "1." (a decimal, a version, the line id "p1.03" the AI part writes).
_PHONE_RUN = re.compile(r"(?<![\w])(?<!\d[.,])(?:\+|\(\+?)?\d(?:[ \t .\-–()]{0,3}\d){7,19}(?![\w])")
_YEAR = re.compile(r"(?:19|20)\d\d")


def _is_date_run(run: str) -> bool:
    """Years and one or two digit parts only, at least one year, no "+": a date or a date range."""
    if "+" in run:
        return False
    parts = re.findall(r"\d+", run)
    return any(_YEAR.fullmatch(x) for x in parts) and all(len(x) <= 2 or _YEAR.fullmatch(x) for x in parts)


class PhonePattern:
    """A phone number in any country's format. It has the two calls of a compiled pattern that the callers use."""

    def finditer(self, text: str) -> Iterator[re.Match[str]]:
        return (m for m in _PHONE_RUN.finditer(text or "") if not _is_date_run(m.group()))

    def search(self, text: str) -> re.Match[str] | None:
        return next(self.finditer(text), None)

    def sub(self, repl: str, text: str) -> str:
        out, at = [], 0
        for m in self.finditer(text):
            out += [text[at:m.start()], repl]
            at = m.end()
        return "".join(out) + (text or "")[at:]


PHONE = PhonePattern()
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
               rf"Solutions|Technologies|Software|Labs|Studio|Consulting|Securities|Holdings|Partners)\b"
               rf"(?![ \t]+(?:Engineer|Architect|Developer|Manager|Analyst|Tester|Consultant|Specialist|Officer|Director|"
               rf"Administrator|Designer|Lead|Associate|Foundation|Professional|Expert))"),   # "Senior Software Engineer" is a title
]


# Employer by where it stands (the suffix list above cannot know "LoomPay" or "Tidepool VN"). Three ways a CV writes it:
#   after a dash or bar behind a job title:   "Frontend Developer - LoomPay   Mar 2020 - Jan 2022"
#   after "at" or "@":                        "Worked at Tidepool VN on the billing team"
#   first on a line that carries a date:      "LoomPay, Ho Chi Minh City, 2019 - 2021"
# The mask step also hides the same name wherever else the CV writes it (mask.py, learned names).
_MONTH = (r"Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec|January|February|March|April|June|July|August|"
          r"September|October|November|December|Present|Current|Now|Nay|Hiện|Tháng")
_EW = r"[A-ZĐÀ-Ỹ][\w&'’-]*(?:\.(?=[ \t,;)]|$))?"
_ERUN = rf"(?!(?:{_MONTH})\b){_EW}(?:[ \t]+(?!(?:{_MONTH})\b){_EW}){{0,4}}"
_TITLE_WORD = r"[A-Za-zÀ-ỹĐđ][A-Za-zÀ-ỹĐđ/&.'’-]*"
_AFTER_DASH = re.compile(
    rf"^[ \t•*·▪-]*(?!(?:{_MONTH})\b){_TITLE_WORD}(?:[ \t]+{_TITLE_WORD}){{0,5}}[ \t]+[-–—|][ \t]+(?P<e>{_ERUN})")
_AFTER_AT = re.compile(rf"(?<![\w@])(?:at|At|@)[ \t]+(?P<e>{_ERUN})")
_DATED_HEAD = re.compile(
    rf"^[ \t•*·▪-]*(?P<e>{_ERUN})[ \t]*(?:[,|(]|[ \t][-–—][ \t])[ \t]*(?:[^\n]*?,[ \t]*)?"
    rf"(?:(?:{_MONTH})[ \t]+|\d{{1,2}}[/.])?(?:19|20)\d\d")
# A date range: "05/2021 - 09/2024", "Mar 2020 - Jan 2022", "2019 - nay", "2018 - present".
DATE_RANGE = re.compile(
    r"(?:19|20)\d\d[ 	]*[-–—][ 	]*(?:[^\W\d_]+\.?[ 	]+)?(?:\d{1,2}[/.])?(?:(?:19|20)\d\d|nay|present|now|current|hiện)",
    re.IGNORECASE)
_NOT_EMPLOYER = {
    "bachelor", "master", "masters", "diploma", "degree", "certificate", "bsc", "msc", "ba", "ma", "phd", "cử", "thạc",
    "kỹ", "tiến", "education", "experience", "skills", "projects", "summary", "profile", "languages", "the", "a", "an",
    "this", "our", "my", "your", "home", "work", "scale",
}
_CERT_WORDS = {"certified", "certificate", "certification", "associate", "professional", "foundation", "specialty", "level"}
_ABBREV = {"co", "inc", "ltd", "corp", "jsc", "llc"}


def employer_spans(text: str, dated: bool = False, at: bool = True) -> list[tuple[int, int]]:
    """Where an employer is written by position, not by a suffix word: [(start, end), ...] on the line. The dash form
    ("Title - Name") counts only on a line of a dated entry (`dated`: this line or a next to it holds a date range),
    so "Python - Advanced" and "Cử nhân - Marketing" are left alone. The "at" form ("Good at English") is bare
    words: `at=False` leaves it out, for the names carried to other lines."""
    out: list[tuple[int, int]] = []
    for rx in (_AFTER_DASH if dated else None, _AFTER_AT if at else None, _DATED_HEAD):
        if rx is None:
            continue
        for m in rx.finditer(text or ""):
            a, b = m.span("e")
            if text[a:b].endswith(".") and text[a:b].rstrip(".").split()[-1].lower() not in _ABBREV:
                b -= 1
            name = text[a:b].strip()
            if len(name) < 3 or name.split()[0].lower() in _NOT_EMPLOYER or _CERT_WORDS & {w.lower() for w in name.split()}:
                continue
            if rx is not _AFTER_AT and re.match(r"[ 	]+[a-zà-ỹđ]", text[b:]):
                continue   # "Ngân hàng X": the run stopped inside a name that goes on in lower case (the word lists catch it)
            out.append((a, b))
    return out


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
