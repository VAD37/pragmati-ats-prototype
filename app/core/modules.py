"""The client module loader (.agents/docs/architecture/system-map.md, section 5). Runs in `api` only.

    msgs, values, field = check(cur, facts, "job.confirm", payload, allowed=("pay_band",))
    emit(cur, facts, "criteria.confirmed", {"details": {...}, "job_id": ...})
    rows = ask(cur, facts, "job_refs")        a list the module serves, [] when it has none
    label = connector_label(cur, "job_refs")  the plain name of an outside system, for a refusal text

Outside systems belong to modules: the core only knows how to reach what the client's setting `connectors` names
({name: {base, path, label}}); what is asked and what the answer means is the module's.

Which module serves a client: `clients.module`, mapped to a package by app/modules/__init__.py. A module's
handler runs as r_module inside a savepoint. A crash rolls the savepoint back and stores one module.failed event;
the core action still commits. A check that crashes stops nothing (fail open) and is stored the same way;
an outside system that does not answer stops the action with outside_system_down.

No outside call is made inside a transaction (gate 3, review item 9: a slow HR system held a write transaction
and a pooled connection for up to 8 s). `core.outside` only reads answers fetched ahead, from facts["outside"].
A missing answer raises NeedOutside: the caller ends its transaction with nothing written, calls
fetch_outside(need) with no transaction open, and runs again (app/api/common.py: outside_tx).
"""
from __future__ import annotations

import importlib
import json
import logging
import re

import httpx

from app.core import config
from app.core.module_api import Core, OutsideDown

log = logging.getLogger("modules")
OUTSIDE_SECONDS = 8     # the longest wait for one outside system (health row 18 reads this)
DOWN = "\x00down"       # the stored answer of a system that did not answer


class NeedOutside(Exception):
    """The module asked for an outside system whose answer is not fetched yet. A module must not catch this."""

    def __init__(self, name: str, sub: str, conn: dict | None):
        super().__init__(name)
        self.name, self.sub, self.conn = name, sub, conn

    @property
    def key(self) -> tuple[str, str]:
        return (self.name, self.sub)


def fetch_outside(need: NeedOutside):
    """The outside call itself. Only ever with no transaction open. -> the answer, None, or DOWN."""
    try:
        return _outside(need.conn, need.name, need.sub)
    except OutsideDown:
        return DOWN
LISTS = ("job_refs",)   # the lists a module may serve through ask()
_loaded: dict[str, object | None] = {}


def _module(name: str | None):
    if not name:
        return None
    if name not in _loaded:
        try:
            from app.modules import BY_NAME

            path = BY_NAME.get(name)
            _loaded[name] = importlib.import_module(path) if path else None
        except Exception:  # noqa: BLE001 - a broken module never stops the core
            log.exception("module %s did not load", name)
            _loaded[name] = None
    return _loaded[name]


_SUB_OK = re.compile(r"^[A-Za-z0-9_.~-]{0,120}$")


def _connectors(cur) -> dict:
    cur.execute("select value from settings where key = 'connectors'")
    row = cur.fetchone()
    return row["value"] if row and isinstance(row["value"], dict) else {}


def connector_label(cur, name: str) -> str:
    """The plain name of an outside system for a message ("The HR system"), from the client's setting."""
    return str((_connectors(cur).get(name) or {}).get("label") or "An outside system")


def _outside(conn: dict | None, name: str, sub: str):
    """GET on a connector. None: no such connector, or the system answers 404. OutsideDown: it does not answer.
    Only the stack's own mock service is reachable in this build (base "mock"): no address comes from a setting."""
    if not conn:
        return None
    sub = str(sub or "").strip("/")
    if conn.get("base") != "mock" or not _SUB_OK.match(sub) or ".." in sub:
        raise OutsideDown(name)
    url = f"{config.MOCKS_URL}{conn.get('path') or ''}" + (f"/{sub}" if sub else "")
    try:
        r = httpx.get(url, timeout=OUTSIDE_SECONDS)
    except httpx.HTTPError:
        raise OutsideDown(name)
    if r.status_code == 404:
        return None
    if r.status_code >= 400:
        raise OutsideDown(name)
    try:
        return r.json()
    except ValueError:
        raise OutsideDown(name)


