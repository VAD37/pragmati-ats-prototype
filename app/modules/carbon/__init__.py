"""Carbon Bank's module. The bank's hiring runs on budgeted positions in its HR system (DONE.md step 1).

check("job.make") and check("job.confirm"): the job needs an HR position the mock HR system knows, in a unit of the
job, and still budgeted. The job takes its pay band from the position's grade.
"""
from app.core.module_api import Core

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


def check(name: str, payload: dict, core: Core):
    if name not in ("job.make", "job.confirm"):
        return []
    pid = payload.get("hr_position_id")
    if not pid:
        return ["Pick the budgeted position this job fills."]
    pos = core.hr_position(pid)
    if not pos:
        return ["The HR system does not know this position. Pick another one."]
    if pos.get("status") not in ("budgeted", None):
        return ["This position is not open in the HR system. Pick another one."]
    band = band_of(pos.get("grade", ""), core.pay_band_codes())
    out = {"refuse": [], "set": {}}
    if band:
        out["set"]["pay_band"] = band
    return out
