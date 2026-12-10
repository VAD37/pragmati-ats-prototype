"""Renders one page of a PDF to PNG, with identity hidden in place when asked. Runs ONLY as a child process
(app/core/pageview.py `render`), with the limits of intake.read_file: an empty environment, a memory cap, a time cap.

    python -m app.jobs.render      stdin:  one JSON line (the spec), then the PDF bytes
                                   stdout: one JSON line (the answer), then the PNG bytes (none on an error)

Spec: {"page": n (from 1), "redact": bool, "lines": [the page's stored lines, in order],
       "spans": [{"line": n, "text": "...", "mark": "[NAME]"}], "held": [line numbers], "images": "remove"|"keep"}
Answer: {"pages": page count, "text": [the page's whole lines read again after hiding], "missing": spans or held
         lines not found on the page, "images_left", "drawings_left", "long_lines" (over 1,000 characters),
         "legacy_fonts" (old Vietnamese encodings), "width", "height"} or {"error": code}.

Hiding: with "images": "remove", every image and every vector drawing goes first (text kept), so a photo, a logo or a
name set as outlines never shows. Then each span's text is searched for inside the box of its PDF line (the line whose
cleaned text equals the stored line; else the whole page), covered with a redaction that removes the text under it and
writes the mark in its place. A held-back line is removed whole. The caller decides from the answer whether the page
may be shown; this file decides nothing. The memory cap is set in `main`, before PyMuPDF is loaded.
"""

from __future__ import annotations

import json
import math
import re
import sys
from typing import Any

from app.jobs import extract

DPI = 110
WIDTH_MAX = 1240
HEIGHT_MAX = 4000
OUTPUT_PIXELS_MAX = 2_000_000
PNG_BYTES_MAX = 4 * 1024 * 1024
REDACTIONS_MAX = 512
FILL = (0.9, 0.9, 0.9)
INK = (0.25, 0.25, 0.25)
LINE_MAX = 1000  # extract.clean cuts a stored line here


def clean(s: str) -> str:
    """The same cleaning as extract.clean, for one line."""
    return re.sub(r"\s+", " ", s or "").strip()[:LINE_MAX]


def pdf_lines(page) -> list[tuple[str, object]]:
    """The page's lines as extract.py reads them (one per text line of a block, empty ones left out), with their box."""
    out = []
    import pymupdf

    for b in page.get_text("dict", flags=pymupdf.TEXTFLAGS_DICT & ~pymupdf.TEXT_PRESERVE_IMAGES)["blocks"]:
        if b.get("type") != 0:
            continue
        for ln in b["lines"]:
            t = clean("".join(s["text"] for s in ln["spans"]))
            if t:
                out.append((t, ln["bbox"]))
    return out


def _boxes(plines: list, lines: list[str]) -> dict[int, object]:
    """Stored line number -> the box of the PDF line with the same text: the same place first, else the first unused."""
    out: dict[int, object] = {}
    used: set[int] = set()
    for n, text in enumerate(lines, start=1):
        i = n - 1
        if not (i < len(plines) and plines[i][0] == text and i not in used):
            i = next((k for k, (t, _) in enumerate(plines) if t == text and k not in used), -1)
        if i >= 0:
            used.add(i)
            out[n] = plines[i][1]
    return out


def _mark(pymupdf, page, rect, mark: str) -> None:
    """A light grey box with the mark written to fit inside it."""
    w1 = pymupdf.get_text_length(mark, fontname="helv", fontsize=1) or 1
    size = max(2.0, min(rect.height * 0.8, rect.width / w1 * 0.95))
    page.add_redact_annot(
        rect,
        text=mark,
        fontname="helv",
        fontsize=size,
        align=pymupdf.TEXT_ALIGN_CENTER,
        fill=FILL,
        text_color=INK,
        cross_out=False,
    )


def legacy_fonts(page) -> int:
    """Fonts of the old Vietnamese encodings (TCVN3 ".Vn...", VNI "VNI-..."): their text layer does not say what the
    glyphs show, so a check of the text proves nothing about the picture."""
    n = 0
    for f in page.get_fonts(full=False):
        base = str(f[3] or "").split("+", 1)[-1]
        if re.match(r"^\.vn|^vni[-_ ]|^vn(time|arial|avant|helvetica|courier|book)", base, re.IGNORECASE):
            n += 1
    return n


def strip_page(pymupdf, page) -> None:
    """Removes every image and every vector drawing (a photo, a logo, a name set as outlines), keeps all text. One
    redaction over the whole page with no fill: only the text glyphs are left to draw."""
    page.add_redact_annot(page.rect, fill=False, cross_out=False)
    page.apply_redactions(
        images=pymupdf.PDF_REDACT_IMAGE_REMOVE,
        graphics=pymupdf.PDF_REDACT_LINE_ART_REMOVE_IF_TOUCHED,
        text=pymupdf.PDF_REDACT_TEXT_NONE,
    )


