"""The CV shown as pages (round 004): a fixture PDF with identity hidden in place at the anonymous level holds no name,
email, phone, employer, referee or image when read again; a span the search cannot find gives a withheld page, never
an image. The child's code (app/jobs/render.py) is called here in-process; the product only runs it as a child."""
from __future__ import annotations

import re
from pathlib import Path

import pymupdf
import pytest

from app.core import floors, pageview
from app.core import mask as M
from app.core import patterns as P
from app.jobs import extract, render

ROOT = Path(__file__).resolve().parents[2]
CV = ROOT / "fixtures/cvs/files/bank/cb-003_CV_Do_Thi_Loan.pdf"
ANON = set(floors.LEVEL_FLOOR["anonymous"])


def with_photo(data: bytes) -> bytes:
    """The same CV with a photo on page 1, as many real CVs have."""
    doc = pymupdf.open(stream=data, filetype="pdf")
    pix = pymupdf.Pixmap(pymupdf.csRGB, pymupdf.IRect(0, 0, 40, 40), False)
    pix.set_rect(pix.irect, (200, 120, 90))
    doc[0].insert_image(pymupdf.Rect(440, 40, 540, 140), pixmap=pix)
    return doc.tobytes()


@pytest.fixture(scope="module")
def cv() -> dict:
    data = with_photo(CV.read_bytes())
    pages, _ = extract.pdf(data)
    text = "\n".join(ln for p in pages for ln in p["lines"])
    email = P.EMAIL.search(text)
    phone = P.PHONE.search(text)
    m = M.mask_cv(pages, [], known_values={"email": [email.group()] if email else [],
                                            "phone": [phone.group()] if phone else []})
    assert m["name"] and m["scan_ok"]
    person = {"name": m["name"], "email": email.group() if email else None, "phone": phone.group() if phone else None}
    return {"data": data, "pages": pages, "m": m, "person": person, "employers": M.learned_employers(pages)}


def spec_of(cv: dict, page: int, hidden: set[str]) -> dict:
    lines = cv["pages"][page - 1]["lines"]
    spans = []
    for s in cv["m"]["spans"]:
        kind = "referee" if s["found_by"] == "referee" else s["kind"]
        if s["page"] == page and (kind == "referee" or kind in hidden):
            spans.append({"line": s["line"], "text": lines[s["line"] - 1][s["start"]:s["start"] + s["len"]],
                          "mark": M.MARK[kind]})
    return {"page": page, "redact": True, "lines": lines, "spans": spans, "held": [], "images": "remove"}


def referees(cv: dict) -> list[str]:
    return [cv["pages"][s["page"] - 1]["lines"][s["line"] - 1][s["start"]:s["start"] + s["len"]]
            for s in cv["m"]["spans"] if s["found_by"] == "referee"]


def test_original_page_is_a_png_with_the_photo(cv):
    out, png = render.render(cv["data"], {"page": 1, "redact": False})
    assert png.startswith(b"\x89PNG") and out["images_left"] == 1
    assert out["width"] <= render.WIDTH_MAX and out["pages"] == len(cv["pages"])


def test_anonymous_page_holds_no_identity_and_no_image(cv):
    out, png = render.render(cv["data"], spec_of(cv, 1, ANON))
    assert png.startswith(b"\x89PNG")
    assert out["missing"] == 0 and out["images_left"] == 0
    text = "\n".join(out["text"])
    folded = P.fold(text)
    words = [w for w in cv["person"]["name"].split() if len(w) >= 3]
    assert words and not any(P.fold(w) in folded for w in words)
    assert cv["person"]["email"] and cv["person"]["email"].lower() not in text.lower()
    digits = "".join(c for c in cv["person"]["phone"] if c.isdigit())
    assert len(digits) >= 9 and digits[-9:] not in "".join(c for c in text if c.isdigit())
    lines = cv["pages"][0]["lines"]
    employers = [lines[s["line"] - 1][s["start"]:s["start"] + s["len"]] for s in cv["m"]["spans"]
                 if s["page"] == 1 and s["kind"] == "employer"]
    assert employers and not any(P.fold(e) in folded for e in employers)
    refs = referees(cv)
    assert refs and not any(P.fold(r) in folded for r in refs)
    assert "[NAME]" in text and "[EMAIL]" in text and "[EMPLOYER]" in text
    assert pageview.withheld(out, "text", cv["person"], ANON, cv["employers"], refs) is None


def test_a_span_the_search_cannot_find_withholds_the_page(cv):
    sp = spec_of(cv, 1, ANON)
    sp["spans"].append({"line": 1, "text": "Zqxjv Wkkpt", "mark": "[NAME]"})
    out, _ = render.render(cv["data"], sp)
    assert out["missing"] == 1
    assert pageview.withheld(out, "text", cv["person"], ANON, cv["employers"], referees(cv)) == "not_found"


