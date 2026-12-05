"""Band rule score.v2: score.v1 plus the verdict `likely` (AI contract 3.5). Pure, no AI. Lives in evals/ until stage 2.

    r = band(criteria, verdicts, nice_half=0.5)
    criteria: [{"id", "must", "kind"}]; verdicts: [{"id", "result"}] in the same order
    r["band"]     strong | good | partial | low | None (a must-have not checked)
    r["likely"]   ids of must-haves judged likely (named on the card: "Not stated, likely")
    r["incidental"] ids of must-haves not shown but judged incidental to the work (a verdict with "incidental": true);
                  they never put a person in Low or Partial by themselves (owner, 5 Dec)
    r["confirm"]  True when the band holds only if the likely ones are confirmed in an interview
"""
from __future__ import annotations

import math

RULE_VERSION = "score.v2"
RESULTS = ("met", "likely", "partly", "not_found", "not_checked")
NO_LIKELY = ("years", "language", "certificate")  # stated or not: never inferred


def guard(kind: str, result: str) -> str:
    """`likely` is allowed only for skill and field. On years, language or certificate it counts as not found."""
    if result == "likely" and kind in NO_LIKELY:
        return "not_found"
    return result if result in RESULTS else "not_found"


def band(criteria: list[dict], verdicts: list[dict], nice_half: float = 0.5) -> dict:
    rs = [guard(c.get("kind", "skill"), v["result"]) for c, v in zip(criteria, verdicts)]
    inc = [bool(v.get("incidental")) and c.get("kind", "skill") not in NO_LIKELY and r in ("not_found", "partly")
           for c, v, r in zip(criteria, verdicts, rs)]
    if sum(1 for c, i in zip(criteria, inc) if c.get("must") and i) > 1:  # one incidental must-have at most (agent-set)
        inc = [False] * len(inc)
    musts = [(c, r) for c, r, i in zip(criteria, rs, inc) if c.get("must") and not i]
    nices = [r for c, r in zip(criteria, rs) if not c.get("must")]
    likely = [c.get("id") for c, r in musts if r == "likely"]
    incidental = [c.get("id") for c, i in zip(criteria, inc) if c.get("must") and i]
    out = {"rule_version": RULE_VERSION, "results": rs, "likely": likely, "incidental": incidental,
           "confirm": False}
    if any(r == "not_found" for _, r in musts):
        return {**out, "band": "low"}
    if any(r == "partly" for _, r in musts):
        return {**out, "band": "partial"}
    if any(r == "not_checked" for _, r in musts):
        return {**out, "band": None}
    if likely or incidental:  # every must-have met or likely (or incidental): Good at best, confirm in an interview
        return {**out, "band": "good", "confirm": True}
    met = sum(1 for r in nices if r == "met")  # a nice-to-have judged likely does not count toward Strong
    if not nices or met >= math.ceil(nice_half * len(nices)):
        return {**out, "band": "strong"}
    return {**out, "band": "good"}
