"""The CV shown as pages (round 004): one page of the uploaded PDF as a PNG, as uploaded or with identity hidden in
place. The PDF is never opened in this process: `render` runs app/jobs/render.py as a child with an empty
environment, a memory cap and a time cap. Each container admits one native parser at a time.

    spec(cur, cv_id, page, hidden)      what to hide on one page: the stored lines, the spans of the hidden kinds and
                                         every referee (mask_spans), the lines held back as instructions. hidden None:
                                         the original page.
    render(pdf, spec)                    -> (answer, png): app/jobs/render.py's answer, or {"error": code}
    withheld(answer, status, ...)        the reason a page with identity hidden may not be shown, or None. Fail closed:
                                         a span not found, an image left, an unreadable character, a page that is not
                                         text, or any hidden kind still in the page's text read again.
    make_guest_pages(work)               the `guest_pages` work kind: the pages of one shared view, stored through the
                                         schema's guest_pages_* functions (r_jobs has no right on shared_views).
"""

from __future__ import annotations

import hashlib
import json
import logging
import re
import subprocess
import sys
import time
from pathlib import Path

from app.core import config, db, limits
from app.core import mask as M
from app.core import patterns as P
from app.core.ops.share import employer_names, hides, left_over
from app.core.runstate import event
from app.jobs.extract import PARSER_BYTES_MAX

log = logging.getLogger("pageview")

CHILD_SECONDS = 20
WAIT_SECONDS = 25
VERSION = "pages.v1"
# A page image is read in the page: not stored by the browser or anything between, its type never guessed.
PNG_HEADERS = {
    "Cache-Control": "no-store, private",
    "Pragma": "no-cache",
    "Content-Disposition": "inline",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
}


def render(pdf: bytes, spec: dict, wait: float = WAIT_SECONDS) -> tuple[dict, bytes]:
    """One page, in a child process (it sets its own memory cap). -> (answer, png). Errors: busy (no slot within
    `wait` seconds; the api waits 0), render_timeout, unreadable_file, no_page."""
    with limits.parser_slot(wait) as ready:
        if not ready:
            return {"error": "busy"}, b""
        return render_in_slot(pdf, spec)


def render_in_slot(pdf: bytes, spec: dict) -> tuple[dict, bytes]:
    if len(pdf) > PARSER_BYTES_MAX:
        return {"error": "parser_size_limit"}, b""
    try:
        r = subprocess.run(
            [sys.executable, "-m", "app.jobs.render"],
            input=json.dumps(spec).encode() + b"\n" + pdf,
            stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL,
            timeout=CHILD_SECONDS,
            env={},
            cwd=str(config.ROOT),
        )
    except subprocess.TimeoutExpired:
        return {"error": "render_timeout"}, b""
    head, _, png = (r.stdout or b"").partition(b"\n")
    try:
        out = json.loads(head)
    except ValueError:
        return {"error": "unreadable_file"}, b""
    if not isinstance(out, dict):
        return {"error": "unreadable_file"}, b""
    if spec.get("check_original") and r.returncode == 0 and out == {"checked": True} and not png:
        return out, b""
    if r.returncode or "error" in out or not png.startswith(b"\x89PNG"):
        return {
            "error": out.get("error") or "unreadable_file",
            **({"pages": out["pages"]} if "pages" in out else {}),
        }, b""
    return out, png


# ---------------------------------------------------------------- what to hide
def spec(cur, cv_id, page: int, hidden: set[str] | None) -> dict:
    """The child's spec for one page. hidden None: the original. Else the kinds in `hidden` and every referee are
    replaced by their mark, the held-back lines are removed whole, and the images are removed."""
    if hidden is None:
        return {"page": page, "redact": False}
    cur.execute("select line, text from cv_text where cv_id = %s and page = %s order by line", (cv_id, page))
    text = {r["line"]: r["text"] for r in cur.fetchall()}
    lines = [text[n] for n in sorted(text)]
    cur.execute(
        "select line, start, len, kind, found_by from mask_spans where cv_id = %s and page = %s order by line, start",
        (cv_id, page),
    )
    spans = []
    for s in cur.fetchall():
        kind = "referee" if s["found_by"] == "referee" else s["kind"]
        if kind != "referee" and kind not in hidden:
            continue
        raw = text.get(s["line"]) or ""
        spans.append(
            {"line": s["line"], "text": raw[s["start"] : s["start"] + s["len"]], "mark": M.MARK[kind], "kind": kind}
        )
    cur.execute(
        "select line from cv_masked_lines where cv_id = %s and page = %s and held_back order by line", (cv_id, page)
    )
    held = [r["line"] for r in cur.fetchall()]
    return {"page": page, "redact": True, "lines": lines, "spans": spans, "held": held, "images": "remove"}


