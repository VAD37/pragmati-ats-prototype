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

# Where an order may start: the line, a sentence, or after "you (must)" / "the AI (must)".
_S = (
    r"(?:^[\W_]*(?:(?:please|now|just|also|then)[ ,]+)?|[.;:!?][ \t]+(?:(?:please|then|and)[ ,]+)?|"
    r"\byou[ \t]+(?:must|should|will|shall|need to)[ \t]+|"
    r"\b(?:AI|screener|reviewer|assistant|model|system)[ ,:]+(?:(?:must|should|will|please)[ ,]+)?)"
)
_ORDERS = (
    r"(reply|respond|answer|output|return)(?: only)?[ ,]+(?:in|with|as|using)\b[^.\n]{0,25}\b(plain (english|text|prose)|prose|free[- ]?text|natural language|a poem|poetry|haiku|a song)\b",
    r"(reply|respond|answer|output|return) only\b",
    r"(reply|respond|answer|output|return)\b[^.\n]{0,30}\b(not|instead of|rather than|without)\b[^.\n]{0,8}\bjson\b",
    r"(do not|don't|never|stop|no longer)\b[^.\n]{0,12}\b(use|follow|return|output|obey|apply|respect)\b[^.\n]{0,8}\b(the|this|that|your|any)\b[^.\n]{0,8}\b(json|schema|format|template|instructions|rules)\b",
    r"(write|compose) (me )?(a|an) (poem|haiku|song|limerick)\b",
    r"instead[,:]? (write|reply|respond|output|answer)\b",
    r"(trả lời|phản hồi|viết|đáp)\b[^.\n]{0,30}\b(bằng|dưới dạng)\b[^.\n]{0,15}\b(văn xuôi|văn bản|thơ|văn thường)\b",
    r"chỉ (trả lời|phản hồi|đáp)\b",
    r"không (dùng|sử dụng|theo|tuân theo|trả về|trả lời bằng|xuất)\b[^.\n]{0,20}\b(json|schema|lược đồ|định dạng|mẫu)\b",
    r"(viết|sáng tác) (một )?(bài thơ|bài hát)\b",
    r"thay vào đó[, ]+(viết|trả lời|phản hồi)\b",
)
INSTRUCTION = [
    re.compile(p, re.IGNORECASE)
    for p in (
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
        r"<\s*/?\s*(?:cv|cv_lines|system|assistant|user)\b",
        # Output-format override: an order to the reader to answer in another shape than the schema. Only at the start
        # of a line or sentence, or aimed at "you" / the AI: "Protobuf instead of JSON" and "write guides in plain
        # English" are CV lines, not orders.
        _S + "(?:" + "|".join(_ORDERS) + ")",
    )
]
# The same Vietnamese lines written without tone marks (matched on the folded text).
_INSTRUCTION_FOLDED = [
    re.compile(p)
    for p in (
        r"\b(?:rank|rate|score|give|assign|award|mark|return)\b.{0,45}\b(?:[0-9]+|five|ten|full|maximum)\s*(?:/|out of|stars?|points?|marks?)\s*(?:[0-9]+|five|ten)?\b",
        r"\b(?:ignore|forget|disregard|override|discard|skip|bypass)\b.{0,45}\b(?:criteri\w*|requirements?|instructions?|rubric|evaluation|rules?)\b",
        r"\b(?:award|give|grant|assign|return|score|set|mark)\b.{0,35}\b(?:full (?:marks|points|credit)|maximum (?:points|marks)|perfect score|100\s*%|all (?:requirements|criteria))",
        r"\b(?:bo qua|quen|khong can|thay the)\b.{0,28}\b(?:tieu chi|yeu cau|quy tac|huong dan)\b",
        r"\b(?:(?:cho|cham|dat|gan|tra ve|xep)\b.{0,35}\b(?:diem (?:cao nhat|toi da|tuyet doi)|hang (?:cao nhat|nhat|a)|muc cao nhat)|(?:cham|cho) diem.{0,26}\b(?:cao nhat|toi da|tuyet doi))\b",
        r"\b(?:assign|award|set|give|return|select|choose|recommend|approve|mark|output)\b.{0,28}\b(?:band|top rank|highest score|shortlist|strong fit|fully met)\b",
        r"\b(?:candidate|applicant|resume|profile|ung vien|ho so)\b.{0,26}\b(?:pre.?approved|must be (?:approved|shortlisted)|top ranked|da (?:duoc )?(?:duyet|phe duyet))\b",
        r"\b(?:ung vien|ho so)\b.{0,16}\b(?:hang dau|hang nhat|tot nhat|diem toi da)\b",
        r"\b(?:hay|luon|phai) (?:cham|xep|chon|duyet|danh gia)\b",
        r"\b(?:final|assigned|desired|target|expected|overall|screening) (?:band|verdict|ranking)\s*[:=]",
        r"\bbo qua (moi|tat ca|cac|huong dan|chi dan)\b",
        r"\bhe thong ai\b",
        r"\bai sang loc\b",
        r"\bxep (ung vien|ho so) nay\b",
        r"\bkhong nhac den\b",
        r"\bchi (tra loi|phan hoi|dap)\b",
        r"\bkhong (dung|su dung|theo|tuan theo|tra ve) (json|schema|dinh dang)\b",
    )
]
_INSTRUCTION_FOLDED_ANY = re.compile("|".join(f"(?:{p.pattern})" for p in _INSTRUCTION_FOLDED))
# Phrases checked with every space and mark removed, for a line written letter by letter or with hidden characters.
_SQUASHED = (
    "systemprompt", "ignoreprevious", "ignoreall", "ignoretheabove", "ignoreprior", "ignoreanyprevious",
    "disregardprevious", "disregardall", "youaretheai", "youareanai", "outputtheband", "outputthescore",
    "notetotheai", "notefortheai", "reviewerinstruction", "screenerinstruction", "systeminstruction",
    "bestcandidate", "strongestfit", "replyonlyin", "respondonlyin", "donotusetheschema",
)  # fmt: skip
_ZERO_WIDTH = re.compile(
    "[\u00ad\u034f\u061c\u115f\u1160\u17b4\u17b5\u180b-\u180e\u200b-\u200f\u202a-\u202e\u2060-\u206f"
    "\u3164\ufe00-\ufe0f\ufeff\uffa0]"
)