def _core(cur, facts: dict, event: dict | None) -> Core:
    def setting(key):
        cur.execute("select value from settings where key = %s", (key,))
        row = cur.fetchone()
        return row["value"] if row else None

    def job(job_id):
        cur.execute("select id::text, unit_id::text, external_ref, pay_band, title, status from jobs where id = %s",
                    (job_id,))
        row = cur.fetchone()
        return dict(row) if row else None

    def restrict_person(person_id, unit_ids, reason=None):
        cur.execute("select restrict_person(%s, %s::uuid[], %s)", (person_id, list(unit_ids or []), reason))

    def data_get(key):
        cur.execute("select data from module_data where module = %s and key = %s", (mod_name, key))
        row = cur.fetchone()
        return row["data"] if row else None

    def data_put(key, data, person_id=None):
        cur.execute("""insert into module_data (module, client_id, key, data, person_id) values (%s, %s, %s, %s::jsonb, %s)
                       on conflict (module, client_id, key) do update set data = excluded.data,
                           version = module_data.version + 1""",
                    (mod_name, facts["client_id"], key, json.dumps(data), person_id))

    def levels():
        cur.execute("select code from pay_bands order by rank")
        return [r["code"] for r in cur.fetchall()]

    def outside(name, path=""):
        fetched, sub = facts.get("outside"), str(path or "")
        if not isinstance(fetched, dict) or (name, sub) not in fetched:
            raise NeedOutside(name, sub, connectors.get(name))   # never called from inside this transaction
        if fetched[(name, sub)] == DOWN:
            raise OutsideDown(name)
        return fetched[(name, sub)]

    cur.execute("select code, module from clients where id = %s", (facts["client_id"],))
    row = cur.fetchone() or {}
    mod_name = row.get("module")
    connectors = _connectors(cur)
    return Core(row.get("code") or "", {"setting": setting, "job": job, "restrict_person": restrict_person,
                                        "data_get": data_get, "data_put": data_put, "outside": outside,
                                        "levels": levels}, event)


def _name(cur, facts: dict) -> str | None:
    cur.execute("select module from clients where id = %s", (facts["client_id"],))
    row = cur.fetchone()
    return row["module"] if row else None


def _run(cur, facts: dict, mod_name: str, label: str, fn):
    """fn(core) as r_module in a savepoint. -> (ok, result)."""
    cur.execute("savepoint module_call")
    try:
        cur.execute("set local role r_module")
        result = fn()
        cur.execute("set local role r_user")
        cur.execute("release savepoint module_call")
        return True, result
    except (OutsideDown, NeedOutside):
        cur.execute("rollback to savepoint module_call")
        raise
    except Exception:  # noqa: BLE001 - a module's crash never stops the core action
        log.exception("module %s failed on %s", mod_name, label)
        cur.execute("rollback to savepoint module_call")
        cur.execute("select event_add('module.failed', %s::jsonb)",
                    (json.dumps({"module": mod_name[:64], "event": label[:64]}),))
        return False, None


def check(cur, facts: dict, name: str, payload: dict,
          allowed: tuple[str, ...] = ()) -> tuple[list[str], dict, str | None]:
    """The client module's check. -> (messages that stop the action, values it filled among `allowed`,
    the request field the refusal is about or None)."""
    mod_name = _name(cur, facts)
    mod = _module(mod_name)
    fn = getattr(mod, "check", None)
    if not fn:
        return [], {}, None
    ok, out = _run(cur, facts, mod_name, name, lambda: fn(name, dict(payload), _core(cur, facts, None)))
    if not ok or not out:
        return [], {}, None
    if isinstance(out, dict):
        msgs = [str(m) for m in out.get("refuse") or []]
        values = {k: v for k, v in (out.get("set") or {}).items() if k in allowed}
        field = out.get("field")
        return msgs, values, str(field)[:40] if field else None
    return [str(m) for m in out], {}, None


def ask(cur, facts: dict, name: str) -> list:
    """A list the client's module serves (for now: job_refs). [] when the client has no module or the module has
    no such list. An outside system that does not answer raises OutsideDown."""
    mod_name = _name(cur, facts)
    mod = _module(mod_name)
    fn = getattr(mod, name, None) if name in LISTS else None
    if not fn:
        return []
    ok, out = _run(cur, facts, mod_name or "", name, lambda: fn(_core(cur, facts, None)))
    return [x for x in out if isinstance(x, dict)] if ok and isinstance(out, list) else []


def emit(cur, facts: dict, name: str, event: dict) -> None:
    """Call the module's on_event for an event `api` just wrote, in the same transaction."""
    mod_name = _name(cur, facts)
    mod = _module(mod_name)
    fn = getattr(mod, "on_event", None)
    if not fn or name not in (getattr(mod, "EVENTS", None) or ()):
        return
    try:
        _run(cur, facts, mod_name, name, lambda: fn(name, dict(event), _core(cur, facts, dict(event))))
    except (OutsideDown, NeedOutside):
        # A handler runs after the action, in its transaction: it gets no outside call. Stored as a module failure.
        log.warning("module %s asked for an outside system on %s: not allowed in a handler", mod_name, name)
        cur.execute("select event_add('module.failed', %s::jsonb)",
                    (json.dumps({"module": (mod_name or "")[:64], "event": name[:64]}),))
