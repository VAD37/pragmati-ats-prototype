"""Silico's module. A person the end client accepts is kept to that client pod (DONE.md step 16).

on_event("review.confirmed"): restrict each accepted person to the job's unit, so no other pod sees them. The event
arrives in slice B; the handler is registered now. The event's details carry `accepted_person_ids` when slice B
writes them.
"""
from app.core.module_api import Core

EVENTS = ("review.confirmed",)


def on_event(name: str, event: dict, core: Core) -> None:
    if name != "review.confirmed":
        return
    job = core.job(event.get("job_id")) if event.get("job_id") else None
    if not job:
        return
    for person_id in event.get("accepted_person_ids") or []:
        core.restrict_person(person_id, [job["unit_id"]], "client_exclusive")


def check(name: str, payload: dict, core: Core):
    return []
