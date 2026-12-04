"""The mask step, pure (security design question 3: four layers, no AI call; question 7: instruction lines).

    m = mask_cv(pages, known_names, extra_tokens)
    m["lines"]   [{page, line, line_id, text, held_back}]  masked text, what the AI may see
    m["spans"]   [{page, line, start, len, kind}]          what was replaced, on the original line
    m["counts"]  {kind: n}                                  for the cv.identity_hidden event
    m["name"]    the name found, or None (then the CV stops with no_name_found)
    m["scan_ok"] the last scan found nothing of the person's values and no layer 1 hit the AI part blocks on
"""
from __future__ import annotations

import re

from app.core import patterns as P

VERSION = "mask.v1"
KINDS = ("name", "email", "phone", "id_number", "link", "address", "birth_date", "pay", "employer")
MARK = {"name": "[NAME]", "email": "[EMAIL]", "phone": "[PHONE]", "id_number": "[ID]", "link": "[LINK]",
        "address": "[ADDRESS]", "birth_date": "[BIRTH DATE]", "pay": "[PAY]", "employer": "[EMPLOYER]"}
HEADINGS = {
    "curriculum vitae", "resume", "résumé", "cv", "contact", "profile", "summary", "experience", "education", "skills",
    "work experience", "thông tin cá nhân", "sơ yếu lý lịch", "hồ sơ", "kinh nghiệm", "học vấn", "kỹ năng",
    "personal details", "objective", "mục tiêu", "references", "certificates", "languages",
}
WORD = re.compile(r"^[A-ZĐÀ-Ỹ][a-zà-ỹđ'’.-]*$")


def line_id(page: int, line: int) -> str:
    return f"p{page}.{line:02d}"


def find_name(pages: list[dict]) -> str | None:
    """The name from the CV's first lines: 2 to 5 capitalised words, no digits, not a heading."""
    seen = 0
    for p in pages:
        for raw in p.get("lines") or []:
            t = re.sub(r"^(name|họ và tên|họ tên|full name)\s*[:：]\s*", "", raw.strip(), flags=re.IGNORECASE)
            t = re.sub(r"\s+", " ", t).strip(" |,;")
            if not t:
                continue
            seen += 1
            if seen > 8:
                return None
            if any(c.isdigit() for c in t) or len(t) > 50 or t.lower() in HEADINGS:
                continue
            words = t.split(" ")
            if 2 <= len(words) <= 5 and all(WORD.match(w) for w in words) and not t.isupper():
                return t
            if 2 <= len(words) <= 5 and t.isupper() and all(w.isalpha() for w in words) and t.lower() not in HEADINGS:
                return t.title()
    return None


def _name_tokens(names: list[str], extra: list[str]) -> list[str]:
    toks = set()
    for n in names:
        if not n:
            continue
        toks.add(P.fold(n.strip()))
        for w in re.split(r"[\s,.-]+", n):
            if len(w) >= 2 and w[0].isalpha():
                toks.add(P.fold(w))
    for w in extra:
        if len(w) >= 3 and w.isalpha():
            toks.add(P.fold(w))
    return sorted(toks, key=len, reverse=True)


def _spans(text: str, tokens: list[str]) -> list[tuple[int, int, str]]:
    found: list[tuple[int, int, str]] = []
    if P.BIRTH.search(text):
        return [(0, len(text), "birth_date")]
    if P.PAY.search(text):
        return [(0, len(text), "pay")]
    if P.ADDRESS.search(text):
        return [(0, len(text), "address")]
    for kind, rx in (("email", P.EMAIL), ("link", P.LINK), ("phone", P.PHONE), ("id_number", P.ID_NUMBER)):
        found += [(m.start(), m.end(), kind) for m in rx.finditer(text)]
    folded = P.fold(text)
    for tok in tokens:
        for m in re.finditer(rf"(?<![\w]){re.escape(tok)}(?![\w])", folded):
            found.append((m.start(), m.end(), "name"))
    for rx in P.EMPLOYER:
        found += [(m.start(), m.end(), "employer") for m in rx.finditer(text)]
    # Keep the earliest, then the longest; drop what overlaps a kept span.
    found.sort(key=lambda s: (s[0], -(s[1] - s[0])))
    kept: list[tuple[int, int, str]] = []
    for s in found:
        if s[1] <= s[0]:
            continue
        if kept and s[0] < kept[-1][1]:
            continue
        kept.append(s)
    return kept


def _apply(text: str, spans: list[tuple[int, int, str]]) -> str:
    out, at = [], 0
    for a, b, kind in spans:
        out.append(text[at:a])
        out.append(MARK[kind])
        at = b
    out.append(text[at:])
    return "".join(out)


def scan(text: str, tokens: list[str]) -> bool:
    """True when the masked text holds none of the person's values and no layer 1 hit the AI part blocks on."""
    if P.layer1_hits(text, P.LAST_SCAN):
        return False
    folded = P.fold(text)
    return not any(re.search(rf"(?<![\w]){re.escape(t)}(?![\w])", folded) for t in tokens)


def mask_cv(pages: list[dict], known_names: list[str] | None = None, extra_tokens: list[str] | None = None) -> dict:
    name = next((n for n in (known_names or []) if n), None) or find_name(pages)
    names = [n for n in [name, *(known_names or [])] if n]
    tokens = _name_tokens(names, extra_tokens or []) if names else []
    lines, spans, counts, held = [], [], {k: 0 for k in KINDS}, 0
    all_text = []
    for p in pages:
        for n, raw in enumerate(p.get("lines") or [], start=1):
            sp = _spans(raw, tokens)
            masked = _apply(raw, sp)
            hb = P.is_instruction(raw)
            held += hb
            for a, b, kind in sp:
                spans.append({"page": p["page"], "line": n, "start": a, "len": b - a, "kind": kind})
                counts[kind] += 1
            lines.append({"page": p["page"], "line": n, "line_id": line_id(p["page"], n), "text": masked,
                          "held_back": hb})
            if not hb:
                all_text.append(masked)
    ok = bool(name) and scan("\n".join(all_text), tokens)
    return {"lines": lines, "spans": spans, "counts": counts, "name": name, "scan_ok": ok, "held_back": held,
            "version": VERSION}
