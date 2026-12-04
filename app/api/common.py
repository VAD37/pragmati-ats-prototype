"""Helpers every slice A route shares: roles, ids, lists, events, refusals of sight."""
from __future__ import annotations

from app.api.errors import NOT_FOUND
from app.core import runstate
from app.core.errors import need_writer, uid  # noqa: F401  (routes import them from here)

event = runstate.event

# The plain words for a run item's code (UI shows `message` when it is set). No file name, no personal data.
ITEM_MESSAGES = {
    "wrong_type": "This file is not a PDF, Word or text file. Ask for the CV as a PDF.",
    "file_too_large": "This file is over 10 MB. Ask for a smaller copy.",
    "zip_ratio": "This file in the ZIP looks unsafe, so it was not opened.",
    "zip_too_many_files": "This ZIP holds too many files. Split it and upload the parts.",
    "zip_too_large_unpacked": "This ZIP is too large once opened. Split it and upload the parts.",
    "bad_zip": "This ZIP could not be opened. Make it again and upload it.",
    "storage_full": "Storage for CV files is full. Tell an admin.",
    "run_stopped": "The run was stopped before this file was finished.",
    "no_name_found": "No name found, so identity could not be hidden. Type the name to go on.",
    "identity_scan_failed": "A personal detail was still in the text after hiding, so the AI did not read it.",
    "read_timeout": "This file took too long to read. Ask for a simpler copy.",
    "unreadable_file": "This file could not be read. Ask for the CV again.",
    "read_crashed": "This file could not be read. Ask for the CV again.",
    "spool_missing": "The upload was lost before it was read. Upload the file again.",
    "ai_unavailable": "The AI did not answer. The file can be screened again later.",
    "ai_budget_reached": "The AI budget is used up. Screen this CV by hand.",
    "ai_reply_malformed": "The AI answer could not be used. The CV can be screened again later.",
    "identity_not_hidden": "Identity was not hidden yet, so the AI did not read this CV.",
    "ai_call_blocked": "A personal detail was found in what would go to the AI, so the call was stopped.",
    "person_erased": "This person was erased, so the CV was not read.",
    "no_text_to_read": "No readable text in this CV. Ask for a copy that is not a scan.",
    "criteria_already_set": "Criteria were already set by a person, so the AI draft was not used.",
    "job_not_found": "The job was not found. It may have been removed.",
    "criteria_not_confirmed": "Screening starts after the criteria are confirmed. Confirm them first.",
}


def page(limit: int, offset: int) -> tuple[int, int]:
    return max(1, min(int(limit or 50), 200)), max(0, int(offset or 0))


def blocked(cur, kind: str, q: str | None) -> None:
    """Nothing found: store one access.blocked event when something exists outside the caller's scope.
    The database function decides and writes; the route learns nothing (tables.md, hidden_match)."""
    if q:
        cur.execute("select hidden_match(%s, %s)", (kind, q[:200]))


def not_found_by_id(cur, kind: str, ident: str) -> ApiError:
    blocked(cur, kind, ident)
    return NOT_FOUND