def hide(pymupdf, page, spec: dict) -> int:
    """Removes the images and drawings, then the spans and held lines. -> how many spans or held lines were not found
    (a span with no text counts as not found)."""
    lines = spec.get("lines") or []
    if (
        len(lines) > extract.DOCUMENT_LINES_MAX
        or len(spec.get("spans") or []) + len(spec.get("held") or []) > REDACTIONS_MAX
    ):
        raise extract.FileRefused("pdf_work_limit")
    boxes = _boxes(pdf_lines(page), lines)
    missing = 0
    marks = []
    for n in spec.get("held") or []:
        box = boxes.get(n)
        if box is None:
            missing += 1
            continue
        marks.append((pymupdf.Rect(box), None))
    for s in spec.get("spans") or []:
        text = (s.get("text") or "").strip()
        if not text:
            missing += 1
            continue
        box = boxes.get(s.get("line"))
        hits = page.search_for(text, clip=pymupdf.Rect(box) + (-1, -1, 1, 1)) if box is not None else []
        if not hits:
            hits = page.search_for(text)
        if not hits:
            missing += 1
            continue
        if len(marks) + len(hits) > REDACTIONS_MAX:
            raise extract.FileRefused("pdf_work_limit")
        marks += [(r, s.get("mark") or "[HIDDEN]") for r in hits]
    for rect, mark in marks:
        if mark:
            _mark(pymupdf, page, rect, mark)
        else:
            page.add_redact_annot(rect, fill=FILL, cross_out=False)
    if marks:
        page.apply_redactions(images=pymupdf.PDF_REDACT_IMAGE_NONE, graphics=0)
    return missing


def render(data: bytes, spec: dict) -> tuple[dict, bytes]:
    import pymupdf

    with extract.open_pdf(data) as doc:
        extract.check_document(doc)
        n = int(spec.get("page") or 0)
        if not 1 <= n <= doc.page_count:
            return {"error": "no_page", "pages": doc.page_count}, b""
        page: Any = doc[n - 1]
        if extract.page_pixels(page) > extract.DOCUMENT_PIXELS_MAX:
            raise extract.FileRefused("pdf_work_limit")
        original_text = page.get_text("text")
        if len(original_text) > extract.PAGE_CHARS_MAX:
            raise extract.FileRefused("text_work_limit")
        out: dict = {"pages": doc.page_count, "missing": 0, "drawings_left": 0}
        if spec.get("redact"):
            if spec.get("images") == "remove":
                strip_page(pymupdf, page)
                out["drawings_left"] = len(page.get_drawings())
            out["missing"] = hide(pymupdf, page, spec)
        # the whole lines, not cut at 1,000 characters as the stored text is: what is after the cut is checked too
        text = page.get_text("text") if spec.get("redact") else original_text
        full = [re.sub(r"\s+", " ", x).strip() for x in text.splitlines()]
        out["text"] = [t for t in full if t]
        out["long_lines"] = sum(1 for t in full if len(t) > LINE_MAX)
        out["legacy_fonts"] = legacy_fonts(page)
        out["images_left"] = len(page.get_image_info())
        r = page.rect
        # MuPDF rounds the destination width and height up. Reserve both edges before scaling.
        area = OUTPUT_PIXELS_MAX - WIDTH_MAX - HEIGHT_MAX - 1
        zoom = min(DPI / 72, WIDTH_MAX / r.width, HEIGHT_MAX / r.height, math.sqrt(area / (r.width * r.height)))
        pix = page.get_pixmap(matrix=pymupdf.Matrix(zoom, zoom), alpha=False, annots=not spec.get("redact"))
        out["width"], out["height"] = pix.width, pix.height
        png = pix.tobytes("png")
        if len(png) > PNG_BYTES_MAX:
            raise extract.FileRefused("pdf_work_limit")
        return out, png


def main() -> int:
    try:
        extract.limit_child()
        head = sys.stdin.buffer.readline(2 * 1024 * 1024)
        if not head.endswith(b"\n"):
            raise extract.FileRefused("pdf_work_limit")
        data = extract.read_input()
        spec = json.loads(head)
        if spec.get("check_original"):
            extract.pdf(data)
            out, png = {"checked": True}, b""
        else:
            out, png = render(data, spec)
    except extract.FileRefused as e:
        out, png = {"error": str(e)}, b""
    except Exception:  # any failure of the file is one plain code
        out, png = {"error": "unreadable_file"}, b""
    sys.stdout.buffer.write(json.dumps(out, ensure_ascii=True).encode() + b"\n" + png)
    return 0 if "error" not in out else 1


if __name__ == "__main__":
    sys.exit(main())
