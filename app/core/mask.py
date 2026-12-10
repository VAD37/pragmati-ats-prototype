"""The mask step, pure (security design question 3: four layers, no AI call; question 7: instruction lines).

    m = mask_cv(pages, known_names, extra_tokens, known_values)
        known_values  {"email": [...], "phone": [...]}: the person's own stored email and phone. Each is hidden as
                      an exact value, however it is written, and the last scan fails if one is left.
    m["lines"]   masked lines with their original coordinates and whether they were held or outside the allowlist
    m["spans"]   [{page, line, start, len, kind}]          what was replaced, on the original line
    m["counts"]  {kind: n}                                  for the cv.identity_hidden event
    m["name"]    the name found, or None (then the CV stops with no_name_found)
    m["scan_ok"] the last scan found nothing of the person's values and no layer 1 hit the AI part blocks on

A name in a script the name finder does not read (Chinese, Japanese, Korean) gives no name: the CV stops with
no_name_found until a person types it. Nothing goes to the AI in between.
"""

from __future__ import annotations

import re

from app.core import patterns as P

VERSION = "mask.v7"
KINDS = ("name", "email", "phone", "id_number", "link", "address", "birth_date", "pay", "employer")
MARK = {
    "name": "[NAME]",
    "email": "[EMAIL]",
    "phone": "[PHONE]",
    "id_number": "[ID]",
    "link": "[LINK]",
    "address": "[ADDRESS]",
    "birth_date": "[BIRTH DATE]",
    "pay": "[PAY]",
    "employer": "[EMPLOYER]",
    "referee": "[NAME]",
}
# A referee is another person a CV lists (row 53). Stored as kind "name" with found_by "referee" (the table's kind list
# is fixed); hidden from the AI and from every shared level, since it is never the person's own name to show.
# What the AI is not shown: the person's identity. The employer is not in it (a guest at the anonymous level does not
# see it, `floors.py`; the scoring does, it needs the roles). The one place this is set (decision of 5 Dec, gate 4).
AI_KINDS = tuple(k for k in KINDS if k != "employer")
HEADINGS = {
    "curriculum vitae",
    "resume",
    "résumé",
    "cv",
    "contact",
    "profile",
    "summary",
    "experience",
    "education",
    "skills",
    "work experience",
    "thông tin cá nhân",
    "sơ yếu lý lịch",
    "hồ sơ",
    "kinh nghiệm",
    "học vấn",
    "kỹ năng",
    "personal details",
    "objective",
    "mục tiêu",
    "references",
    "certificates",
    "languages",
}
_ALLOWED_SECTIONS = {
    "experience", "work experience", "professional experience", "relevant experience", "employment",
    "employment history", "work history", "career history", "kinh nghiem", "kinh nghiem lam viec",
    "qua trinh cong tac", "qua trinh lam viec",
    "skills", "technical skills", "key skills", "core skills", "skills and tools", "competencies", "ky nang",
    "ky nang chuyen mon", "ky nang nghe nghiep", "ky nang ky thuat",
    "education", "education and training", "educational background", "academic background", "qualifications",
    "hoc van", "trinh do hoc van", "trinh do chuyen mon", "dao tao", "bang cap",
    "experiance", "educaton", "certifcates", "selected projects and activities", "du an va hoat dong tieu bieu",
    "currently learning", "dang hoc them",
    "projects", "selected projects", "personal projects", "professional projects", "du an", "du an tieu bieu",
    "certificates", "certifications", "licenses and certifications", "chung chi",
    "languages", "language skills", "foreign languages", "ngon ngu", "ngoai ngu",
}  # fmt: skip
_OTHER_SECTIONS = {
    "emergency contact", "emergency contacts", "next of kin", "family contacts", "on call contacts",
    "personal contacts", "family information", "lien he khan cap", "thong tin gia dinh",
    "sumary", "thong tin chung", "key facts", "personal interests", "referee", "reference",
    "about", "about me", "overview", "personal information", "personal info", "personal profile", "profile summary",
    "professional summary", "career objective", "contact information", "contact details", "references available",
    "referees", "interests", "hobbies", "activities", "awards", "publications", "additional information",
    "other information", "sex", "gender", "thong tin", "thong tin lien he", "lien he", "nguoi tham chieu",
    "nguoi tham khao", "nguoi gioi thieu", "thong tin tham chieu", "tham chieu", "so thich", "hoat dong",
    "thong tin bo sung", "thong tin khac", "gioi thieu", "gioi thieu ban than", "muc tieu nghe nghiep",
} | {P.fold(h) for h in HEADINGS} - _ALLOWED_SECTIONS  # fmt: skip
_SECTION_PREFIX = re.compile(r"^[ \t]*[#•▪*·–—-]*[ \t]*(?:\d{1,2}[.)][ \t]+)?")
_CONTACT_LABEL = re.compile(
    r"^\s*(?:e[ -]?mail|(?:mobile |cell |home )?(?:phone|tel)|mobile|sdt|dien thoai|mail|"
    r"passport(?: (?:no\.?|number))?|national id(?: (?:no\.?|number))?|id number|cmnd|cccd|"
    r"marital status|nationality|religion|gioi tinh|hon nhan|quoc tich|ton giao|"
    r"ho chieu|can cuoc(?: cong dan)?|(?:date of |year of )?birth|dob|ngay sinh|nam sinh)"
    r"[ \t]*[:：=]"
)
# One word of a name: "Nguyễn", "O'Brien", "Jean-Luc", "McDonald", "García". Then the small words inside a name.
WORD = re.compile(r"^(?:Mc|Mac|[A-ZĐÀ-Ỹ]['’])?[A-ZĐÀ-Ỹ][a-zà-ỹđ'’.]*(?:-[A-ZĐÀ-Ỹ][a-zà-ỹđ'’.]*)*$")
PARTICLES = {
    "van",
    "von",
    "der",
    "den",
    "de",
    "del",
    "della",
    "di",
    "da",
    "dos",
    "du",
    "la",
    "le",
    "bin",
    "binti",
    "ibn",
    "al",
    "el",
    "ter",
    "ten",
}
# Syllables that are a name and an everyday word at once ("Bình An": an toàn, bình tĩnh). Alone, such a token is not
# hidden inside a common phrase or a place name below; as part of the whole name, or anywhere else, it still is.
COMMON_SYLLABLES = {"an", "binh", "anh", "duc", "hoa", "lan", "hanh", "phuc", "tam", "thanh", "long", "nam", "hai",
                    "trung", "nhan", "thien", "tien", "hong", "linh", "chi", "bao", "huong", "lien", "mai", "dung",
                    "lam", "hoc"}  # fmt: skip
