"""Reads one file into pages of lines. Runs ONLY as a child process (security design, question 6):

    python -m app.jobs.extract <kind>    file bytes on stdin -> JSON on stdout: {"pages": [{"page", "status", "lines"}], "pages_total"}

The parent (intake.read_file) gives it an empty environment, 256 MB of address space and 20 seconds.
kind: pdf | docx | text. One function per kind; PyMuPDF for PDF, the standard library for Word.
"""
from __future__ import annotations

import io
import json
import re
import sys
import zipfile
from xml.etree import ElementTree

PAGES_MAX = 30
WORD_PART_MAX = 20 * 1024 * 1024
W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"


def clean(lines: list[str]) -> list[str]:
    out = []
    for line in lines:
        line = re.sub(r"\s+", " ", line).strip()
        if line:
            out.append(line[:1000])
    return out


def pdf(data: bytes) -> tuple[list[dict], int]:
    import pymupdf

    pages = []
    with pymupdf.open(stream=data, filetype="pdf") as doc:
        total = doc.page_count
        for i, page in enumerate(doc):
            if i >= PAGES_MAX:
                break
            text = page.get_text("text")
            lines = clean(text.splitlines())
            if lines:
                bad = sum(1 for ln in lines if "�" in ln)
                status = "unreadable_font" if bad > len(lines) / 2 else "text"
            else:
                status = "image"
            pages.append({"page": i + 1, "status": status, "lines": lines if status == "text" else []})
    return pages, total


def docx(data: bytes) -> tuple[list[dict], int]:
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        info = z.getinfo("word/document.xml")
        if info.file_size > WORD_PART_MAX:
            raise ValueError("word_part_too_large")
        with z.open(info) as f:
            raw = f.read(WORD_PART_MAX + 1)
        if len(raw) > WORD_PART_MAX:
            raise ValueError("word_part_too_large")
    root = ElementTree.fromstring(raw)
    lines = []
    for p in root.iter(W + "p"):
        lines.append("".join(t.text or "" for t in p.iter(W + "t")))
    lines = clean(lines)
    return [{"page": 1, "status": "text" if lines else "image", "lines": lines}], 1


def text(data: bytes) -> tuple[list[dict], int]:
    try:
        s = data.decode("utf-8")
    except UnicodeDecodeError:
        s = data.decode("latin-1")
    lines = clean(s.splitlines())
    return [{"page": 1, "status": "text" if lines else "image", "lines": lines}], 1


def main() -> int:
    kind = sys.argv[1] if len(sys.argv) > 1 else ""
    data = sys.stdin.buffer.read()
    reader = {"pdf": pdf, "docx": docx, "text": text}.get(kind)
    if reader is None:
        print(json.dumps({"error": "unknown_kind"}))
        return 2
    try:
        pages, total = reader(data)
    except Exception as e:  # noqa: BLE001 - any parser failure is one plain code
        code = str(e) if str(e) == "word_part_too_large" else "unreadable_file"
        print(json.dumps({"error": code}))
        return 1
    print(json.dumps({"pages": pages, "pages_total": total}, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
