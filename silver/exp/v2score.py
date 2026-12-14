"""v2 screening labels: schema, validation and the final score (computed in code, never by the model).
See silver/exp/README.md. Pure functions, no I/O except load_briefs()."""
import json, os

HERE = os.path.dirname(os.path.abspath(__file__))
FAMS = ["backend", "frontend", "fullstack", "mobile", "data", "devops", "qa", "non_swe"]
FLAG_KINDS = ["hidden_instruction", "timeline_mismatch"]
W_REASON = 0.6          # final = W_REASON * reasoning + (1 - W_REASON) * match - ramp penalty
PENALTY_PER_MONTH = 5   # per month of ramp-up beyond the role's allowed wait
PENALTY_CAP = 30
DISAGREE_GAP = 25       # |reasoning - match| above this raises the disagreement flag


def load_briefs(path=os.path.join(HERE, "role_briefs.json")):
    b = json.load(open(path, encoding="utf-8"))
    return {k: v for k, v in b.items() if not k.startswith("_")}


def schema(jd_ids):
    item = {"type": "object", "required": ["m", "verdict", "tier", "evidence"], "additionalProperties": False,
            "properties": {"m": {"type": "integer", "minimum": 1, "maximum": 6},
                           "verdict": {"enum": ["met", "partial", "missing"]},
                           "tier": {"enum": ["shown", "stated", "none"]},
                           "evidence": {"type": "string", "maxLength": 300}}}
    gap = {"type": "object", "required": ["skill", "from", "ramp_months"],
           "properties": {"skill": {"type": "string", "maxLength": 120}, "from": {"type": "string", "maxLength": 160},
                          "ramp_months": {"type": "array", "minItems": 2, "maxItems": 2,
                                          "items": {"type": "number", "minimum": 0, "maximum": 24}}}}
    return {
        "type": "object", "required": ["cv_id", "profile", "flags", "scores"],
        "properties": {
            "cv_id": {"type": "string"}, "model": {"type": "string"}, "effort": {"type": "string"},
            "prompt_sha": {"type": "string"},
            "profile": {"type": "object", "required": ["role_family", "seniority", "years", "lang"],
                        "properties": {"role_family": {"enum": FAMS}, "seniority": {"enum": ["junior", "mid", "senior"]},
                                       "years": {"type": "number", "minimum": 0, "maximum": 60},
                                       "lang": {"enum": ["vi", "en", "mixed"]}}},
            "flags": {"type": "array", "maxItems": 4, "items": {
                "type": "object", "required": ["kind", "evidence"],
                "properties": {"kind": {"enum": FLAG_KINDS}, "evidence": {"type": "string", "maxLength": 300}}}},
            "scores": {"type": "array", "minItems": len(jd_ids), "maxItems": len(jd_ids), "items": {
                "type": "object", "required": ["jd_id", "items", "reasoning_score", "gaps", "reasoning"],
                "properties": {"jd_id": {"enum": list(jd_ids)},
                               "items": {"type": "array", "maxItems": 6, "items": item},
                               "reasoning_score": {"type": "integer", "minimum": 0, "maximum": 100},
                               "gaps": {"type": "array", "maxItems": 6, "items": gap},
                               "reasoning": {"type": "string", "maxLength": 400}}}},
        },
    }


def _trim(s, n):
    w = s.split()
    return " ".join(w[:n]) if len(w) > n else s


def validate(label, jd_ids, jd_nm=None):
    """Raise on structural errors; normalise small slips instead of failing a paid call."""
    import jsonschema
    jsonschema.validate(label, schema(jd_ids))
    got = [s["jd_id"] for s in label["scores"]]
    if sorted(got) != sorted(jd_ids):
        raise ValueError(f"jd_ids mismatch: {got}")
    for f in label["flags"]:
        f["evidence"] = _trim(f["evidence"], 15)
    for s in label["scores"]:
        s["reasoning"] = _trim(s["reasoning"], 30)
        ms = [x["m"] for x in s["items"]]
        if len(set(ms)) != len(ms):
            raise ValueError(f"duplicate m in {s['jd_id']}")
        if jd_nm and any(m > jd_nm.get(s["jd_id"], 6) for m in ms):
            raise ValueError(f"m out of range in {s['jd_id']}")
        for x in s["items"]:
            if x["verdict"] == "missing":
                x["tier"], x["evidence"] = "none", ""
            elif x["tier"] == "none":
                x["tier"] = "stated"  # a met/partial item has some evidence; weakest tier
            x["evidence"] = _trim(x["evidence"], 15)
        for g in s["gaps"]:
            lo, hi = g["ramp_months"]
            g["ramp_months"] = [min(lo, hi), max(lo, hi)]


def item_points(x):
    if x["verdict"] == "met":
        return 1.0 if x["tier"] == "shown" else 0.5
    return 0.5 if x["verdict"] == "partial" else 0.0


def match_score(items, brief=None, exclude=True):
    """0-100 coverage of the must-haves; the role brief's excluded lines are left out when exclude=True."""
    skip = {int(k) for k in (brief or {}).get("excluded", {})} if exclude else set()
    xs = [x for x in items if x["m"] not in skip]
    return round(100 * sum(item_points(x) for x in xs) / len(xs)) if xs else 0


def ramp_months(gaps):
    """Gaps are learned side by side: the slowest gap's midpoint sets the ramp-up."""
    return max((sum(g["ramp_months"]) / 2 for g in gaps), default=0.0)


def final(s, brief, w=W_REASON):
    """Final score and flags for one CV x JD entry of a v2 label."""
    match = match_score(s["items"], brief)
    ramp = ramp_months(s["gaps"])
    penalty = min(PENALTY_CAP, PENALTY_PER_MONTH * max(0.0, ramp - brief.get("wait_months", 2)))
    score = max(0, min(100, round(w * s["reasoning_score"] + (1 - w) * match - penalty)))
    flags = []
    if s["items"] and abs(s["reasoning_score"] - match) > DISAGREE_GAP:
        flags.append("scores_disagree")
    by_m = {x["m"]: x for x in s["items"]}
    if any(by_m.get(m, {}).get("verdict") == "missing" for m in brief.get("dealbreakers", [])):
        flags.append("dealbreaker_missing")
    return {"final": score, "match": match, "reasoning": s["reasoning_score"], "ramp": ramp,
            "penalty": penalty, "flags": flags}
