"""Import from outside sources (DONE@d995f05 defaults 82, 83, 88): the modules of a client that hold an `IMPORT` entry.

A module says which source it is (name, kind) and how a click picks files; the outside source is a mock reached over
HTTP with no transaction open (rule 9, gate 3). The files go into a run through the same intake as an upload: spool,
`accept_upload`, close. The core knows no client and no source by name: everything comes from the module's data.
"""

from __future__ import annotations

import os
import uuid

import httpx

from app.core import config, modules
from app.core.errors import NOT_FOUND, Refused
from app.core.ops import runs as run_ops
from app.core.runstate import event

TIMEOUT = 5.0
ALL_WAITING = 100_000  # "take everything": more than any source holds; the mock sends only what it has
URL = os.environ.get("SOURCES_MOCK_URL") or config.MOCKS_URL


def specs(cur, facts: dict) -> list[dict]:
    """The import modules of the client, in module order: [{module, title, spec}]."""
    out = []
    for name, _cfg, _on, _pos in modules.client_modules(cur, facts):
        mod = modules.package(name)
        spec = getattr(mod, "IMPORT", None)
        if isinstance(spec, dict):
            out.append({"module": name, "title": getattr(mod, "TITLE", name), "spec": spec})
    return out


def pool_of(cur, facts: dict) -> str:
    cur.execute("select code from clients where id = %s", (facts["client_id"],))
    return cur.fetchone()["code"]


def held_hashes(cur) -> list[str]:
    cur.execute("select client_file_hashes() as h")
    return [r["h"] for r in cur.fetchall()]


def last_import(cur, name: str) -> dict | None:
    cur.execute(
        """select e.at, (e.details->>'files')::int as count, e.run_id from events e
                   where e.name = 'import.started' and e.details->>'module' = %s order by e.at desc, e.id desc limit 1""",
        (name,),
    )
    r = cur.fetchone()
    return {"at": r["at"], "count": r["count"], "run_id": r["run_id"]} if r else None


def source_row(cur, name: str) -> dict | None:
    cur.execute("select id, name, kind from sources where name = %s", (name,))
    return cur.fetchone()


def ask_waiting(pool: str, mock: str, held: list[str]) -> tuple[int | None, bool]:
    """(how many new files the mock source has for this client, whether its files are installed).
    The count is None when the mock does not answer or has no files."""
    try:
        r = httpx.post(f"{URL}/mock/sources/{pool}/{mock}/waiting", json={"held": held}, timeout=TIMEOUT)
        r.raise_for_status()
        body = r.json()
        installed = bool(body.get("installed", True))
        return (int(body["waiting"]) if installed else None), installed
    except (httpx.HTTPError, ValueError, KeyError):
        return None, True


def fetch_batch(pool: str, mock: str, held: list[str], count: int, repeat_in: int) -> list[dict]:
    """The files of one click, bytes included. Raises Refused 503 when the mock does not answer."""
    down = Refused(503, "outside_system_down", "The source does not answer now. Nothing was imported. Try again later.")
    try:
        r = httpx.post(
            f"{URL}/mock/sources/{pool}/{mock}/pull",
            json={"held": held, "count": count, "repeat_in": repeat_in},
            timeout=TIMEOUT,
        )
        r.raise_for_status()
        if not r.json().get("installed", True):
            raise Refused(409, "source_not_installed", "Sample CVs are not installed on this server.")
        picks = r.json()["files"]
        for f in picks:
            g = httpx.get(f"{URL}/mock/sources/{pool}/file/{f['id']}", timeout=TIMEOUT)
            g.raise_for_status()
            f["bytes"] = g.content
        return picks
    except (httpx.HTTPError, ValueError, KeyError):
        raise down from None


def count_of(spec: dict, fields: dict) -> int:
    if spec.get("pick") == "all_waiting":
        return ALL_WAITING  # everything that waits; the source answers with what it holds
    try:
        n = int(fields.get("count") or spec.get("default_count") or 10)
    except (TypeError, ValueError):
        raise Refused(422, "bad_request", "Count is a number.", "count") from None
    if not 1 <= n <= int(spec.get("max_per_pull") or 50):
        raise Refused(422, "bad_request", f"Count is 1 to {int(spec.get('max_per_pull') or 50)}.", "count")
    return n


def spec_of(items: list[dict], module: str) -> dict:
    for s in items:
        if s["module"] == module:
            return s
    raise NOT_FOUND


def make_source(cur, facts: dict, spec: dict) -> str:
    cur.execute(
        """insert into sources (client_id, name, kind) values (%s, %s, %s)
                   on conflict (client_id, name) do update set name = excluded.name returning id""",
        (facts["client_id"], spec["source"], spec["kind"]),
    )
    return str(cur.fetchone()["id"])


def start(cur, facts: dict, module: str, spec: dict, job_id: str, picks: list[dict]) -> tuple[str, int]:
    """One run of kind upload from the files, labelled with the module's source. -> (run id, repeats)."""
    source_id = make_source(cur, facts, spec)
    run_id = run_ops.make_run(cur, facts, {"job_id": job_id, "source_id": source_id, "kind": "upload"})
    config.SPOOL.mkdir(parents=True, exist_ok=True)
    written = []
    try:
        for f in picks:
            name = uuid.uuid4().hex
            (config.SPOOL / name).write_bytes(f["bytes"])
            written.append(name)
            run_ops.accept_upload(cur, facts, run_id, name, f["name"], len(f["bytes"]), 0)
    except BaseException:
        for name in written:
            (config.SPOOL / name).unlink(missing_ok=True)
        raise
    run_ops.close_run(cur, facts, run_id)
    repeats = sum(1 for f in picks if f.get("repeat"))
    event(
        cur,
        "import.started",
        {"module": module, "source_id": source_id, "files": len(picks), "repeats": repeats},
        job_id=job_id,
        run_id=run_id,
    )
    return run_id, repeats
