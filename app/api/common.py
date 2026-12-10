"""Helpers every slice A route shares: roles, ids, lists, events, refusals of sight."""

from __future__ import annotations

import psycopg

from app.api.errors import NOT_FOUND, ApiError
from app.api.session import user_tx
from app.core import modules, runstate
from app.core.errors import blocked, uid  # noqa: F401  (routes import them from here)

event = runstate.event


def retry_once(fn):
    """fn() again once when the database picked it as the loser of a deadlock or a serialization clash; a second loss
    is a plain 503 and not a 500. fn opens its own transaction, so nothing of the first try remains."""
    for attempt in (1, 2):
        try:
            return fn()
        except (psycopg.errors.DeadlockDetected, psycopg.errors.SerializationFailure):
            if attempt == 2:
                raise ApiError(503, "busy", "The server is busy with other files of this batch. Try again in a moment.")


def outside_tx(facts: dict, fn):
    """fn(cur, facts) in a user transaction, for an action the client's module may check against an outside system.
    When the module asks for an answer that is not fetched yet, the transaction ends with nothing written, the
    call is made with no transaction open, and fn runs again with the answer. No outside call inside a transaction."""
    facts = {**facts, "outside": {}}
    for _ in range(6):
        try:
            with user_tx(facts) as cur:
                return fn(cur, facts)
        except modules.NeedOutside as need:
            facts["outside"][need.key] = modules.fetch_outside(need)
    raise ApiError(503, "outside_system_down", "An outside system is not answering. Try again in a minute.")


# The plain words for a run item's code (UI shows `message` when it is set). No file name, no personal data.
ITEM_MESSAGES = {
    "wrong_type": "This file is not a PDF, Word or text file. Ask for the CV as a PDF.",
    "file_too_large": "A file is over {file_mb} MB. Save a smaller copy and upload it again.",
    "zip_ratio": "This file in the ZIP looks unsafe, so it was not opened.",
    "zip_too_many_files": "This ZIP holds too many files. Split it and upload the parts.",
    "zip_too_large_unpacked": "This ZIP is too large once opened. Split it and upload the parts.",
    "bad_zip": "This ZIP could not be opened. Make it again and upload it.",
    "storage_full": "Storage is full for now. Try again in a few minutes, or tell an admin.",
    "run_stopped": "The run was stopped before this file was finished.",
    "no_name_found": "No name found, so identity could not be hidden. Type the name to go on.",
    "identity_scan_failed": "A personal detail was still in the text after hiding, so the AI did not read it.",
    "read_timeout": "This file took too long to read. Ask for a simpler copy.",
    "parser_size_limit": "This file is too large to open. Upload a smaller copy.",
    "pdf_page_limit": "This PDF has more than 30 pages. Upload a shorter copy.",
    "pdf_page_size": "A PDF page is too large to display. Save a copy with standard page sizes.",
    "pdf_image_limit": "An image in this PDF is too large. Reduce its resolution and upload the PDF again.",
    "pdf_work_limit": "This PDF is too complex to open. Export a simpler PDF and upload it again.",
    "text_work_limit": "This file contains too much text to process. Upload a shorter copy.",
    "word_part_too_large": "This Word document is too large when opened. Upload a smaller copy.",
    "unreadable_file": "This file could not be read. Ask for the CV again.",
    "read_crashed": "This file could not be read. Ask for the CV again.",
    "spool_missing": "The upload was lost before it was read. Upload the file again.",
    "ai_unavailable": "The AI did not answer. The file can be screened again later.",
    "ai_off": "The AI is off for this client. Write the criteria by hand.",
    "ai_fault_timeout": "The AI is switched to time out for a demo. Write the criteria by hand.",
    "ai_fault_invalid": "The AI is switched to give bad answers for a demo. Write the criteria by hand.",
    "ai_fault_low_confidence": "The AI is switched to low confidence for a demo. Write the criteria by hand.",
    "ai_tenant_budget": "This client's AI budget for the month is used up. Write the criteria by hand.",
    "ai_budget_reached": "The AI budget is used up. Screen this CV by hand.",
    "ai_reply_malformed": "The AI answer could not be used. The CV can be screened again later.",
    "identity_not_hidden": "Identity was not hidden yet, so the AI did not read this CV.",
    "ai_call_blocked": "A personal detail was found in what would go to the AI, so the call was stopped.",
    "person_erased": "This person was erased, so the CV was not read.",
    "no_text_to_read": "No readable text in this CV. Ask for a copy that is not a scan.",
    "criteria_already_set": "Criteria were already set by a person, so the AI draft was not used.",
    "job_not_found": "The job was not found. It may have been removed.",
    "criteria_not_confirmed": "Screening starts after the criteria are confirmed. Confirm them first.",
    "work_failed": "This file could not be finished. It can be uploaded again.",
    "worker_died": "This file could not be finished. It can be uploaded again.",
    "crash": "This file could not be finished. It can be uploaded again.",
}


def page(limit: int, offset: int) -> tuple[int, int]:
    return max(1, min(int(limit or 50), 200)), max(0, int(offset or 0))


def not_found_by_id(cur, kind: str, ident: str):
    blocked(cur, kind, ident)
    return NOT_FOUND