COMMON_PHRASES = {
    "an toan", "an tam", "an ninh", "an nhien", "an cu", "binh tinh", "binh thuong", "binh luan", "binh dang",
    "binh quan", "binh chon", "hoa dong", "hoa hop", "hanh dong", "hanh chinh", "hanh trinh", "tam ly", "tam huyet",
    "thanh cong", "thanh cong", "thanh toan", "thanh vien", "thanh pho", "long tin", "nam bat", "nhan vien",
    "nhan su", "nhan dien", "tien do", "tien trinh", "tien bo", "bao cao", "bao mat", "bao ve", "bao hanh",
    "linh hoat", "chi tiet", "chi phi", "chi nhanh", "dung hop", "mai sau", "trung tam", "trung binh", "trung thuc",
    "an sla", "anh van", "lam viec", "lam chu", "lam quen", "lam ro", "lam tai", "lam tot", "hoc hoi", "hoc tap",
    "hoc van", "hoc may", "hoc sau", "dang hoc", "dai hoc", "tin hoc", "khoa hoc",
    # places
    "thu duc", "binh thanh", "binh tan", "binh duong", "binh chanh", "binh phuoc", "binh thuan", "binh dinh",
    "an giang", "an phu", "an khanh", "long an", "tan binh", "hoa binh", "hoa khanh", "hoa cuong", "hai chau",
    "hai ba trung", "ha dong", "nam dinh", "thanh hoa", "thanh xuan", "tam ky", "long xuyen", "long bien",
    "duc trong", "duc hoa", "duc hue", "my duc", "phuc yen", "tien giang", "lien chieu", "huong tra", "huong thuy",
}  # fmt: skip
SEP = r"(?:[^\w\n]|_){0,3}"  # what may stand between two digits of a phone or two parts of an email


