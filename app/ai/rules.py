"""The AI mock's keyword rules (AI contract 4.5). Pure functions: masked lines and the tag list in, a reply out.

Each reply has the provider's shape and passes the same schema check as a real reply. The rules are meant to be
roughly right and different for different CVs, never the easy answer every time.
"""
from __future__ import annotations

import re
from datetime import date

from app.ai import dates, patterns
from app.ai.tags import TagList, nfc
from app.core.role_titles import is_place

BULLET = re.compile(r"^\s*[•●▪◦\-*–·]\s*")
PARTIAL = re.compile(
    r"^\s*[•●▪◦\-*–·]?\s*(learning|currently learning|đang học)\b|online course|khóa học|not used in a project"
    r"|chưa dùng|exam booked|booked for|đã đăng ký thi|in progress|đang ôn thi|not (a )?(bank|banking)\b"
    r"|không phải", re.IGNORECASE)
EDUCATION = re.compile(r"education|educaton|học vấn|đào tạo|bằng cấp|qualifications", re.IGNORECASE)
LANG_LEVEL = [
    ("native", re.compile(r"\bnative\b|tiếng mẹ đẻ|bản ngữ|mother tongue", re.IGNORECASE)),
    ("fluent", re.compile(r"\bfluent\b|thành thạo|lưu loát|advanced|IELTS\s*[7-9]|C1|C2", re.IGNORECASE)),
    ("working", re.compile(r"\bworking\b|professional|sử dụng được|giao tiếp|intermediate|TOEIC|IELTS|B1|B2",
                           re.IGNORECASE)),
    ("basic", re.compile(r"\bbasic\b|cơ bản|reading only|chỉ đọc|elementary|A1|A2", re.IGNORECASE)),
]


def _strip(text: str) -> str:
    return BULLET.sub("", text or "").strip()


def is_heading(text: str) -> bool:
    if BULLET.match(text or ""):
        return False
    t = (text or "").strip()
    letters = [c for c in t if c.isalpha()]
    return (3 <= len(letters) and len(t) <= 40 and all(c.isupper() for c in letters)
            and not any(c.isdigit() for c in t))


def lang_level(text: str) -> str:
    for name, p in LANG_LEVEL:
        if p.search(text or ""):
            return name
    return ""


# ---------------------------------------------------------------- read
def read(lines: list[tuple[str, str]], tl: TagList, today: date | None = None) -> dict:
    today = today or date.today()
    instruction = [i for i, t in lines if patterns.is_instruction(t)]
    held = set(instruction)
    usable = [(i, nfc(t)) for i, t in lines if i not in held]

    # roles: a date range starts one, outside the education-like sections
    roles, section, cur = [], "", None
    for n, (lid, text) in enumerate(usable):
        if is_heading(text):
            section = text
            cur = None
            continue
        rng = dates.find_range(text)
        if rng and not EDUCATION.search(section):
            header_id, title, kind = _role_header(usable, n)
            cur = {"title": title, "employer_kind": kind, "start": rng[0], "end": rng[1], "tags": [],
                   "lines": [header_id] + ([lid] if lid != header_id else [])}
            roles.append(cur)
            continue
        if cur is not None and lid not in cur["lines"]:
            cur["lines"].append(lid)
    text_of = dict(usable)
    for r in roles:
        found: list[str] = []
        for lid in r["lines"]:
            if PARTIAL.search(text_of.get(lid, "")):
                continue
            for t in tl.find(text_of.get(lid, "")):
                if t not in found:
                    found.append(t)
        r["tags"] = found

    # facts: one per tag, the best line first
    best: dict[str, dict] = {}
    for lid, text in usable:
        if is_heading(text):
            continue
        partial = bool(PARTIAL.search(text))
        for t in tl.find(text):
            kind = tl.kind(t)
            kind = kind if kind in ("skill", "certificate", "language", "field") else "skill"
            if kind == "language":
                level = lang_level(text)
            elif partial:
                level = "partial"
            elif kind == "certificate":
                m = re.search(r"(?:19|20)\d{2}", text)
                level = m.group(0) if m else ""
            else:
                level = ""
            f = best.get(t)
            if f is None:
                best[t] = {"kind": kind, "tag": t, "level": level, "lines": [lid]}
            elif f["level"] == "partial" and level != "partial":
                best[t] = {"kind": kind, "tag": t, "level": level, "lines": [lid] + f["lines"][:2]}
            elif len(f["lines"]) < 3:
                f["lines"].append(lid)
    facts = list(best.values())
    return {"roles": roles, "facts": facts, "instruction_lines": instruction,
            "short_line": short_line(roles, facts, tl, today)}


def _role_header(lines: list[tuple[str, str]], index: int) -> tuple[str, str, str]:
    lid, text = lines[index]
    match = dates.RANGE.search(text)
    candidates = []
    if match:
        for part in (text[match.end():], text[:match.start()]):
            part = part.strip(" -–|,")
            if part:
                candidates.append((lid, part))
    for neighbor in (index + 1, index - 1):
        if 0 <= neighbor < len(lines):
            row = lines[neighbor]
            if not (BULLET.match(row[1]) or is_heading(row[1]) or dates.find_range(row[1])):
                candidates.append(row)
    for header_id, header in candidates:
        title, kind = _title_and_kind(header)
        if title and not is_place(title):
            return header_id, title, kind
    return lid, "", ""