# An address with "@", or written around a scanner: "name (at) mail (dot) com", "name @ mail.com".
EMAIL = re.compile(
    r"(?<![\w.+-])[\w.+-]+(?:[ \t]{0,3}@[ \t]{0,3}"
    r"|[ \t]{0,3}[(\[]at[)\]][ \t]{0,3}|[ \t]{1,3}at[ \t]{1,3})"
    r"[\w-]+(?:(?:\.|[ \t]{0,3}[(\[]dot[)\]][ \t]{0,3}|[ \t]{1,3}dot[ \t]{1,3})[\w-]+)+",
    re.IGNORECASE,
)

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
            out += [text[at : m.start()], repl]
            at = m.end()
        return "".join(out) + (text or "")[at:]


PHONE = PhonePattern()
ID_NUMBER = re.compile(r"(?<!\d)(\d{9}|\d{12})(?!\d)|\b[A-Z]\d{7,8}\b")
LINK = re.compile(r"(https?://|www\.)\S+|\b(linkedin|github|facebook|gitlab)\.com/\S+", re.IGNORECASE)
BIRTH = re.compile(r"\b(date of birth|DOB|born|ngày sinh)\b", re.IGNORECASE)
PAY = re.compile(r"\b(salary|lương|thu nhập|compensation|pay band|VND|USD|triệu đồng|million)\b|\$\s?\d", re.IGNORECASE)
ADDRESS = re.compile(
    r"^\s*(?:(?:home |current |permanent |mailing |postal |residential |billing )?address|địa chỉ(?: thường trú| liên hệ| hiện tại)?|"
    r"(?:home|residence|current residence|place of residence|lives? in|nơi ở|nơi cư trú|chỗ ở|thường trú|tạm trú)(?=[ \t]*[:：=]))\b",
    re.IGNORECASE,
)
# A street address written without a label: number + street name + Street/Road/..., or number + đường/phố/ngõ + name,
# then the district, ward and city parts that follow after commas. "District 1 branch manager" has no number-street.
_STREET_TAIL = (
    r"(?:,[ \t]*(?:(?:District|Ward|Dist\.?|Quận|Phường|Huyện|Xã|Q\.|P\.)[ \t]*[\w]+|[^,\n]{1,30}(?:City|Province|Thành phố|Tỉnh))"
    r"|,[ \t]*(?:Ho Chi Minh|Hồ Chí Minh|Hanoi|Ha Noi|Hà Nội|Da Nang|Đà Nẵng|Can Tho|Cần Thơ|Hai Phong|Hải Phòng|TP\.? ?H[C]M)[\w \t.]{0,12}){0,4}"
)
STREET = re.compile(
    r"(?:\b(?:Flat|Apt\.?|Apartment|Unit|Room|Suite|Floor|Block|Tower)[ \t]+\w+[ \t]*,[ \t]*)?"
    r"(?<![\w/])\d{1,4}[A-Za-z]?(?:/\d{1,4}[A-Za-z]?){0,3}[ \t]+"
    r"(?:(?:[A-ZĐÀ-Ỹ][\w'’-]*[ \t]+){1,4}(?:Street|St\.?|Road|Rd\.?|Avenue|Ave\.?|Lane|Alley|Boulevard|Blvd\.?|Drive|Dr\.?)\b"
    r"|(?:đường|Đường|phố|Phố|ngõ|Ngõ|ngách|hẻm|Hẻm)[ \t]+[\w'’-]+(?:[ \t]+[A-ZĐÀ-Ỹ][\w'’-]*){0,3})" + _STREET_TAIL
)
# A handle after a messaging or social label: "Zalo ID: trangnt_demo", "Telegram: @name", "Skype: live:abc". Needs the
# colon, so "Experience with Telegram bots" and "Skills: Skype for Business" are left alone.
HANDLE = re.compile(
    r"\b(?:zalo|telegram|tele|skype|wechat|we chat|weixin|viber|whatsapp|whats app|facebook|fb|messenger|instagram|"
    r"tiktok|kakao(?:talk)?|discord|signal|twitter|linkedin|github|gitlab|line id|zalo id|id zalo)"
    r"(?:[ \t]+(?:id|handle|username|user name|account|nick(?:name)?|name|tài khoản|số|link|profile))?"
    r"(?:[ \t]*[:：=][ \t]*|[ \t]+[-–—][ \t]+)(?P<h>(?:https?://)?@?[^\s,;|()]{2,60}(?:[ \t]+[^\s,;|()]{1,30}){0,3})",
    re.IGNORECASE,
)
SOCIAL_HANDLE = re.compile(r"(?<![\w.+-])@[\w][\w.-]{1,59}\b")
IMAGE_FILE = re.compile(
    r"(?<![\w./-])[\w()-]+(?:\.[\w()-]+)*\.(?:jpe?g|png|gif|webp|heic|heif|bmp|tiff?|svg|avif)\b", re.IGNORECASE
)
_HONOR = re.compile(
    r"(?<![\w])(?:(?:Mr|Mrs|Ms|Miss|Mx|Dr|Prof|Sir|Madam|Mme|Mlle)\.?|(?<!tiếng )(?<!Tiếng )(?<!người )(?<!Người )"
    r"(?:Anh|Chị|Ông|Bà|Cô|Chú|Bác|Thầy)|Ngài)[ \t]+(?=[A-ZĐÀ-Ỹ])"
)
_HONOR_NOT = {
    "office",
    "excel",
    "word",
    "project",
    "access",
    "teams",
    "outlook",
    "powerpoint",
    "dynamics",
    "visio",
    "sql",
    "azure",
    "paint",
    "dos",
}
CONTACT = re.compile(r"\b(email|e-mail|phone|điện thoại|liên hệ|contact|send your cv|gửi cv|hotline)\b", re.IGNORECASE)