def line_id(page: int, line: int) -> str:
    return f"p{page}.{line:02d}"


def _section(text: str) -> str:
    head = re.split(r"[:：|]", _SECTION_PREFIX.sub("", text), maxsplit=1)[0]
    if len(head) > 55:
        return ""
    return re.sub(r"[^\w]+", " ", P.fold(head).replace("&", " and ")).strip()


_PERSON_CONTACT = re.compile(
    r"\b(?:references?|referees?|references? available|point of contact|emergency contact|next of kin|"
    r"report(?:s|ed|ing)? (?:directly )?to|under (?:the )?(?:supervision|management) of|"
    r"(?:line |direct |former |reporting )?(?:manager|supervisor|mentor)\s*[:=–—-]|"
    r"nguoi (?:tham chieu|tham khao|gioi thieu|huong dan|quan ly|phu trach)|cap tren|"
    r"bao cao (?:truc tiep )?(?:cho|voi)|quan ly truc tiep|lien he (?:xac minh|tham chieu)|"
    r"(?:manager|mentor|boss|supervisor|sep|cap tren|truong nhom)(?: cu| truc tiep| cua toi)?\s*[:=–—-]|"
    r"sep (?:cu|truc tiep|cua toi|ten|la)\b)"
)
_SECTION_TITLE = re.compile(r"^[A-ZÀ-ỸĐ][A-ZÀ-ỸĐ -]{3,53}[:：]?$")


def _unlisted_heading(text: str) -> bool:
    title = text.strip()
    return bool(_SECTION_TITLE.fullmatch(title) and any(len(w) >= 6 for w in title.split()))


def allowed_lines(lines: list[str]) -> list[bool]:
    """Experience, projects and qualification sections, in document order across page breaks."""
    allowed = False
    keep = []
    for n, text in enumerate(lines):
        section = _section(text)
        if section in _ALLOWED_SECTIONS:
            allowed = True
        elif section in _OTHER_SECTIONS or (_unlisted_heading(text) and not _dated(lines, n)):
            allowed = False
        folded = P.fold(text) if allowed else ""
        keep.append(allowed and not _CONTACT_LABEL.match(folded) and not _PERSON_CONTACT.search(folded))
    return keep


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
            section = _section(t)
            if section in _ALLOWED_SECTIONS:
                return None
            if any(c.isdigit() for c in t) or len(t) > 50 or section in _OTHER_SECTIONS:
                continue
            words = t.split(" ")
            if (
                2 <= len(words) <= 5
                and WORD.match(words[0])
                and WORD.match(words[-1])
                and not t.isupper()
                and all(WORD.match(w) or w in PARTICLES for w in words[1:-1])
            ):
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


Values = list[tuple[str, re.Pattern[str]]]


def value_patterns(values: dict[str, list[str]] | None) -> Values:
    """The person's own stored email and phone as exact values, however they are written in the CV.

    An email also matches with "(at)" and "(dot)" or spaces around its marks. A phone is matched on its last nine
    digits with up to three marks between any two (so 0912.345.678, 0 9 1 2 ... and +84 912 345 678 are one
    number), together with the country or trunk digits before them."""
    out: Values = []
    for v in (values or {}).get("email") or []:
        v = (v or "").strip()
        if "@" not in v or len(v) < 5:
            continue
        local, _, domain = v.partition("@")
        dom = rf"{SEP}(?:\.|dot){SEP}".join(re.escape(x) for x in domain.split(".") if x)
        out.append(
            ("email", re.compile(rf"(?<![\w.+-]){re.escape(local)}{SEP}(?:@|at){SEP}{dom}(?![\w-])", re.IGNORECASE))
        )
    for v in (values or {}).get("phone") or []:
        digits = re.sub(r"\D", "", v or "")
        if len(digits) < 7:
            continue
        tail = SEP.join(digits[-9:])
        out.append(("phone", re.compile(rf"(?<![\w])(?:[+(]{{0,2}}\d{{1,4}}{SEP})?{tail}(?!\d)")))
    return out