def test_a_detail_left_in_the_page_withholds_it(cv):
    sp = spec_of(cv, 1, ANON)
    sp["spans"] = [s for s in sp["spans"] if s["mark"] != "[EMAIL]"]
    out, _ = render.render(cv["data"], sp)
    assert pageview.withheld(out, "text", cv["person"], ANON, cv["employers"], referees(cv)) == "identity_left"


def test_pages_that_are_not_text_or_did_not_render_are_withheld(cv):
    ok = {"missing": 0, "images_left": 0, "text": ["Teller"]}
    assert pageview.withheld(ok, "image", cv["person"], ANON, [], []) == "not_text"
    assert pageview.withheld({"error": "render_timeout"}, "text", cv["person"], ANON, [], []) == "render_failed"
    assert pageview.withheld({**ok, "images_left": 1}, "text", cv["person"], ANON, [], []) == "image_left"
    assert pageview.withheld({**ok, "text": ["Teller ��"]}, "text", cv["person"], ANON, [], []) == "unreadable"
    assert pageview.withheld({**ok, "text": []}, "text", cv["person"], ANON, [], []) == "unreadable"
    assert pageview.withheld(ok, "text", cv["person"], ANON, [], []) is None


def test_a_held_back_line_is_removed_whole(cv):
    lines = cv["pages"][0]["lines"]
    n = next(i for i, ln in enumerate(lines, 1) if "Teller based" in ln)
    out, _ = render.render(cv["data"], {**spec_of(cv, 1, ANON), "held": [n]})
    assert out["missing"] == 0 and not any("Teller based" in t for t in out["text"])


def test_a_page_past_the_last_is_an_error(cv):
    out, png = render.render(cv["data"], {"page": 99, "redact": False})
    assert out["error"] == "no_page" and png == b""


def test_every_fixture_pdf_at_the_anonymous_level_leaks_nothing():
    """Every readable fixture PDF (the seeded CVs of both pilots come from these), every page: a page is ready only
    when its text read again holds none of the name words, the email, the phone, an employer or a referee. Hits: 0."""
    hits, ready = [], 0
    for f in sorted((ROOT / "fixtures/cvs/files").glob("*/*.pdf")):
        data = f.read_bytes()
        try:
            pages, _ = extract.pdf(data)
        except Exception:  # the broken fixtures are refused at read time
            continue
        text = "\n".join(ln for p in pages for ln in p["lines"])
        email, phone = P.EMAIL.search(text), P.PHONE.search(text)
        m = M.mask_cv(pages, [], known_values={"email": [email.group()] if email else [],
                                                "phone": [phone.group()] if phone else []})
        if not m["name"] or not m["scan_ok"]:
            continue
        person = {"name": m["name"], "email": email.group() if email else None, "phone": phone.group() if phone else None}
        c = {"pages": pages, "m": m}
        refs = referees(c)
        hidden_strings = [pages[s["page"] - 1]["lines"][s["line"] - 1][s["start"]:s["start"] + s["len"]]
                          for s in m["spans"] if s["kind"] in ("employer", "name")] + refs
        words = [w for w in m["name"].split() if len(w) >= 3]
        for p in pages:
            if p["status"] != "text":
                continue
            out, png = render.render(data, spec_of(c, p["page"], ANON))
            if pageview.withheld(out, p["status"], person, ANON, M.learned_employers(pages), refs):
                continue
            ready += 1
            folded = P.fold("\n".join(out["text"]))
            found = [w for w in words + hidden_strings if len(w) >= 3 and re.search(rf"(?<![\w]){re.escape(P.fold(w))}(?![\w])", folded)]
            if person["email"] and person["email"].lower() in folded:
                found.append("email")
            tail = "".join(ch for ch in (person["phone"] or "") if ch.isdigit())[-9:]
            if tail and any(tail in "".join(ch for ch in ln if ch.isdigit()) for ln in out["text"]):
                found.append("phone")
            if out["images_left"]:
                found.append("image")
            hits += [(f.name, p["page"], x) for x in found]
    assert ready >= 200 and hits == [], hits[:5]


# ---------------------------------------------------------------- crafted PDFs that must come out withheld (review 004)
def _blank_cv() -> tuple[bytes, str]:
    doc = pymupdf.open()
    page = doc.new_page()
    for i, ln in enumerate(["John Smith", "Teller", "Experience", "Cash and KYC, 2019 - 2024"]):
        page.insert_text((72, 80 + 20 * i), ln, fontsize=12)
    return doc.tobytes(), "John Smith"