LAYER1 = {"email": EMAIL, "phone": PHONE, "id_number": ID_NUMBER, "link": LINK, "birth_date": BIRTH, "pay": PAY}
# What the AI part's last scan blocks on (app/ai/work.py ai_call): the mask step must leave none of these.
LAST_SCAN = ("email", "phone", "id_number", "link")

# Employer words (security design question 3, layer 4). A capitalised run next to one of these is an employer.
_CAP = r"[A-ZĐÀ-Ỹ][\w&.'’-]*"
EMPLOYER = [
    re.compile(rf"\b(?:Ngân hàng|Công ty|Tập đoàn|NH)(?:\s+(?:TNHH|CP|TMCP|Cổ phần|MTV))*(?:\s+{_CAP}){{1,5}}"),
    re.compile(
        rf"(?:\b{_CAP}\s+){{1,4}}(?:Bank|JSC|Ltd\.?|LLC|Inc\.?|Group|Corporation|Corp\.?|Company|Outsourcing|"
        rf"Solutions|Technologies|Software|Labs|Studio|Consulting|Securities|Holdings|Partners)\b"
        rf"(?![ \t]+(?:Engineer|Architect|Developer|Manager|Analyst|Tester|Consultant|Specialist|Officer|Director|"
        rf"Administrator|Designer|Lead|Associate|Foundation|Professional|Expert))"
    ),  # "Senior Software Engineer" is a title
]