def _common_use(folded: str, a: int, b: int) -> bool:
    """A name token that is also a common word, standing in a common phrase or a place name ("an toàn", "Thủ Đức")."""
    before = re.search(r"([^\W\d_]+)[ \t]+$", folded[max(0, a - 40) : a])
    after = re.match(r"[ \t]+([^\W\d_]+)", folded[b : b + 40])
    tok = folded[a:b]
    return bool(
        (after and f"{tok} {after.group(1)}" in COMMON_PHRASES)
        or (before and f"{before.group(1)} {tok}" in COMMON_PHRASES)
    )


def _dated(lines: list[str], n: int) -> bool:
    """This line or one next to it holds a date range: the line belongs to a dated entry."""
    return any(P.DATE_RANGE.search(lines[i]) for i in range(max(0, n - 1), min(len(lines), n + 2)))


def _spans(
    text: str,
    tokens: list[str],
    values: Values | None = None,
    learned: list[str] | None = None,
    dated: bool = False,
    referees: list[tuple[int, int]] | None = None,
) -> list[tuple[int, int, str]]:
    found: list[tuple[int, int, str]] = []
    if P.BIRTH.search(text):
        return [(0, len(text), "birth_date")]
    if P.PAY.search(text):
        return [(0, len(text), "pay")]
    if P.ADDRESS.search(text):
        return [(0, len(text), "address")]
    # In this order: of two finds on the same characters the first kind wins (12 digits in a row: an id number).
    for kind, rx in (
        *(values or []),
        ("email", P.EMAIL),
        ("link", P.LINK),
        ("id_number", P.ID_NUMBER),
        ("phone", P.PHONE),
    ):
        found += [(m.start(), m.end(), kind) for m in rx.finditer(text)]
    folded = P.fold(text)
    for tok in tokens:
        for m in re.finditer(rf"(?<![^\W_]){re.escape(tok)}(?![^\W_])", folded):
            if tok in COMMON_SYLLABLES and _common_use(folded, m.start(), m.end()):
                continue
            found.append((m.start(), m.end(), "name"))
    for rx in (P.HANDLE,):
        found += [(m.start("h"), m.end("h"), "link") for m in rx.finditer(text)]
    found += [(m.start(), m.end(), "link") for m in P.SOCIAL_HANDLE.finditer(text)]
    found += [(m.start(), m.end(), "link") for m in P.IMAGE_FILE.finditer(text)]
    found += [(m.start(), m.end(), "address") for m in P.STREET.finditer(text)]
    found += [(a, b, "referee") for a, b in referees or []]
    for rx in P.EMPLOYER:
        found += [(m.start(), m.end(), "employer") for m in rx.finditer(text)]
    found += [(a, b, "employer") for a, b in P.employer_spans(text, dated)]
    for emp in learned or []:  # an employer found on one line is hidden wherever else this CV writes it
        found += [
            (m.start(), m.end(), "employer") for m in re.finditer(rf"(?<![\w]){re.escape(P.fold(emp))}(?![\w])", folded)
        ]
    # Keep the earliest, then the longest; drop what overlaps a kept span. An employer span gives way to any other
    # kind on the same characters (a name inside "Nguyen Group" stays a name).
    found.sort(key=lambda s: (s[0], -(s[1] - s[0])))
    kept: list[tuple[int, int, str]] = []
    for s in [f for f in found if f[2] != "employer"] + [f for f in found if f[2] == "employer"]:
        if s[1] <= s[0]:
            continue
        if any(s[0] < k[1] and k[0] < s[1] for k in kept):
            continue
        kept.append(s)
    return sorted(kept)


def _apply(text: str, spans: list[tuple[int, int, str]]) -> str:
    out, at = [], 0
    for a, b, kind in spans:
        out.append(text[at:a])
        out.append(MARK[kind])
        at = b
    out.append(text[at:])
    return "".join(out)


