"""The client module loader (.agents/docs/architecture/system-map.md, section 5). Runs in `api` only.

    msgs, values, field = check(cur, facts, "job.confirm", payload, allowed=("pay_band",))
    emit(cur, facts, "criteria.confirmed", {"details": {...}, "job_id": ...})
    rows = ask(cur, facts, "job_refs")        a list the module serves, [] when it has none
    label = connector_label(cur, "job_refs")  the plain name of an outside system, for a refusal text

Outside systems belong to modules: the core only knows how to reach what the client's setting `connectors` names
({name: {base, path, label}}); what is asked and what the answer means is the module's.

Which modules serve a client: the enabled rows of `client_modules`, in position order (a client with no row falls back
to the one module `clients.module` names). Each name is mapped to a package by app/modules/__init__.py, which finds the
packages itself. Every module runs for `check` and for events, in order: the first refusal stops the action; the
questions of all of them are collected for the person to answer. A module's handler runs as r_module inside a savepoint. A crash rolls the savepoint back and stores one module.failed event;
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
OUTSIDE_SECONDS = 8  # the longest wait for one outside system (health row 18 reads this)
DOWN = "\x00down"  # the stored answer of a system that did not answer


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


LISTS = ("job_refs",)  # the lists a module may serve through ask()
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


def _core(cur, facts: dict, event: dict | None, mod_name: str = "", cfg: dict | None = None) -> Core:
    def setting(key):
        cur.execute("select value from settings where key = %s", (key,))
        row = cur.fetchone()
        return row["value"] if row else None

    def job(job_id):
        cur.execute(
            "select id::text, unit_id::text, external_ref, pay_band, title, status from jobs where id = %s", (job_id,)
        )
        row = cur.fetchone()
        return dict(row) if row else None

    def restrict_person(person_id, unit_ids, reason=None):
        cur.execute("select restrict_person(%s, %s::uuid[], %s)", (person_id, list(unit_ids or []), reason))

    def data_get(key):
        cur.execute("select data from module_data where module = %s and key = %s", (mod_name, key))
        row = cur.fetchone()
        return row["data"] if row else None

    def data_put(key, data, person_id=None):
        cur.execute(
            """insert into module_data (module, client_id, key, data, person_id) values (%s, %s, %s, %s::jsonb, %s)
                       on conflict (module, client_id, key) do update set data = excluded.data,
                           version = module_data.version + 1""",
            (mod_name, facts["client_id"], key, json.dumps(data), person_id),
        )

    def levels():
        cur.execute("select code from pay_bands order by rank")
        return [r["code"] for r in cur.fetchall()]

    def outside(name, path=""):
        fetched, sub = facts.get("outside"), str(path or "")
        if not isinstance(fetched, dict) or (name, sub) not in fetched:
            raise NeedOutside(name, sub, connectors.get(name))  # never called from inside this transaction
        if fetched[(name, sub)] == DOWN:
            raise OutsideDown(name)
        return fetched[(name, sub)]

    def module_settings():
        return json.loads(json.dumps(cfg or {}))  # a copy: a module cannot change the row's value

    cur.execute("select code from clients where id = %s", (facts["client_id"],))
    row = cur.fetchone() or {}
    connectors = _connectors(cur)
    return Core(
        row.get("code") or "",
        {
            "setting": setting,
            "job": job,
            "restrict_person": restrict_person,
            "data_get": data_get,
            "data_put": data_put,
            "outside": outside,
            "levels": levels,
            "module_settings": module_settings,
        },
        event,
    )


def client_modules(cur, facts: dict, only_on: bool = True) -> list[tuple[str, dict, bool, int]]:
    """The client's modules in order: (name, settings, enabled, position). A client with no row of its own keeps the
    one module `clients.module` names (the fallback). Read in the caller's transaction."""
    cur.execute(
        "select module, settings, enabled, position from client_modules where client_id = %s order by position",
        (facts["client_id"],),
    )
    rows = cur.fetchall()
    if not rows:
        cur.execute("select module from clients where id = %s", (facts["client_id"],))
        row = cur.fetchone()
        have = row and row["module"] and _module(row["module"])  # "none" names no package: no module
        rows = [{"module": row["module"], "settings": {}, "enabled": True, "position": 1}] if have else []
    return [
        (r["module"], r["settings"] if isinstance(r["settings"], dict) else {}, bool(r["enabled"]), r["position"])
        for r in rows
        if r["enabled"] or not only_on
    ]