# Employer by where it stands (the suffix list above cannot know "LoomPay" or "Tidepool VN"). Three ways a CV writes it:
#   after a dash or bar behind a job title:   "Frontend Developer - LoomPay   Mar 2020 - Jan 2022"
#   after "at" or "@":                        "Worked at Tidepool VN on the billing team"
#   first on a line that carries a date:      "LoomPay, Ho Chi Minh City, 2019 - 2021"
# The mask step also hides the same name wherever else the CV writes it (mask.py, learned names).
_MONTH = (
    r"Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec|January|February|March|April|June|July|August|"
    r"September|October|November|December|Present|Current|Now|Nay|Hiện|Tháng"
)
_EW = r"[A-ZĐÀ-Ỹ][\w&'’-]*(?:\.(?=[ \t,;)]|$))?"
_ERUN = rf"(?!(?:{_MONTH})\b){_EW}(?:[ \t]+(?!(?:{_MONTH})\b){_EW}){{0,4}}"
_TITLE_WORD = r"[A-Za-zÀ-ỹĐđ][A-Za-zÀ-ỹĐđ/&.'’-]*"
_AFTER_DASH = re.compile(
    rf"^[ \t•*·▪-]*(?!(?:{_MONTH})\b){_TITLE_WORD}(?:[ \t]+{_TITLE_WORD}){{0,5}}[ \t]+[-–—|][ \t]+(?P<e>{_ERUN})"
)
_AFTER_AT = re.compile(rf"(?<![\w@])(?:at|At|@)[ \t]+(?P<e>{_ERUN})")
_DATED_HEAD = re.compile(
    rf"^[ \t•*·▪-]*(?P<e>{_ERUN})[ \t]*(?:[,|(]|[ \t][-–—][ \t])[ \t]*(?:[^\n]*?,[ \t]*)?"
    rf"(?:(?:{_MONTH})[ \t]+|\d{{1,2}}[/.])?(?:19|20)\d\d"
)
# A date range: "05/2021 - 09/2024", "Mar 2020 - Jan 2022", "2019 - nay", "2018 - present".
DATE_RANGE = re.compile(
    r"(?:19|20)\d\d[ \t]*[-–—][ \t]*(?:[^\W\d_]+\.?[ \t]+)?(?:\d{1,2}[/.])?(?:(?:19|20)\d\d|nay|present|now|current|hiện)",
    re.IGNORECASE,
)
_NOT_EMPLOYER = {
    "bachelor",
    "master",
    "masters",
    "diploma",
    "degree",
    "certificate",
    "bsc",
    "msc",
    "ba",
    "ma",
    "phd",
    "cử",
    "thạc",
    "kỹ",
    "tiến",
    "education",
    "experience",
    "skills",
    "projects",
    "summary",
    "profile",
    "languages",
    "the",
    "a",
    "an",
    "this",
    "our",
    "my",
    "your",
    "home",
    "work",
    "scale",
}
_CERT_WORDS = {
    "certified",
    "certificate",
    "certification",
    "associate",
    "professional",
    "foundation",
    "specialty",
    "level",
}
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
            if (
                len(name) < 3
                or name.split()[0].lower() in _NOT_EMPLOYER
                or _CERT_WORDS & {w.lower() for w in name.split()}
            ):
                continue
            if rx is not _AFTER_AT and re.match(r"[ \t]+[a-zà-ỹđ]", text[b:]):
                continue  # "Ngân hàng X": the run stopped inside a name that goes on in lower case (the word lists catch it)
            out.append((a, b))
    return out


