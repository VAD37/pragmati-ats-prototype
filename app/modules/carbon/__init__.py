"""Carbon Bank's module. The bank's hiring runs on budgeted positions in its HR system (DONE.md step 1).

The outside system is the client's connector "job_refs" (setting `connectors`); this module is the only code that
knows what it holds: positions with a grade, a unit code, a budget and a status.

check("job.make") and check("job.confirm"): the job's id in the HR system (external_ref) must be a position the HR
system knows and that is still budgeted. The job takes its pay band from the position's grade.
job_refs(): the budgeted positions, for the list on the new-job form.
"""
from app.core.module_api import Core

CONNECTOR = "job_refs"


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


def _refuse(msg: str) -> dict:
    return {"refuse": [msg], "set": {}, "field": "external_ref"}


def check(name: str, payload: dict, core: Core):
    if name not in ("job.make", "job.confirm"):
        return []
    pid = payload.get("external_ref")
    if not pid:
        return _refuse("Pick the budgeted position this job fills.")
    pos = core.outside(CONNECTOR, pid)
    if not pos:
        return _refuse("The HR system does not know this position. Pick another one.")
    if pos.get("status") not in ("budgeted", None):
        return _refuse("This position is not open in the HR system. Pick another one.")
    band = band_of(pos.get("grade", ""), core.levels())
    out = {"refuse": [], "set": {}}
    if band:
        out["set"]["pay_band"] = band
    return out


def job_refs(core: Core) -> list[dict]:
    """The budgeted positions of the HR system. The core keeps the ones in the caller's units."""
    got = core.outside(CONNECTOR) or {}
    out = []
    for p in got.get("items") or []:
        if p.get("status") != "budgeted":
            continue
        left = max(int(p.get("headcount_budget") or 0) - int(p.get("headcount_filled") or 0), 0)
        # `detail`: one plain line for the list on the new-job form. The core and the screen show it and know
        # nothing of grades or headcount; `grade` and `open` stay for a reader that wants the parts.
        detail = ", ".join(x for x in (f"Grade {p['grade']}" if p.get("grade") else "", f"{left} open") if x)
        out.append({"id": p.get("position_id"), "title": p.get("title"), "unit_code": p.get("org_unit_id"),
                    "grade": p.get("grade"), "open": left, "detail": detail})
    return out