UI = {"motion": ("full", "off"), "density": ("normal", "compact")}  # the one setting the core reads: client.ui


def ui_of(cur, facts: dict) -> dict:
    """What the session sends as `client.ui`: the first value of each key in the `ui` setting of the client's
    modules (in order), else the plain look. The core knows this setting and no module."""
    out = {k: v[0] for k, v in UI.items()}
    done: set[str] = set()
    for _, cfg, _, _ in client_modules(cur, facts):
        for k, v in (cfg.get("ui") or {}).items() if isinstance(cfg.get("ui"), dict) else ():
            if k in UI and k not in done and v in UI[k]:
                out[k] = v
                done.add(k)
    return out


def package(name: str | None):
    """The module's package, or None when none is installed under that name."""
    return _module(name)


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
        cur.execute(
            "select event_add('module.failed', %s::jsonb)",
            (json.dumps({"module": mod_name[:64], "event": label[:64]}),),
        )
        return False, None


def check(
    cur, facts: dict, name: str, payload: dict, allowed: tuple[str, ...] = ()
) -> tuple[list[str], dict, str | None, list[dict]]:
    """Every module's check, in order. -> (messages that stop the action, values the modules filled among `allowed`
    (the first module to fill a key wins), the request field the refusal is about or None, the questions to put to
    the person: [{module, reason, message, field}]). The first refusal stops at once and returns no values."""
    values: dict = {}
    asks: list[dict] = []
    for mod_name, cfg, _, _ in client_modules(cur, facts):
        fn = getattr(_module(mod_name), "check", None)
        if not fn:
            continue
        ok, out = _run(
            cur, facts, mod_name, name, lambda: fn(name, dict(payload), _core(cur, facts, None, mod_name, cfg))
        )
        if not ok or not out:
            continue
        if isinstance(out, dict):
            msgs = [str(m) for m in out.get("refuse") or []]
            field = out.get("field")
            if msgs:
                return msgs, {}, str(field)[:40] if field else None, []
            for k, v in (out.get("set") or {}).items():
                if k in allowed:
                    values.setdefault(k, v)
            for a in out.get("ask") or []:
                if isinstance(a, dict) and a.get("question"):
                    asks.append(
                        {
                            "module": mod_name[:64],
                            "reason": str(a.get("code") or "ask")[:64],
                            "message": str(a["question"]),
                            "field": str(a["field"])[:40] if a.get("field") else None,
                        }
                    )
        else:
            return [str(m) for m in out], {}, None, []
    return [], values, None, asks


def ask(cur, facts: dict, name: str) -> list:
    """A list the client's modules serve (for now: job_refs), the modules' lists one after the other. [] when the
    client has no module or no module has such a list. An outside system that does not answer raises OutsideDown."""
    items: list = []
    for mod_name, cfg, _, _ in client_modules(cur, facts):
        fn = getattr(_module(mod_name), name, None) if name in LISTS else None
        if not fn:
            continue
        ok, out = _run(cur, facts, mod_name, name, lambda: fn(_core(cur, facts, None, mod_name, cfg)))
        if ok and isinstance(out, list):
            items += [x for x in out if isinstance(x, dict)]
    return items


def emit(cur, facts: dict, name: str, event: dict) -> None:
    """Call every module's on_event for an event `api` just wrote, in the same transaction, in order."""
    for mod_name, cfg, _, _ in client_modules(cur, facts):
        mod = _module(mod_name)
        fn = getattr(mod, "on_event", None)
        if not fn or name not in (getattr(mod, "EVENTS", None) or ()):
            continue
        try:
            _run(
                cur, facts, mod_name, name, lambda: fn(name, dict(event), _core(cur, facts, dict(event), mod_name, cfg))
            )
        except (OutsideDown, NeedOutside):
            # A handler runs after the action, in its transaction: it gets no outside call. Stored as a module failure.
            log.warning("module %s asked for an outside system on %s: not allowed in a handler", mod_name, name)
            cur.execute(
                "select event_add('module.failed', %s::jsonb)",
                (json.dumps({"module": (mod_name or "")[:64], "event": name[:64]}),),
            )
