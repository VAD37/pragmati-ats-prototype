"""Opening an uploaded ZIP (gate 3 fix now 2; security design question 6): one member in memory at a time, and
a ZIP that is too large or holds too many files is refused before anything is unpacked."""
from __future__ import annotations

import io
import struct
import types
import zipfile
from pathlib import Path

import pytest

from app.core import zips
from app.jobs import intake

PDF = b"%PDF-1.4\n" + b"x" * 2000


def make_zip(members: list[tuple[str, bytes]], compress: int = zipfile.ZIP_DEFLATED) -> bytes:
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", compress) as z:
        for name, body in members:
            z.writestr(name, body)
    return buf.getvalue()


def test_members_come_one_at_a_time() -> None:
    data = make_zip([("a.pdf", PDF), ("b.pdf", PDF + b"b"), ("c.txt", b"plain text")])
    gen = zips.zip_members(data)
    assert isinstance(gen, types.GeneratorType), "a list would hold every member in memory at once"
    first = next(gen)
    assert first == zips.Kept("a.pdf", PDF)
    assert [m.name for m in gen] == ["b.pdf", "c.txt"]


def test_the_same_from_a_file_on_disk(tmp_path: Path) -> None:
    p = tmp_path / "upload"
    p.write_bytes(make_zip([("a.pdf", PDF), ("b.pdf", PDF)]))
    assert [(m.name, len(m.body)) for m in zips.zip_members(p) if isinstance(m, zips.Kept)] == [
        ("a.pdf", len(PDF)), ("b.pdf", len(PDF))]
    assert zips.spool_kind(p) == ("zip", p.stat().st_size)
    assert intake.zip_members is zips.zip_members and intake.sniff is zips.sniff


def test_the_total_fits_the_container() -> None:
    assert zips.ZIP_UNPACKED_MAX == 200 * 1024 * 1024  # the jobs container has 512 MB; it was 1 GB, read at once
    assert zips.FILE_MAX == 10 * 1024 * 1024 and zips.ZIP_FILES_MAX == 1500


def test_too_large_once_opened_is_refused_before_any_member(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(zips, "ZIP_UNPACKED_MAX", 5000)
    data = make_zip([("a.pdf", PDF), ("b.pdf", PDF), ("c.pdf", PDF)])  # 3 x 2,009 bytes
    with pytest.raises(zips.ZipRefused) as e:
        zips.zip_precheck(data)
    assert e.value.code == "zip_too_large_unpacked"
    gen = zips.zip_members(data)
    with pytest.raises(zips.ZipRefused):
        next(gen)  # nothing is yielded first
    monkeypatch.setattr(zips, "ZIP_UNPACKED_MAX", 6100)
    assert zips.zip_precheck(data) == (3, 3 * len(PDF))


def test_too_many_files_is_refused_from_the_end_record(monkeypatch: pytest.MonkeyPatch) -> None:
    data = make_zip([(f"cv-{i}.txt", b"x") for i in range(zips.ZIP_FILES_MAX + 1)], zipfile.ZIP_STORED)
    opened = []
    real = zipfile.ZipFile
    monkeypatch.setattr(zips.zipfile, "ZipFile", lambda *a, **k: opened.append(1) or real(*a, **k))
    with pytest.raises(zips.ZipRefused) as e:
        zips.zip_precheck(data)
    assert e.value.code == "zip_too_many_files"
    assert opened == [], "the file list was built before the count was checked"
    monkeypatch.undo()
    assert zips.zip_precheck(make_zip([(f"cv-{i}.txt", b"x") for i in range(zips.ZIP_FILES_MAX)], zipfile.ZIP_STORED))[0] == 1500


def test_a_zip64_count_and_a_broken_zip_are_refused() -> None:
    data = bytearray(make_zip([("a.pdf", PDF)]))
    at = data.rfind(b"PK\x05\x06")
    data[at + 10:at + 12] = struct.pack("<H", 0xFFFF)
    with pytest.raises(zips.ZipRefused) as e:
        zips.zip_precheck(bytes(data))
    assert e.value.code == "zip_too_many_files"
    with pytest.raises(zips.ZipRefused) as e:
        zips.zip_precheck(b"PK\x03\x04 not a zip at all")
    assert e.value.code == "bad_zip"


def test_a_member_over_the_file_limit_is_refused_alone(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(zips, "FILE_MAX", 1000)
    out = list(zips.zip_members(make_zip([("big.pdf", PDF), ("ok.txt", b"small")], zipfile.ZIP_STORED)))
    assert out == [zips.NotKept("big.pdf", "file_too_large", len(PDF)), zips.Kept("ok.txt", b"small")]


def test_a_high_ratio_member_is_not_opened() -> None:
    bomb = b"\0" * (2 * 1024 * 1024)  # 2 MB of zeros packs to about 2 KB: over 100 to 1
    out = list(zips.zip_members(make_zip([("bomb.txt", bomb), ("ok.txt", b"small")])))
    assert out == [zips.NotKept("bomb.txt", "zip_ratio", len(bomb)), zips.Kept("ok.txt", b"small")]


def test_a_lying_header_cannot_pass_the_file_limit(monkeypatch: pytest.MonkeyPatch) -> None:
    body = bytes(range(256)) * 20  # 5,120 bytes that do not pack well
    data = bytearray(make_zip([("liar.bin", body)], zipfile.ZIP_STORED))
    # say 10 bytes in both headers; the stored bytes are still 5,120
    central = data.rfind(b"PK\x01\x02")
    data[central + 24:central + 28] = struct.pack("<I", 10)
    data[22:26] = struct.pack("<I", 10)
    monkeypatch.setattr(zips, "FILE_MAX", 1000)
    out = list(zips.zip_members(bytes(data)))
    assert len(out) == 1 and isinstance(out[0], zips.NotKept), out
    assert out[0].code in ("file_too_large", "unreadable_file")
    assert not any(isinstance(m, zips.Kept) and len(m.body) > 1000 for m in out)


def test_a_path_in_a_name_is_never_used() -> None:
    data = make_zip([("../../etc/passwd", b"root"), ("dir\\sub\\cv.pdf", PDF), ("__MACOSX/._cv.pdf", b"junk"),
                     (".hidden", b"junk"), ("folder/", b"")])
    out = list(zips.zip_members(data))
    assert [m.name for m in out] == ["passwd", "cv.pdf"]
    assert all("/" not in m.name and "\\" not in m.name and not m.name.startswith(".") for m in out)


def test_kind_by_content_not_by_name(tmp_path: Path) -> None:
    assert zips.sniff(PDF) == "pdf"
    assert zips.sniff(make_zip([("word/document.xml", b"<w/>")])) == "docx"
    assert zips.sniff(make_zip([("a.pdf", PDF)])) == "zip"
    assert zips.sniff(b"MZ\x00\x02 an exe named cv.pdf") is None
    assert zips.sniff("Nguyễn Văn An\nKế toán".encode()) == "text"
    long_text = ("Kế toán trưởng " * 400).encode()  # over 4,096 bytes: the cut may fall inside one character
    assert len(long_text) > 4096 and zips.sniff(long_text) == "text"
    p = tmp_path / "upload"
    p.write_bytes(long_text)
    assert zips.spool_kind(p) == ("text", len(long_text))
    assert zips.sniff(b"\xff\xfe\xfd not utf-8") is None