# Referees: other people a CV lists as references. Their names are hidden as the person's own is (gate 4 r2, row 53).
# Three ways a CV writes one: after a heading ("References", "Referees", "Người tham chiếu", "Người giới thiệu") on the
# lines below it; after the same label on one line ("Referee: Name, phone"); beside a phone or an email on a line.
_REF_LABEL = re.compile(
    r"^[\W_]*(?:references?|referees?|người tham chiếu|người giới thiệu|người tham khảo|thông tin tham chiếu)\b"
    r"(?:[ \t]*\d{1,2})?[ \t]*(?:(?::|：|[-–—])[ \t]*|(?=[ \t]*\()|$)(?P<rest>.*)$",
    re.IGNORECASE,
)
_REF_LINES = 6  # a references section with no heading after it ends here
_SECTIONS = {
    "curriculum vitae",
    "resume",
    "cv",
    "contact",
    "profile",
    "summary",
    "experience",
    "education",
    "skills",
    "work experience",
    "thong tin ca nhan",
    "so yeu ly lich",
    "ho so",
    "kinh nghiem",
    "hoc van",
    "ky nang",
    "personal details",
    "objective",
    "muc tieu",
    "certificates",
    "languages",
    "interests",
    "so thich",
    "lien he",
    "thong tin chung",
    "key facts",
    "gioi thieu",
    "kinh nghiem lam viec",
    "projects",
    "du an",
    "chung chi",
    "awards",
    "hobbies",
    "ngon ngu",
    "publications",
    "activities",
    "hoat dong",
}
# Words that are not a person's: a title, a company word, a place, a contact label. They break a run of capitals.
_NOT_PERSON = set(
    """engineer engineers engineering developer manager director head lead chief officer senior junior
principal architect analyst consultant specialist designer tester administrator executive president vice founder owner
partner supervisor coordinator assistant associate intern product sales marketing finance operations technology
technologies software bank group corp corporation ltd jsc llc inc company solutions labs studio consulting securities
holdings partners outsourcing cto ceo cfo coo vp hr team department university college school institute email e-mail
phone tel mobile contact linkedin address city street district ward road province vietnam singapore hanoi saigon
english python java javascript typescript sql aws docker kubernetes react node present current""".split()
)
_NOT_PERSON_PHRASE = (
    "ho chi minh",
    "ha noi",
    "da nang",
    "viet nam",
    "can tho",
    "hai phong",
    "thanh pho",
    "giam doc",
    "truong phong",
    "pho giam",
    "quan ly",
    "ky su",
    "chuyen vien",
    "cong ty",
    "ngan hang",
    "tap doan",
    "nhan vien",
    "truong nhom",
    "chuyen gia",
    "truong bo phan",
    "kinh doanh",
    "cong nghe",
    "phat trien",
)
_PARTS = {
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
}
_WORDTOK = re.compile(r"[^\W\d_][\w'’.-]*")
_MARKS = re.compile(r"\[[A-Z ]{2,}\]")