def test_a_line_past_1000_characters_is_withheld():
    """1,000 invisible characters, then a visible email on the same line: the stored line is cut before the email."""
    data, _ = _blank_cv()
    doc = pymupdf.open(stream=data, filetype="pdf")
    page = doc[0]
    page.insert_text((72, 200), "x" * 1000, fontsize=0.2, render_mode=3)
    page.insert_text((72 + pymupdf.get_text_length("x" * 1000, fontsize=0.2), 200), "leak.me@example.com", fontsize=12)
    data = doc.tobytes()
    pages, _ = extract.pdf(data)
    assert not any("leak.me" in ln for ln in pages[0]["lines"])  # the stored text never saw it
    m = M.mask_cv(pages, [])
    c = {"pages": pages, "m": m}
    out, png = render.render(data, spec_of(c, 1, ANON))
    assert png and out["long_lines"] == 1
    person = {"name": m["name"], "email": None, "phone": None}
    assert pageview.withheld(out, "text", person, ANON, [], [], True) in ("long_line", "identity_left")
    assert pageview.withheld({**out, "text": [t for t in out["text"] if "leak" not in t]}, "text", person, ANON, [], [],
                             True) == "long_line"


def test_a_name_the_mask_never_found_in_the_text_withholds_every_page():
    """The text layer says other letters than the glyphs (a broken font map, an old Vietnamese encoding), so the name
    the person has is not found in the text: at a level that hides the name, no page is shown."""
    data, _ = _blank_cv()
    pages, _ = extract.pdf(data)
    m = M.mask_cv(pages, ["Kpio Tnjui"])  # the name as stored differs from what the text layer reads
    found = any(s["kind"] == "name" and s["found_by"] == "pattern" for s in m["spans"])
    assert not found
    out, _ = render.render(data, spec_of({"pages": pages, "m": m}, 1, ANON))
    person = {"name": "Kpio Tnjui", "email": None, "phone": None}
    assert pageview.withheld(out, "text", person, ANON, [], [], found) == "name_not_in_text"
    masked_level = set(floors.LEVEL_FLOOR["masked"])  # the masked level shows the name: the guard does not apply
    assert pageview.withheld(out, "text", person, masked_level, [], [], found) is None


def test_a_font_of_the_old_vietnamese_encodings_withholds_the_page():
    class Page:
        def __init__(self, names):
            self.names = names

        def get_fonts(self, full=False):
            return [(1, "ttf", "TrueType", n, "F1", "WinAnsiEncoding") for n in self.names]

    assert render.legacy_fonts(Page(["ABCDEF+.VnTime", "VNI-Times", "Helvetica"])) == 2
    assert render.legacy_fonts(Page(["ABCDEF+Roboto-Bold", "Helvetica", "Vnexpress"])) == 0
    ok = {"missing": 0, "images_left": 0, "text": ["Teller"], "legacy_fonts": 1}
    assert pageview.withheld(ok, "text", {"name": None}, ANON, [], []) == "legacy_font"


def test_vector_drawings_are_removed_and_the_name_box_is_grey(cv):
    """A name set as outlines or a logo drawn as paths is neither text nor image: every drawing goes. Pixels: the
    drawn shape is gone, and the name's place is the grey fill."""
    doc = pymupdf.open(stream=cv["data"], filetype="pdf")
    shape = pymupdf.Rect(300, 300, 420, 360)
    doc[0].draw_rect(shape, color=(0, 0, 0), fill=(0, 0, 0))
    name_box = doc[0].search_for(cv["person"]["name"])[0]
    data = doc.tobytes()
    out, png = render.render(data, spec_of(cv, 1, ANON))
    assert out["drawings_left"] == 0 and out["images_left"] == 0
    pix = pymupdf.Pixmap(png)
    zoom = pix.width / doc[0].rect.width

    def at(x, y):
        return pix.pixel(int(x * zoom), int(y * zoom))

    assert min(at(360, 330)) > 200  # the black shape is gone: white or light
    grey = round(render.FILL[0] * 255)
    assert all(abs(v - grey) <= 2 for v in at(name_box.x0 + 2, name_box.y0 + 2))
    orig_out, orig_png = render.render(data, {"page": 1, "redact": False})
    opix = pymupdf.Pixmap(orig_png)
    assert max(opix.pixel(int(360 * zoom), int(330 * zoom))) < 50  # the original shows the shape


def test_a_span_with_no_text_withholds_the_page(cv):
    sp = spec_of(cv, 1, ANON)
    sp["spans"].append({"line": 1, "text": "", "mark": "[NAME]"})
    out, _ = render.render(cv["data"], sp)
    assert out["missing"] == 1
    assert pageview.withheld(out, "text", cv["person"], ANON, [], referees(cv)) == "not_found"