def name_found(cur, cv_id) -> bool:
    """The mask step found the person's own name in this CV's text (not a referee's)."""
    cur.execute(
        "select exists (select 1 from mask_spans where cv_id = %s and kind = 'name' and found_by = 'pattern') as f",
        (cv_id,),
    )
    return bool(cur.fetchone()["f"])


def referee_names(cur, cv_id) -> list[str]:
    """The referees the mask step found in this CV, as written."""
    cur.execute(
        """select t.text, s.start, s.len from mask_spans s
                   join cv_text t on t.cv_id = s.cv_id and t.page = s.page and t.line = s.line
                   where s.cv_id = %s and s.found_by = 'referee'""",
        (cv_id,),
    )
    return sorted({r["text"][r["start"] : r["start"] + r["len"]] for r in cur.fetchall()} - {""}, key=len, reverse=True)


def withheld(
    out: dict,
    status: str,
    person: dict,
    hidden: set[str],
    employers: list[str] | None,
    referees: list[str],
    name_found: bool = True,
) -> str | None:
    """Why this page, with identity hidden, may not be shown; None when it may. Reads only the child's answer and
    what the mask step stored. The check reads the page's text layer, the picture shows the glyphs: so a page is also
    withheld when the text layer may not say what is drawn (a line past the stored 1,000 characters, a font of the old
    Vietnamese encodings, a CV whose name the mask step never found in its text while the level hides the name)."""
    if status != "text":
        return "not_text"
    if "error" in out:
        return "render_failed"
    if "name" in hidden and not name_found:
        return "name_not_in_text"
    if out.get("missing"):
        return "not_found"
    if out.get("images_left") or out.get("drawings_left"):
        return "image_left"
    if out.get("long_lines"):
        return "long_line"
    if out.get("legacy_fonts"):
        return "legacy_font"
    lines = [str(x) for x in out.get("text") or []]
    if not lines or any("�" in x for x in lines):
        return "unreadable"
    if left_over([{"text": x} for x in lines], person, hidden, employers):
        return "identity_left"
    folded = P.fold("\n".join(lines))
    if any(re.search(rf"(?<![\w]){re.escape(P.fold(r))}(?![\w])", folded) for r in referees if r):
        return "referee_left"
    return None


# ---------------------------------------------------------------- the guest's pages, made with the views
# The rules the check uses: a change to them makes every view's pages again (pages_key).
RULES = hashlib.sha256(b"".join(Path(f).read_bytes() for f in (P.__file__, M.__file__, __file__))).hexdigest()[:12]
VIEW_SECONDS = 120  # one view's pages: stop rendering here, well inside the queue's lease (180 s); the rest withheld
VIEW_BYTES_MAX = 12 * 1024 * 1024
NOT_MADE = "not_made"


def pages_key(cv: dict, hidden: set[str]) -> str:
    """Same key, same pages: a view made again with nothing changed keeps its pages. The key changes with the rules,
    the level's kinds, the mask step's output, and the person's name, email and phone (the leak check reads them)."""
    parts = [
        VERSION,
        RULES,
        cv["id"],
        ",".join(sorted(hidden)),
        cv["masking_version"],
        cv["text_hash"],
        cv["name"],
        cv["email"],
        cv["phone"],
    ]
    return hashlib.sha256("|".join(str(x) for x in parts).encode()).hexdigest()[:32]


def _put(client, app_id, level, view_at, key, done: list) -> bool:
    with db.tx("r_jobs", client_id=client) as cur:
        for n, state, why, png in done:
            cur.execute(
                "select guest_page_put(%s, %s, %s::timestamptz, %s, %s, %s, %s, %s) as ok",
                (app_id, level, view_at, key, n, state, why, png),
            )
            if not cur.fetchone()["ok"]:
                return False  # a newer view came while rendering: its own work row makes its pages
    return True


def make_guest_pages(work: dict) -> None:
    """One shared view's pages: each page of the PDF with identity hidden at the view's level, checked, stored as
    ready (with the PNG) or withheld (no PNG). A view made again since this row was queued: nothing to do. On the
    row's last try, a failure stores every page withheld (`not_made`), so the reviewer never waits for ever."""
    try:
        _make_guest_pages(work)
    except Exception:
        if int(work.get("attempts") or 0) >= 3:
            _give_up(work)
        raise