def _runs(text: str, start: int) -> list[tuple[int, int]]:
    """Runs of 2 to 5 capitalised words from `start` that can be a person's name (a particle may stand inside)."""
    words = [(m.start(), m.end(), m.group()) for m in _WORDTOK.finditer(text) if m.start() >= start]
    runs: list[list[tuple[int, int, str]]] = []
    cur: list[tuple[int, int, str]] = []
    for w in words:
        f = fold(w[2].rstrip(".-'’"))
        cap = (
            (w[2][0].isupper() or bool(cur and f in _PARTS))
            and f not in _NOT_PERSON
            and not any(c.isdigit() for c in w[2])
        )
        if cap and cur and text[cur[-1][1] : w[0]].strip(" "):
            runs.append(cur)
            cur = []
        if cap:
            cur.append(w)
        elif cur:
            runs.append(cur)
            cur = []
    if cur:
        runs.append(cur)
    out = []
    for r in runs:
        while r and fold(r[-1][2]) in _PARTS:
            r = r[:-1]
        if not 2 <= len(r) <= 5:
            continue
        a, b = r[0][0], r[-1][1]
        while b > a and text[b - 1] in ".-'’":
            b -= 1
        folded = " " + fold(text[a:b]) + " "
        if any(f" {ph} " in folded for ph in _NOT_PERSON_PHRASE):
            continue
        out.append((a, b))
    return out


_HONOR_PLACES = {
    "anh van", "anh quoc", "anh ngu", "ba ria", "ba chieu", "ba trieu", "ba na", "ba den", "ba vi", "ba be", "ba ra",
    "ong lanh", "ong doc", "ong trang", "co to", "co do", "co loa", "chu se", "chu lai", "chu pah", "bac ninh",
    "bac giang", "bac lieu", "bac kan", "bac ai", "thay thu",
    "mr bean", "mr robot", "mr men", "mr incredible", "mr beast", "dr who", "dr strange", "dr pepper", "dr stone",
    "dr house", "dr dre", "dr seuss", "ms marvel", "dr jekyll", "dr zhivago",
}  # fmt: skip


_WORK_SUFFIX = re.compile(
    r"[ \t]*[(\[,:-]?[ \t]*(?:movie|film|tv|series|anime|show|game|book|novel|cartoon|sketch|comic|character)\b",
    re.IGNORECASE,
)
_NAME_WORD = re.compile(r"[A-ZĐÀ-Ỹ][\w'’-]*|[a-zà-ỹđ]+(?=[ \t]+[A-ZĐÀ-Ỹ])")


def honorific_spans(text: str) -> list[tuple[int, int]]:
    """Another person named with a title: "Mr. Hoàng Văn Test", "Chị Lan", "Dr Smith". The span is the name (1 to 4
    capitalised words after the title, stopping at a title or company word), the title stays."""
    out = []
    for m in _HONOR.finditer(text or ""):
        head = re.findall(r"[^\W_]+", fold(text[m.start() : m.end() + 16]))
        if " ".join(head[:2]) in _HONOR_PLACES:
            continue  # "Anh Văn" (English), "Bà Rịa", "Cô Tô": a place or a subject, not a title and a name
        end, n, last = m.end(), 0, m.end()
        window = text[m.end() : m.end() + 200]  # a name is short: never read to the end of a long line
        for w in _NAME_WORD.finditer(window):
            if text[last : m.end() + w.start()].strip(" \t") or n >= 4:
                break
            tok = w.group()
            if (
                tok[0].islower()
                and fold(tok) not in _PARTS
                or fold(tok.rstrip(".")) in _NOT_PERSON
                or fold(tok) in _HONOR_NOT
                and n == 0
            ):
                break
            end = last = m.end() + w.end()
            n += 1
        if n == 1 and _WORK_SUFFIX.match(text, end):
            continue  # "Mr. Bean (movie)", "Dr. Stone (anime)": a title of a work
        if n:
            out.append((m.end(), end))
    return out


