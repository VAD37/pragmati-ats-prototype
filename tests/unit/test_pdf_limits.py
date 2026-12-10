"""Admission and rendering limits using ordinary CVs and synthetic metadata. No large fixture is allocated."""

import sys
from contextlib import nullcontext
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import Mock

import pymupdf
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.api import screening
from app.core import config, limits, pageview
from app.jobs import extract, intake, render

ROOT = Path(__file__).resolve().parents[2]
CV = ROOT / "fixtures/cvs/files/bank/cb-003_CV_Do_Thi_Loan.pdf"


@pytest.mark.parametrize(
    "pages, objects, reason",
    [
        (extract.PAGES_MAX + 1, 1, "pdf_page_limit"),
        (1, extract.OBJECTS_MAX + 1, "pdf_work_limit"),
    ],
)
def test_document_metadata_limits_precede_page_access(pages, objects, reason):
    doc = SimpleNamespace(needs_pass=False, page_count=pages, xref_length=lambda: objects)
    with pytest.raises(extract.FileRefused, match=reason):
        extract.check_document(doc)


def test_image_dictionary_refused_before_page_load(monkeypatch):
    metadata = {"Subtype": ("name", "/Image"), "Width": ("int", "130000"), "Height": ("int", "130000")}
    doc = SimpleNamespace(
        needs_pass=False, page_count=1, xref_length=lambda: 2, xref_get_key=lambda _xref, key: metadata[key]
    )
    monkeypatch.setattr(extract, "open_pdf", lambda data: nullcontext(doc))
    with pytest.raises(extract.FileRefused, match="pdf_image_limit"):
        render.render(b"", {"page": 1, "redact": True})


@pytest.mark.parametrize("side", [0, float("nan"), extract.PAGE_POINTS_MAX + 1])
def test_page_geometry_checked_before_image_inspection(side):
    page = SimpleNamespace(rect=SimpleNamespace(width=side, height=100))
    with pytest.raises(extract.FileRefused, match="pdf_page_size"):
        extract.page_pixels(page)


def test_inline_and_repeated_image_budgets_use_metadata_only(monkeypatch):
    page = SimpleNamespace(
        rect=SimpleNamespace(width=100, height=100), get_image_info=Mock(return_value=[{"width": 3, "height": 4}] * 2)
    )
    assert extract.page_pixels(page) == 24
    page.get_image_info.assert_called_once_with(hashes=False, xrefs=False)
    monkeypatch.setattr(extract, "IMAGES_MAX", 1)
    with pytest.raises(extract.FileRefused, match="pdf_work_limit"):
        extract.page_pixels(page)
    monkeypatch.setattr(extract, "IMAGES_MAX", 2)
    monkeypatch.setattr(extract, "IMAGE_PIXELS_MAX", 10)
    with pytest.raises(extract.FileRefused, match="pdf_image_limit"):
        extract.page_pixels(page)


def test_rejection_of_blank_or_over_budget_pdf_does_not_affect_next_cv(monkeypatch):
    with pymupdf.open() as blank:
        blank.new_page()
        with pytest.raises(extract.FileRefused, match="no_text_to_read"):
            extract.pdf(blank.tobytes())
    data = CV.read_bytes()
    with monkeypatch.context() as m:
        m.setattr(extract, "PAGE_CHARS_MAX", 8)
        with pytest.raises(extract.FileRefused, match="text_work_limit"):
            extract.pdf(data)
        with pytest.raises(extract.FileRefused, match="text_work_limit"):
            render.render(data, {"page": 1})
    pages, total = extract.pdf(data)
    assert total == len(pages) and pages[0]["lines"]
    out, png = render.render(data, {"page": 1})
    assert out["width"] * out["height"] <= render.OUTPUT_PIXELS_MAX
    assert png.startswith(b"\x89PNG") and len(png) <= render.PNG_BYTES_MAX


def test_text_and_input_limits_stop_before_work(monkeypatch):
    monkeypatch.setattr(extract, "DOCUMENT_LINES_MAX", 2)
    with pytest.raises(extract.FileRefused, match="text_work_limit"):
        extract.text(b"one\ntwo\nthree")
    monkeypatch.setattr(intake, "PARSER_BYTES_MAX", 4)
    monkeypatch.setattr(pageview, "PARSER_BYTES_MAX", 4)
    assert intake.read_file("pdf", b"12345") == {"error": "parser_size_limit"}
    assert pageview.render(b"12345", {"page": 1}) == ({"error": "parser_size_limit"}, b"")


@pytest.mark.skipif(not sys.platform.startswith("linux"), reason="production address-space limit requires Linux")
def test_child_failures_and_next_cv_with_real_process_limits(monkeypatch):
    monkeypatch.setattr(config, "ROOT", ROOT)
    with pymupdf.open() as doc:
        doc.new_page()
        blank = doc.tobytes()
    assert intake.read_file("pdf", blank) == {"error": "no_text_to_read"}
    assert intake.read_file("pdf", b"ordinary text") == {"error": "unreadable_file"}
    data = CV.read_bytes()
    assert intake.read_file("pdf", data)["pages"][0]["lines"]
    assert pageview.render(blank, {"check_original": True}) == ({"error": "no_text_to_read"}, b"")
    assert pageview.render(data, {"check_original": True}) == ({"checked": True}, b"")
    assert pageview.render(data, {"page": 1})[1].startswith(b"\x89PNG")


def test_busy_preview_returns_before_fetching_file(tmp_path, monkeypatch):
    monkeypatch.setattr(limits.tempfile, "gettempdir", lambda: str(tmp_path))
    tx = Mock(side_effect=AssertionError("No file lookup while the parser is occupied"))
    monkeypatch.setattr(screening, "user_tx", tx)
    app = FastAPI()
    from app.api.errors import ApiError
    from fastapi.responses import JSONResponse

    @app.exception_handler(ApiError)
    def on_error(request, exc):
        return JSONResponse({"code": exc.code}, status_code=exc.status)

    app.include_router(screening.router)
    app.dependency_overrides[screening.current] = lambda: {}
    client = TestClient(app)
    with limits.parser_slot(0) as first:
        assert first
        for route in ("file", "pages/1"):
            response = client.get("/api/cvs/test/" + route)
            assert response.status_code == 503 and response.json()["code"] == "busy"
    tx.assert_not_called()
    with limits.parser_slot(0) as available:
        assert available