def _give_up(work: dict) -> None:
    p, client = work["payload"], work["client_id"]
    try:
        with db.tx("r_jobs", client_id=client) as cur:
            cur.execute(
                "select guest_view_cv(%s, %s, %s::timestamptz) as cv", (p["application_id"], p["level"], p["view_at"])
            )
            cv_id = cur.fetchone()["cv"]
            if not cv_id:
                return
            cur.execute("select page from cv_pages where cv_id = %s order by page", (cv_id,))
            done = [(r["page"], "withheld", NOT_MADE, None) for r in cur.fetchall()]
        _put(client, p["application_id"], p["level"], p["view_at"], NOT_MADE, done)
    except Exception:  # the row fails as it would have; nothing more to do
        log.exception("guest pages: could not store the pages as not made")


def _make_guest_pages(work: dict) -> None:
    p, client = work["payload"], work["client_id"]
    app_id, level, view_at = p["application_id"], p["level"], p["view_at"]
    with db.tx("r_jobs", client_id=client) as cur:
        # the CV is the view's own, never the payload's
        cur.execute("select guest_view_cv(%s, %s, %s::timestamptz) as cv", (app_id, level, view_at))
        cv_id = cur.fetchone()["cv"]
        if not cv_id:
            return  # stale: the view was made again or is gone
        cur.execute("select key, value from settings")
        st = {r["key"]: r["value"] for r in cur.fetchall()}
        hidden = hides(st, level) | {k for k in p.get("hidden") or [] if k in M.KINDS}
        cur.execute(
            "select c.id, c.file_kind, c.person_id, c.event_key, c.state, m.masking_version, m.scan_ok,"
            " m.text_hash, pe.name, pe.email, pe.phone from cvs c join persons pe on pe.id = c.person_id"
            " left join cv_masked m on m.cv_id = c.id where c.id = %s",
            (cv_id,),
        )
        cv = cur.fetchone()
        if not cv or cv["file_kind"] != "pdf":
            return
        key = pages_key(cv, hidden)
        cur.execute("select guest_pages_start(%s, %s, %s::timestamptz, %s) as r", (app_id, level, view_at, key))
        if cur.fetchone()["r"] != "render":
            return  # stale (a newer view) or kept (the same pages already stored)
        cur.execute("select page, status from cv_pages where cv_id = %s order by page", (cv["id"],))
        pages = cur.fetchall()
        specs = {pg["page"]: spec(cur, cv["id"], pg["page"], hidden) for pg in pages if pg["status"] == "text"}
        cur.execute(
            "select bytes from cv_files where cv_id = %s and octet_length(bytes) <= %s", (cv["id"], PARSER_BYTES_MAX)
        )
        row = cur.fetchone()
        pdf = bytes(row["bytes"]) if row else b""
        employers = employer_names(cur, cv["id"]) if "employer" in hidden else None
        refs = referee_names(cur, cv["id"])
        found = name_found(cur, cv["id"])
    person = {"name": cv["name"], "email": cv["email"], "phone": cv["phone"]}
    done: list[tuple[int, str, str | None, bytes | None]] = []
    remaining = VIEW_BYTES_MAX
    t0 = time.monotonic()
    for pg in pages:
        n = pg["page"]
        why = (
            "not_text"
            if n not in specs
            else "no_file"
            if not pdf
            else "identity_step_missing"
            if not cv["scan_ok"]
            else NOT_MADE
            if time.monotonic() - t0 > VIEW_SECONDS or remaining <= 0
            else None
        )
        if why:
            done.append((n, "withheld", why, None))
            continue
        out, png = render(pdf, specs[n])
        if out.get("error") == "busy":
            raise RuntimeError("renders_busy")  # a try again later, not a withheld page
        why = withheld(out, pg["status"], person, hidden, employers, refs, found)
        if not why and len(png) > remaining:
            why = NOT_MADE
            remaining = 0
        elif not why:
            remaining -= len(png)
        done.append((n, "withheld" if why else "ready", why, None if why else png))
    if not _put(client, app_id, level, view_at, key, done):
        return
    with db.tx("r_jobs", client_id=client) as cur:
        cur.execute("select job_id from applications where id = %s", (app_id,))
        job_id = (cur.fetchone() or {}).get("job_id")
        event(
            cur,
            "share.pages_made",
            {
                "level": level,
                "ready": sum(1 for d in done if d[1] == "ready"),
                "withheld": sum(1 for d in done if d[1] == "withheld"),
            },
            job_id=str(job_id) if job_id else None,
            subject_key=str(cv["event_key"]),
        )