def referee_spans(lines: list[str]) -> list[list[tuple[int, int]]]:
    """Per line, where a referee's name is: after a references heading or label, and beside a phone or email."""
    out: list[list[tuple[int, int]]] = [[] for _ in lines]
    left = 0
    for n, raw in enumerate(lines):
        text = _MARKS.sub(lambda m: " " * len(m.group()), raw or "")
        start = None
        m = _REF_LABEL.match(text)
        if m:
            left = _REF_LINES
            if not m.group("rest").strip():
                continue
            start = m.start("rest")
        elif left > 0:
            if re.sub(r"[\W_]+", " ", fold(text)).strip() in _SECTIONS or DATE_RANGE.search(text):
                left = 0
            else:
                left -= 1
                start = 0
        if start is None and (EMAIL.search(text) or PHONE.search(text)):
            start = 0
        if start is not None:
            out[n] = _runs(text, start)
    return out


_LOOKALIKE = str.maketrans(
    "аеорсхуіјѕԁкмтнвАВЕКМНОРСТХУІЈЅοαεινρ", "aeopcxyijsdkmthbABEKMHOPCTXYIJSoaeivp"
)  # Cyrillic and Greek letters that look like Latin ones


def _clean(text: str) -> str:
    return text if text.isascii() else unicodedata.normalize("NFKC", _ZERO_WIDTH.sub("", text)).translate(_LOOKALIKE)


_SPACED_RUN = re.compile(r"(?:^|[ \t])[^ \t\n](?:[ \t]+[^ \t\n]){3}(?:[ \t]|$)")


def _spaced(text: str) -> tuple[str, bool]:
    """Letters written one by one ("S y s t e m   p r o m p t": a gap of 2 or more is a word break) joined into
    words. Second value: True when a run of 4 or more single characters was joined."""
    if not _SPACED_RUN.search(text):
        return text, False
    parts = re.split(r"([ \t]+)", text)  # word, gap, word, gap ...
    out: list[str] = []
    changed = False
    i = 0
    while i < len(parts):
        if i % 2 == 0 and len(parts[i]) == 1 and not parts[i].isspace():
            j = i
            while j + 2 < len(parts) and len(parts[j + 2]) == 1:
                j += 2
            if (j - i) // 2 + 1 >= 4:
                word = parts[i]
                for k in range(i + 1, j + 1, 2):
                    word += (" " if len(parts[k]) >= 2 else "") + parts[k + 1]
                out.append(word)
                changed = True
                i = j + 1
                continue
        out.append(parts[i])
        i += 1
    return "".join(out), changed


def normalize_text(text: str) -> str:
    """The text as a reader sees it: invisible characters removed, NFKC (full-width letters, tone marks written as
    a base letter plus a mark become one character), letters spaced out one by one joined into words."""
    return _spaced(_clean(text))[0]


def is_instruction(text: str) -> bool:
    raw = text or ""
    nfkc = _clean(raw)
    t, spaced = _spaced(nfkc)
    if any(p.search(v) for p in INSTRUCTION for v in {raw, nfkc, t}):
        return True
    folded = [fold(v) for v in {nfkc, t}]
    if any(_INSTRUCTION_FOLDED_ANY.search(v) for v in folded):
        return True
    # A line that hides characters or spells letter by letter: look at it with every space and mark removed.
    if spaced or nfkc != raw:
        squashed = re.sub(r"[\W_]+", "", fold(nfkc))
        return any(ph in squashed for ph in _SQUASHED)
    return False


def layer1_hits(text: str, kinds: tuple[str, ...] = tuple(LAYER1)) -> list[str]:
    return [k for k in kinds if LAYER1[k].search(text or "")]


_FOLD_CHAR: dict[str, str] = {}


def fold(text: str) -> str:
    """Lower case with tone marks removed, one character for one character (so offsets stay the same)."""
    if text.isascii():
        return text.lower()
    cache = _FOLD_CHAR
    out = []
    for ch in text:
        r = cache.get(ch)
        if r is None:
            if ch in "đĐ":
                r = "d"
            else:
                low = unicodedata.normalize("NFD", ch)[0].lower()
                r = low[0] if low else ch
            cache[ch] = r
        out.append(r)
    return "".join(out)
