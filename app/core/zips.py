"""Opening an uploaded file safely: its kind by content, and a ZIP one member at a time (security design question 6).

    sniff(head_or_bytes, path=None)   pdf | docx | zip | text | None, by content, never by name
    zip_precheck(path)                raises ZipRefused before anything is unpacked: too many files, too large once
                                      opened, not a ZIP. Reads the end record and the file list only. The API calls it
                                      at upload, so a too-large ZIP is refused there with a plain text.
    zip_members(path_or_bytes)        yields Kept(name, body) or NotKept(name, code, size), one at a time.
                                      Only one member is ever held in memory.

Limits. A member: 10 MB. Members: 1,500. All members together, once opened: 200 MB. The `jobs` container has 512 MB
(compose.yml) and two workers; each holds one member (10 MB) and the file it reads from stays on disk, so the total
only bounds the work of one upload, not memory. Ratio of a member: 100 to 1.
"""

from __future__ import annotations

import codecs
import io
import os
import struct
import zipfile
from collections.abc import Iterator
from dataclasses import dataclass
from pathlib import Path, PurePosixPath
from typing import BinaryIO

FILE_MAX = 10 * 1024 * 1024
ZIP_FILES_MAX = 1500
ZIP_UNPACKED_MAX = 200 * 1024 * 1024
ZIP_RATIO_MAX = 100
_EOCD = b"PK\x05\x06"
_EOCD_SEARCH = 65536 + 22  # the end record sits in the last 64 KB plus its own 22 bytes


@dataclass(frozen=True)
class Kept:
    """One file to keep: its name (never used as a path) and its bytes."""

    name: str
    body: bytes


@dataclass(frozen=True)
class NotKept:
    """One file that is not opened or not kept: `code` is a run item code with a plain text."""

    name: str
    code: str
    size: int


Member = Kept | NotKept


class ZipRefused(ValueError):
    """A ZIP that is not opened at all. `code` is a run item code with a plain text (app/api/common.py)."""

    def __init__(self, code: str):
        super().__init__(code)
        self.code = code


def _open(src: bytes | str | os.PathLike[str]) -> BinaryIO:
    return io.BytesIO(src) if isinstance(src, (bytes, bytearray)) else open(src, "rb")


def sniff(data: bytes, path: str | os.PathLike[str] | None = None) -> str | None:
    """The file's kind by its content, never by its name. `data` is the file or its first bytes; give `path` when
    `data` is only the first bytes, so a ZIP's file list is read from disk and not from memory."""
    if data.startswith(b"%PDF-"):
        return "pdf"
    if data.startswith(b"PK\x03\x04"):
        try:
            with zipfile.ZipFile(_open(path if path is not None else data)) as z:
                names = set(z.namelist())
        except (zipfile.BadZipFile, OSError):
            return None
        return "docx" if "word/document.xml" in names else "zip"
    head = data[:4096]
    if b"\x00" in head:
        return None
    try:  # a character cut in two at the 4096th byte is still text: only a wrong byte refuses
        codecs.getincrementaldecoder("utf-8")().decode(head, final=len(data) <= 4096 and path is None)
        return "text"
    except UnicodeDecodeError:
        return None


def _entries(f: BinaryIO) -> int:
    """How many files the ZIP's end record declares, read from the last 64 KB only."""
    f.seek(0, os.SEEK_END)
    size = f.tell()
    f.seek(max(0, size - _EOCD_SEARCH))
    tail = f.read()
    at = tail.rfind(_EOCD)
    if at < 0 or len(tail) - at < 22:
        raise ZipRefused("bad_zip")
    total = struct.unpack("<H", tail[at + 10 : at + 12])[0]
    if total == 0xFFFF:  # a ZIP64 archive: more than 65,534 files
        raise ZipRefused("zip_too_many_files")
    return total


def zip_precheck(src: bytes | str | os.PathLike[str], file_max: int | None = None) -> tuple[int, int]:
    """-> (files, bytes once opened), from the file list alone. Raises ZipRefused when the ZIP may not be opened.
    `file_max`: the most one file may hold (the client's `file_mb`); the module default when None."""
    file_max = FILE_MAX if file_max is None else file_max
    with _open(src) as f:
        if _entries(f) > ZIP_FILES_MAX:  # before zipfile builds one object per declared file
            raise ZipRefused("zip_too_many_files")
        f.seek(0)
        try:
            with zipfile.ZipFile(f) as z:
                infos = [i for i in z.infolist() if not i.is_dir()]
        except zipfile.BadZipFile:
            raise ZipRefused("bad_zip") from None
    if len(infos) > ZIP_FILES_MAX:
        raise ZipRefused("zip_too_many_files")
    total = sum(i.file_size for i in infos if i.file_size <= file_max)  # a larger member is refused alone, unread
    if total > ZIP_UNPACKED_MAX:
        raise ZipRefused("zip_too_large_unpacked")
    return len(infos), total


def zip_members(src: bytes | str | os.PathLike[str], file_max: int | None = None) -> Iterator[Member]:
    """Safe ZIP opening, one member at a time: no name is used as a path; size, count and ratio limits.
    Yields Kept for a member to keep and NotKept for one that is not opened.
    Raises ZipRefused for the whole ZIP, before the first member or when the bytes read pass the total."""
    file_max = FILE_MAX if file_max is None else file_max
    zip_precheck(src, file_max)
    total = 0
    with _open(src) as f, zipfile.ZipFile(f) as z:
        for info in z.infolist():
            if info.is_dir():
                continue
            name = PurePosixPath(info.filename.replace("\\", "/")).name
            if not name or name.startswith(".") or "__MACOSX" in info.filename:
                continue
            if info.file_size > file_max:
                yield NotKept(name, "file_too_large", info.file_size)
                continue
            if info.compress_size and info.file_size / info.compress_size > ZIP_RATIO_MAX:
                yield NotKept(name, "zip_ratio", info.file_size)
                continue
            try:
                with z.open(info) as member:
                    body = member.read(file_max + 1)  # counts as it reads: a lying header cannot pass the limit
            except (zipfile.BadZipFile, RuntimeError, NotImplementedError, OSError):  # broken, or needs a password
                yield NotKept(name, "unreadable_file", info.file_size)
                continue
            if len(body) > file_max:
                yield NotKept(name, "file_too_large", len(body))
                continue
            total += len(body)
            if total > ZIP_UNPACKED_MAX:
                raise ZipRefused("zip_too_large_unpacked")
            yield Kept(name, body)
            del body


def spool_kind(path: Path) -> tuple[str | None, int]:
    """-> (kind, size) of a spooled upload, reading its first bytes only."""
    size = path.stat().st_size
    with open(path, "rb") as f:
        head = f.read(4096)
    return sniff(head, path), size
