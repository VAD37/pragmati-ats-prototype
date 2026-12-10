"""Reads one file into pages of lines. Runs ONLY as a child process (security design, question 6):

    python -m app.jobs.extract <kind>    file bytes on stdin -> JSON on stdout: {"pages": [{"page", "status", "lines"}], "pages_total"}

The Linux child sets a 256 MiB address-space limit. The parent supplies an empty environment and a 20-second timeout.
kind: pdf | docx | text. One function per kind; PyMuPDF for PDF, the standard library for Word.
"""

from __future__ import annotations

import io
import json
import math
import re
import sys
import zipfile
from typing import Any
from xml.etree import ElementTree

PAGES_MAX = 30
OBJECTS_MAX = 8192
PAGE_POINTS_MAX = 4096
IMAGE_SIDE_MAX = 8192
IMAGE_PIXELS_MAX = 16_000_000
DOCUMENT_PIXELS_MAX = 32_000_000
IMAGES_MAX = 128
PAGE_CHARS_MAX = 32_000
DOCUMENT_CHARS_MAX = 120_000
DOCUMENT_LINES_MAX = 2000
PARSER_BYTES_MAX = 32 * 1024 * 1024
CHILD_MEMORY = 256 * 1024 * 1024
WORD_PART_MAX = 20 * 1024 * 1024
W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"


class FileRefused(ValueError):
    """A terminal error for one file. Only these codes leave the parser."""


def limit_child() -> None:
    # Production children run on Linux. Install after exec, before importing the native parser.
    try:
        import resource

        resource.setrlimit(resource.RLIMIT_AS, (CHILD_MEMORY, CHILD_MEMORY))
    except (AttributeError, ImportError, OSError, ValueError) as e:
        raise FileRefused("parser_unavailable") from e


def read_input() -> bytes:
    data = sys.stdin.buffer.read(PARSER_BYTES_MAX + 1)
    if len(data) > PARSER_BYTES_MAX:
        raise FileRefused("parser_size_limit")
    return data


def image_pixels(width: int, height: int) -> int:
    pixels = width * height
    if not (0 < width <= IMAGE_SIDE_MAX and 0 < height <= IMAGE_SIDE_MAX and pixels <= IMAGE_PIXELS_MAX):
        raise FileRefused("pdf_image_limit")
    return pixels


def check_document(doc) -> None:
    if doc.needs_pass or doc.page_count < 1:
        raise FileRefused("unreadable_file")
    if doc.page_count > PAGES_MAX:
        raise FileRefused("pdf_page_limit")
    if doc.xref_length() > OBJECTS_MAX:
        raise FileRefused("pdf_work_limit")
    # Inspect the PDF image dictionaries, including masks and annotation resources,
    # before the first page interpreter, search, or rasterizer is invoked.
    pixels = count = 0
    for xref in range(1, doc.xref_length()):
        if doc.xref_get_key(xref, "Subtype") != ("name", "/Image"):
            continue
        width = int(doc.xref_get_key(xref, "Width")[1])
        height = int(doc.xref_get_key(xref, "Height")[1])
        pixels += image_pixels(width, height)
        count += 1
        if pixels > DOCUMENT_PIXELS_MAX or count > IMAGES_MAX:
            raise FileRefused("pdf_work_limit")


def page_pixels(page) -> int:
    rect = page.rect
    if not all(math.isfinite(side) and 0 < side <= PAGE_POINTS_MAX for side in (rect.width, rect.height)):
        raise FileRefused("pdf_page_size")
    # Include inline images and repeated placements. Hashing or asking for xrefs decodes pixels.
    images = page.get_image_info(hashes=False, xrefs=False)
    if len(images) > IMAGES_MAX:
        raise FileRefused("pdf_work_limit")
    return sum(image_pixels(img["width"], img["height"]) for img in images)


def clean(lines: list[str]) -> list[str]:
    if len(lines) > DOCUMENT_LINES_MAX or sum(map(len, lines)) > DOCUMENT_CHARS_MAX:
        raise FileRefused("text_work_limit")
    out = []
    for line in lines:
        line = re.sub(r"\s+", " ", line).strip()
        if line:
            out.append(line[:1000])
    return out


def open_pdf(data: bytes):
    import pymupdf

    # The child's stdout is a protocol. Native diagnostics may be large or contain file content.
    pymupdf.set_messages(stream=sys.stderr)
    pymupdf.set_log(stream=sys.stderr)
    return pymupdf.open(stream=data, filetype="pdf")


def pdf(data: bytes) -> tuple[list[dict], int]:
    pages = []
    with open_pdf(data) as doc:
        check_document(doc)
        total = doc.page_count
        pixels = chars = lines_total = 0
        for i in range(total):
            page: Any = doc[i]  # PyMuPDF binds get_text to Page at import time.
            pixels += page_pixels(page)
            if pixels > DOCUMENT_PIXELS_MAX:
                raise FileRefused("pdf_work_limit")
            text = page.get_text("text")
            chars += len(text)
            if len(text) > PAGE_CHARS_MAX or chars > DOCUMENT_CHARS_MAX:
                raise FileRefused("text_work_limit")
            lines = clean(text.splitlines())
            lines_total += len(lines)
            if lines_total > DOCUMENT_LINES_MAX:
                raise FileRefused("text_work_limit")
            if lines:
                bad = sum(1 for ln in lines if "�" in ln)
                status = "unreadable_font" if bad > len(lines) / 2 else "text"
            else:
                status = "image"
            pages.append({"page": i + 1, "status": status, "lines": lines if status == "text" else []})
        if not pixels and all(p["status"] == "image" for p in pages):
            raise FileRefused("no_text_to_read")
    return pages, total


def docx(data: bytes) -> tuple[list[dict], int]:
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        info = z.getinfo("word/document.xml")
        if info.file_size > WORD_PART_MAX:
            raise FileRefused("word_part_too_large")
        with z.open(info) as f:
            raw = f.read(WORD_PART_MAX + 1)
        if len(raw) > WORD_PART_MAX:
            raise FileRefused("word_part_too_large")
    root = ElementTree.fromstring(raw)
    lines = []
    for p in root.iter(W + "p"):
        lines.append("".join(t.text or "" for t in p.iter(W + "t")))
    lines = clean(lines)
    return [{"page": 1, "status": "text" if lines else "image", "lines": lines}], 1


def text(data: bytes) -> tuple[list[dict], int]:
    if len(data) > 4 * DOCUMENT_CHARS_MAX:
        raise FileRefused("text_work_limit")
    try:
        s = data.decode("utf-8")
    except UnicodeDecodeError:
        s = data.decode("latin-1")
    if len(s) > DOCUMENT_CHARS_MAX:
        raise FileRefused("text_work_limit")
    lines = clean(s.splitlines())
    return [{"page": 1, "status": "text" if lines else "image", "lines": lines}], 1


def main() -> int:
    kind = sys.argv[1] if len(sys.argv) > 1 else ""
    reader = {"pdf": pdf, "docx": docx, "text": text}.get(kind)
    if reader is None:
        print(json.dumps({"error": "unknown_kind"}))
        return 2
    try:
        limit_child()
        pages, total = reader(read_input())
    except FileRefused as e:
        print(json.dumps({"error": str(e)}))
        return 1
    except Exception:  # Any other parser error is private.
        print(json.dumps({"error": "unreadable_file"}))
        return 1
    print(json.dumps({"pages": pages, "pages_total": total}, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
