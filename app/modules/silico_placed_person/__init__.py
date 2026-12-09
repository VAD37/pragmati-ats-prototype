"""The placed-person restriction (DONE@d995f05 step 16): a person the end client accepts is kept to that client pod.

on_event("review.confirmed"): restrict each accepted person to the job's unit, so no other pod sees them. The event's
details carry `accepted_person_ids` when slice B writes them.
"""

from app.core.module_api import Core

NAME = "silico_placed_person"
TITLE = "Placed-person restriction"
DESCRIPTION = "When an end client accepts a person, keeps that person to the client's pod so no other pod sees them."
LAST = {"person.restricted": "Kept an accepted person to one client pod"}
EVENTS = ("review.confirmed",)


def on_event(name: str, event: dict, core: Core) -> None:
    if name != "review.confirmed":
        return
    job = core.job(event.get("job_id")) if event.get("job_id") else None
    if not job:
        return
    for person_id in event.get("accepted_person_ids") or []:
        core.restrict_person(person_id, [job["unit_id"]], "client_exclusive")


# The same two lines in Vietnamese; the API sends them under `translations.vi`.
VI = {
    "title": "Hạn chế người đã được nhận",
    "description": "Khi khách hàng cuối nhận một người, giữ người đó trong nhóm của khách hàng để không nhóm nào khác nhìn thấy.",
}
