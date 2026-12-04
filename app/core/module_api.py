"""What a client module may use: the `core` object (.agents/docs/architecture/system-map.md, section 5).

A module imports this file only. `core` has named calls and nothing else: no database session, no connection, no
way to run SQL. Each call runs as r_module for the module's own client, inside the savepoint the loader opened.

    core.client_code                      the client's code
    core.setting(key)                     a value from `settings`
    core.event                            the event a handler was called for (name, details, job_id, run_id), or None
    core.job(job_id)                      {id, unit_id, hr_position_id, pay_band, title, status} of the client's job
    core.fence_person(person_id, unit_id) hide a person from every other unit (writes person.fenced)
    core.data_get(key) / data_put(key, data, person_id=None)   the module's own rows in `module_data`
    core.hr_position(position_id)         the mock HR system's position, or None when it does not know it
    core.pay_band_codes()                 the client's pay band codes, lowest rank first

A check returns plain messages that stop the action ([] lets it go on). It may also return
{"refuse": [...], "set": {...}} to fill values the core asks it for (for job.make and job.confirm: pay_band,
hr_position_id). The core takes only the keys it named.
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

    def fence_person(self, person_id: str, unit_id: str) -> None:
        self._calls["fence_person"](person_id, unit_id)

    def data_get(self, key: str):
        return self._calls["data_get"](key)

    def data_put(self, key: str, data, person_id: str | None = None) -> None:
        self._calls["data_put"](key, data, person_id)

    def hr_position(self, position_id: str) -> dict | None:
        return self._calls["hr_position"](position_id)

    def pay_band_codes(self) -> list[str]:
        return self._calls["pay_band_codes"]()


class OutsideDown(Exception):
    """An outside system (the mock HR system) did not answer. The action stops with outside_system_down."""

    def __init__(self, system: str):
        super().__init__(system)
        self.system = system