def scan(text: str, tokens: list[str], values: Values | None = None, referees: list[str] | None = None) -> bool:
    """True when the masked text holds none of the person's values and no layer 1 hit the AI part blocks on, and no
    referee's name is left (one the mask step found, or one the referee rules still find in the text)."""
    # A form feed ends a page: the referee rules run per page, as the mask step does (a references heading at the end
    # of one page must not reach the first lines of the next).
    pages = text.split("\f")
    text = text.replace("\f", "\n")
    normalized = P.normalize_text(text)
    if any(
        P.layer1_hits(t, P.LAST_SCAN) or P.SOCIAL_HANDLE.search(t) or any(rx.search(t) for _, rx in values or [])
        for t in {text, normalized}
    ):
        return False
    if any(any(P.referee_spans(pg.split("\n"))) for pg in pages):
        return False
    folded = P.fold(text)
    if any(re.search(rf"(?<![\w]){re.escape(P.fold(r))}(?![\w])", folded) for r in referees or [] if r):
        return False
    return not any(
        not (t in COMMON_SYLLABLES and _common_use(folded, m.start(), m.end()))
        for t in tokens
        for m in re.finditer(rf"(?<![^\W_]){re.escape(t)}(?![^\W_])", folded)
    )


def learned_employers(pages: list[dict]) -> list[str]:
    """The employer names this CV writes where only the position tells (after a dash, on a dated line).
    Only those: a name found by a suffix word ("Senior Software", "AWS Certified Solutions") or after a bare "at"
    ("Good at English") is not carried to other lines."""
    out: dict[str, str] = {}
    for p in pages:
        ls = p.get("lines") or []
        for n, raw in enumerate(ls):
            for a, b in P.employer_spans(raw, _dated(ls, n), at=False):
                out.setdefault(P.fold(raw[a:b]), raw[a:b])
    return sorted(out.values(), key=len, reverse=True)


def mask_cv(
    pages: list[dict],
    known_names: list[str] | None = None,
    extra_tokens: list[str] | None = None,
    known_values: dict[str, list[str]] | None = None,
    kinds: tuple[str, ...] = AI_KINDS,
) -> dict:
    name = next((n for n in (known_names or []) if n), None) or find_name(pages)
    names = [n for n in [name, *(known_names or [])] if n]
    tokens = _name_tokens(names, extra_tokens or []) if names else []
    values = value_patterns(known_values)
    lines, spans, counts, held = [], [], {k: 0 for k in KINDS}, 0
    all_text = []
    allowed = iter(allowed_lines([line for p in pages for line in (p.get("lines") or [])]))
    learned = learned_employers(pages)
    ref_names: list[str] = []
    for p in pages:
        plines = p.get("lines") or []
        refs = P.referee_spans(plines)
        page_text: list[str] = []
        for n, raw in enumerate(plines, start=1):
            ref_names += [raw[a:b] for a, b in refs[n - 1]]
            sp = _spans(raw, tokens, values, learned, _dated(plines, n - 1), refs[n - 1] + P.honorific_spans(raw))
            masked = _apply(raw, [s for s in sp if s[2] in kinds or s[2] == "referee"])
            hb = P.is_instruction(raw)
            outside = not next(allowed)
            held += hb
            for a, b, kind in sp:
                spans.append(
                    {
                        "page": p["page"],
                        "line": n,
                        "start": a,
                        "len": b - a,
                        "kind": "name" if kind == "referee" else kind,
                        "found_by": "referee" if kind == "referee" else "pattern",
                    }
                )
                counts["name" if kind == "referee" else kind] += 1
            lines.append(
                {
                    "page": p["page"],
                    "line": n,
                    "line_id": line_id(p["page"], n),
                    "text": masked,
                    "held_back": hb,
                    "ai_visible": not outside and not hb and bool(raw.strip()),
                }
            )
            page_text.append("" if hb else masked)
        all_text.append("\n".join(page_text))
    ok = bool(name) and scan("\f".join(all_text), tokens, values, ref_names)
    return {
        "lines": lines,
        "spans": spans,
        "counts": counts,
        "name": name,
        "scan_ok": ok,
        "held_back": held,
        "version": VERSION,
    }
