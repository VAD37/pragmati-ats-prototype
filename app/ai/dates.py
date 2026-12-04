"""Dates in CVs: find a role's date range in a line, and turn ranges into months (AI contract 3.4).

A ym is "YYYY-MM", "YYYY" (year only: starts in July, ends in June, agent-set), or "present".
"""
from __future__ import annotations

import re
from datetime import date

_MON = {m: i + 1 for i, m in enumerate(("jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov",
                                        "dec"))}
_TOKEN = (r"(?:(?:tháng|th\.?)\s*\d{1,2}\s*[/.-]\s*(?:19|20)\d{2}"
          r"|\d{1,2}\s*/\s*(?:19|20)\d{2}"
          r"|(?:19|20)\d{2}-\d{2}(?!\d)"
          r"|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+(?:19|20)\d{2}"
          r"|(?:19|20)\d{2})")
_PRESENT = r"(?:present|now|current|today|nay|hiện tại|hiện nay|đến nay)"
RANGE = re.compile(rf"(?P<a>{_TOKEN})\s*(?:-|–|—|to|đến|~)\s*(?P<b>{_TOKEN}|{_PRESENT})", re.IGNORECASE)


def _ym(tok: str) -> str:
    t = tok.strip().lower()
    if re.fullmatch(_PRESENT, t, re.IGNORECASE):
        return "present"
    m = re.search(r"(\d{1,2})\s*[/.-]\s*((?:19|20)\d{2})", t)
    if m and not re.fullmatch(r"(?:19|20)\d{2}-\d{2}", t):
        return f"{m.group(2)}-{int(m.group(1)):02d}"
    m = re.fullmatch(r"((?:19|20)\d{2})-(\d{2})", t)
    if m:
        return f"{m.group(1)}-{m.group(2)}"
    m = re.match(r"([a-z]{3})[a-z]*\.?\s+((?:19|20)\d{2})", t)
    if m and m.group(1) in _MON:
        return f"{m.group(2)}-{_MON[m.group(1)]:02d}"
    m = re.search(r"(?:19|20)\d{2}", t)
    return m.group(0) if m else ""


def find_range(text: str) -> tuple[str, str] | None:
    m = RANGE.search(text or "")
    if not m:
        return None
    a, b = _ym(m.group("a")), _ym(m.group("b"))
    if not a or not b or a == "present":
        return None
    return a, b


def _month_index(ym: str, end: bool, today: date) -> int | None:
    ym = (ym or "").strip().lower()
    if ym == "present":
        return today.year * 12 + today.month - 1
    m = re.fullmatch(r"((?:19|20)\d{2})-(\d{2})", ym)
    if m and 1 <= int(m.group(2)) <= 12:
        return int(m.group(1)) * 12 + int(m.group(2)) - 1
    m = re.fullmatch(r"((?:19|20)\d{2})", ym)
    if m:  # year only: July of that year to June of that year (agent-set)
        return int(m.group(1)) * 12 + (5 if end else 6)
    return None


def months(spans: list[tuple[str, str]], today: date) -> int:
    """Months worked across ranges: overlaps merged, gaps skipped, "present" ends today."""
    iv = []
    for s, e in spans:
        a, b = _month_index(s, False, today), _month_index(e, True, today)
        if a is None or b is None:
            continue
        b = min(b, today.year * 12 + today.month - 1)
        if b >= a:
            iv.append((a, b))
    total, cur = 0, None
    for a, b in sorted(iv):
        if cur is None or a > cur[1] + 1:
            if cur:
                total += cur[1] - cur[0] + 1
            cur = [a, b]
        else:
            cur[1] = max(cur[1], b)
    if cur:
        total += cur[1] - cur[0] + 1
    return total
