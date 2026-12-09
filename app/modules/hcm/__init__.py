"""HCM: Pragmati's core HR system, as the bank uses it (DONE@d995f05 defaults 83 and 86).

The bank's hiring runs on budgeted positions in HCM. The outside system is the client's connector "job_refs"
(setting `connectors`); this module is the only code that knows what it holds: positions with a grade, a unit code,
a budget and a status.

check("job.make") and check("job.confirm"): the job's id in HCM (external_ref) is looked up. A position HCM does not
know, a position with no budget left and a job with no position each give a question, never a refusal: "Continue
anyway?". The core asks it; the same request again with `confirmed: true` goes through and stores an event naming the
person. A known, budgeted position gives the job its pay band from the position's grade.
job_refs(): the budgeted positions, for the list on the new-job form.

Settings (`client_modules.settings`): `connector` (the outside system's name, default job_refs) and `asks` (which
questions this client wants: position_none, position_missing, position_no_budget; default all).
"""

from app.core.module_api import Core

NAME = "hcm"
TITLE = "HCM"
DESCRIPTION = (
    "Checks each job's position in HCM, the HR system. When the position is missing or has no budget, "
    "it asks whether to continue anyway."
)
LAST = {"module.confirmed": "A person chose to continue with a position HCM did not approve"}

CONNECTOR = "job_refs"
QUESTIONS = {
    "position_none": "This job has no position in HCM. Continue anyway?",
    "position_missing": "This position is not in HCM. Continue anyway?",
    "position_no_budget": "This position has no budget in HCM. Continue anyway?",
}


# Grade of a position -> the bank's pay band. Agent-set from fixtures/jobs/jobs.json, where each job names both:
# G3 staff, G5 specialist, G6 specialist, G8 manager, E2 executive.
def band_of(grade: str, codes: list[str]) -> str | None:
    g = (grade or "").strip().upper()
    if not codes:
        return None
    if g.startswith("E"):
        name = "executive"
    else:
        try:
            n = int(g.lstrip("G"))
        except ValueError:
            return None
        name = "staff" if n <= 4 else "specialist" if n <= 7 else "manager"
    return next((c for c in codes if c.endswith(name)), None)


def _ask(code: str) -> dict:
    return {"refuse": [], "set": {}, "ask": [{"code": code, "question": QUESTIONS[code], "field": "external_ref"}]}


def _has_budget(pos: dict) -> bool:
    if pos.get("status") not in ("budgeted", None):
        return False
    try:
        return int(pos.get("headcount_budget", 1)) - int(pos.get("headcount_filled", 0)) > 0
    except (TypeError, ValueError):
        return True


def check(name: str, payload: dict, core: Core):
    if name not in ("job.make", "job.confirm"):
        return []
    cfg = core.module_settings()
    wanted = cfg.get("asks") or list(QUESTIONS)
    conn = cfg.get("connector") or CONNECTOR
    pid = payload.get("external_ref")
    if not pid:
        return _ask("position_none") if "position_none" in wanted else []
    pos = core.outside(conn, pid)
    if not pos:
        return _ask("position_missing") if "position_missing" in wanted else []
    out = {"refuse": [], "set": {}}
    band = band_of(pos.get("grade", ""), core.levels())
    if band:
        out["set"]["pay_band"] = band
    if not _has_budget(pos) and "position_no_budget" in wanted:
        out["ask"] = [
            {"code": "position_no_budget", "question": QUESTIONS["position_no_budget"], "field": "external_ref"}
        ]
    return out


def job_refs(core: Core) -> list[dict]:
    """The budgeted positions of HCM. The core keeps the ones in the caller's units."""
    got = core.outside(core.module_settings().get("connector") or CONNECTOR) or {}
    out = []
    for p in got.get("items") or []:
        if p.get("status") != "budgeted":
            continue
        left = max(int(p.get("headcount_budget") or 0) - int(p.get("headcount_filled") or 0), 0)
        # `detail`: one plain line for the list on the new-job form. The core and the screen show it and know
        # nothing of grades or headcount; `grade` and `open` stay for a reader that wants the parts.
        detail = ", ".join(x for x in (f"Grade {p['grade']}" if p.get("grade") else "", f"{left} open") if x)
        out.append(
            {
                "id": p.get("position_id"),
                "title": p.get("title"),
                "unit_code": p.get("org_unit_id"),
                "grade": p.get("grade"),
                "open": left,
                "detail": detail,
            }
        )
    return out


# The same two lines in Vietnamese; the API sends them under `translations.vi`.
VI = {
    "title": "HCM",
    "description": "Kiểm tra vị trí của từng công việc trong HCM, hệ thống nhân sự. Khi vị trí thiếu hoặc không có ngân sách, hệ thống hỏi có tiếp tục không.",
}
