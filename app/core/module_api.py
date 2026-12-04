"""What a client module may use: the `core` object (.agents/docs/architecture/system-map.md, section 5).

A module imports this file only. `core` has named calls and nothing else: no database session, no connection, no
way to run SQL. Each call runs as r_module for the module's own client, inside the savepoint the loader opened.
No call is named for a client: a new client's module uses the same eight.

    core.client_code                      the client's code
    core.event                            the event a handler was called for (name, details, job_id, run_id), or None
    core.setting(key)                     a value from the client's `settings`
    core.job(job_id)                      {id, unit_id, external_ref, pay_band, title, status} of the client's job
    core.restrict_person(person_id, unit_ids, reason=None)
                                          only users with one of these units see the person from now on; an empty
                                          list opens the person to the client again (writes person.restricted)
    core.data_get(key) / data_put(key, data, person_id=None)   the module's own rows in `module_data`
    core.outside(name, path="")           GET on the outside system the client's setting `connectors` names:
                                          the parsed answer, or None when that system does not know the thing
                                          (or the client has no such connector). Raises OutsideDown when it is down.
                                          In check() and in a list only, not in on_event. The core makes the call
                                          between transactions and runs the module again with the answer, so a
                                          module never catches the exceptions this raises
    core.levels()                         the client's rank ladder (`pay_bands` codes), lowest first
    core.module_settings()                the settings of this module for this client (`client_modules.settings`), a dict

What a module may define, each optional:

    EVENTS = ("review.confirmed", ...)    the events on_event wants
    on_event(name, event, core)           called in the transaction that wrote the event
    check(name, payload, core)            called before a core action (job.make, job.confirm). Returns plain messages
                                          that stop the action ([] lets it go on), or {"refuse": [...], "set": {...},
                                          "field": "<request field the refusal is about>"}. The core takes from
                                          "set" only the keys it named (pay_band, external_ref)
    job_refs(core)                        the list behind GET /api/job-refs: [{id, title, unit_code, ...}]

Every module package declares who it is (app/modules/__init__.py finds it by these; nothing else registers it):

    NAME = "hcm"                          the code, the same as the folder; the rows of `client_modules` name it
    TITLE = "HCM"                         a short name for a page
    DESCRIPTION = "one plain line of what it does"
    LAST = {"event.name": "plain line"}   optional: events that show what the module last did, each with its line

check() may also return {"ask": [{"code": "...", "question": "...?", "field": "..."}]}: a question the person
answers with "continue anyway" (the request again with confirmed true). The core carries the words and knows none.
"""
from __future__ import annotations

from typing import Any, Callable


class Core:
    __slots__ = ("client_code", "event", "_calls")

    def __init__(self, client_code: str, calls: dict[str, Callable[..., Any]], event: dict | None = None):
        object.__setattr__(self, "client_code", client_code)
        object.__setattr__(self, "event", event)
        object.__setattr__(self, "_calls", dict(calls))

    def __setattr__(self, *_):
        raise AttributeError("core is read only")

    def setting(self, key: str):
        return self._calls["setting"](key)

    def job(self, job_id: str) -> dict | None:
        return self._calls["job"](job_id)

    def restrict_person(self, person_id: str, unit_ids: list[str], reason: str | None = None) -> None:
        self._calls["restrict_person"](person_id, list(unit_ids), reason)

    def data_get(self, key: str):
        return self._calls["data_get"](key)

    def data_put(self, key: str, data, person_id: str | None = None) -> None:
        self._calls["data_put"](key, data, person_id)

    def outside(self, name: str, path: str = ""):
        return self._calls["outside"](name, path)

    def levels(self) -> list[str]:
        return self._calls["levels"]()

    def module_settings(self) -> dict:
        return self._calls["module_settings"]()


class OutsideDown(Exception):
    """An outside system did not answer. The action stops with outside_system_down. `system` is the connector's
    name in the client's `connectors` setting."""

    def __init__(self, system: str):
        super().__init__(system)
        self.system = system