def _title_and_kind(header: str) -> tuple[str, str]:
    h = _strip(header)
    kind = ""
    m = re.search(r"\[EMPLOYER:\s*([^\]]+)\]", h)
    if m:
        kind = m.group(1).strip()
    title = re.split(r"\s+[-–|@,]\s+|\s+at\s+|\s+tại\s+|\[", h, maxsplit=1)[0].strip(" -–|,")
    return (title or h)[:80], kind[:40]


def short_line(roles: list[dict], facts: list[dict], tl: TagList, today: date) -> str:
    years = dates.months([(r["start"], r["end"]) for r in roles], today) / 12
    head = roles[0]["title"] if roles else ""
    full = [f["tag"] for f in facts if f["level"] != "partial" and f["kind"] in ("skill", "certificate")]
    names = []
    for t in full[:3]:
        n = (tl.tags.get(t) or {}).get("names") or [t]
        names.append(n[0])
    parts = []
    if head:
        parts.append(f"{head}, {years:.0f} years" if years >= 1 else head)
    if names:
        parts.append(", ".join(names))
    return patterns.safe_field(". ".join(parts), 90)


# ---------------------------------------------------------------- draft
MUST_HEAD = re.compile(r"must have|must-have|requirements?|what we need|required|yêu cầu|bắt buộc|điều kiện",
                       re.IGNORECASE)
NICE_HEAD = re.compile(r"nice to have|nice-to-have|preferred|a plus|bonus|ưu tiên|lợi thế|điểm cộng", re.IGNORECASE)
YEARS = re.compile(r"(\d+)\s*\+?\s*(?:or more\s+|trở lên\s+)?(?:years?|năm)", re.IGNORECASE)


def draft(job_text: str, tl: TagList) -> dict:
    section, out = None, []
    for raw in (job_text or "").splitlines():
        line = raw.strip().lstrip("#").strip()
        if not line:
            continue
        body = _strip(line)
        head = not BULLET.match(line) and (is_heading(line) or line.endswith(":") or len(body.split()) <= 4
                                           and (MUST_HEAD.search(body) or NICE_HEAD.search(body)))
        if head:
            section = "nice" if NICE_HEAD.search(body) else "must" if MUST_HEAD.search(body) else None
            continue
        if section is None or patterns.is_instruction(body):
            continue
        found = tl.find(body)
        tag = found[0] if found else "new:" + " ".join(re.findall(r"[^\W\d_]+", body.lower())[:3])
        tkind = tl.kind(tag) or "skill"
        ym = YEARS.search(body)
        if ym:
            kind, level = "years", ym.group(1)
        elif tkind == "language":
            kind, level = "language", lang_level(body) or "working"
        elif tkind in ("certificate", "field"):
            kind, level = tkind, ""
        else:
            kind, level = "skill", ""
        out.append({"text": body[:90], "must": section == "must", "kind": kind, "tag": tag, "level": level,
                    "any_of": [t for t in found[1:] if re.search(r"\bor\b|hoặc", body, re.IGNORECASE)][:3]})
    if not out:  # pasted text with no headings: each sentence that names a tag or a number of years
        for sent in re.split(r"(?<=[.;!?])\s+|\n+", job_text or ""):
            body = _strip(sent).strip(" .;")
            if not body or patterns.is_instruction(body) or patterns.PAY.search(body):
                continue
            found, ym = tl.find(body), YEARS.search(body)
            if not found and not ym:
                continue
            nice = bool(NICE_HEAD.search(body))
            words = re.findall(r"[^\W\d_]+", re.split(r"\b(?:years?|năm)\b(?:\s+(?:in|of|as|of experience in))?",
                                                      body, maxsplit=1, flags=re.IGNORECASE)[-1].lower())
            words = [w for w in words if w not in ("in", "of", "as", "at", "a", "an", "the", "and", "for", "with")]
            for tag in (found or ["new:" + " ".join(words[:2])])[:3]:
                kind = "years" if ym and tag == (found or [tag])[0] else tl.kind(tag) or "skill"
                kind = kind if kind in ("skill", "years", "certificate", "language", "field") else "skill"
                level = ym.group(1) if kind == "years" else (lang_level(body) or "working") if kind == "language" else ""
                name = (tl.tags.get(tag) or {}).get("names") or [body]
                text = body if kind == "years" or len(found) <= 1 else name[0]
                out.append({"text": text[:90], "must": not nice, "kind": kind, "tag": tag, "level": level,
                            "any_of": []})
    musts = 0
    for c in out:
        if c["must"]:
            musts += 1
            if musts > 8:
                c["must"] = False
    return {"criteria": out}


# ---------------------------------------------------------------- judge
def judge(criteria: list[dict], lines: list[tuple[str, str]], tl: TagList) -> dict:
    results = []
    for c in criteria:
        tag = c.get("tag", "")
        own = tl.spellings(tag)
        near = tl.implied(tag)
        met, part = [], []
        for lid, text in lines:
            if patterns.is_instruction(text):
                continue
            if any(p.search(text) for p in own):
                (part if PARTIAL.search(text) else met).append(lid)
                continue
            for t in tl.find(text):
                if tag in tl.implied(t):  # Spring on the line, Java asked: shown
                    (part if PARTIAL.search(text) else met).append(lid)
                    break
                if t in near or (near & tl.implied(t)):  # a related tool
                    part.append(lid)
                    break
        if met:
            results.append({"id": c["id"], "result": "met", "lines": met[:3]})
        elif part:
            results.append({"id": c["id"], "result": "partly", "lines": part[:3]})
        else:
            results.append({"id": c["id"], "result": "not_found", "lines": []})
    return {"results": results}
