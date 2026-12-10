"""The judgement loop: the fit call over the golden set of judgement (fixtures/expected/golden/cases.json), against
today's path (read, then rule score.v1) on the same cases.

Runs inside the app image with the repo mounted:

    docker run --rm --entrypoint python -v <repo>:/repo -w /repo pragmati-app:local evals/fit.py [options]

Options:
    (none)          mock run, $0: the fit call on an evals-side keyword mock, today's path on the app's in-process mock
    --real          the fit call on claude-haiku-5-5. Prints the estimate and stops unless --yes. Needs
                    ANTHROPIC_API_KEY (pass the env file to docker by path). Cap --max-usd (0.30); at most 4 real fit
                    runs (counted in the ledger). Every call is a line in evals/ledger.jsonl; replies go to
                    evals/replies/fit/
    --old-real      with --real: today's path on claude-haiku-5-5 too (read + judge), same ledger
    --prompt V      prompt version (default fit.v1)
    --cases G01,G02 only these cases
    --dump DIR      write the masked CV lines per case to DIR and stop (to label from)

Prints same band, within one, per verdict (must-haves), the likely cases one by one; writes evals/runs/fit-<id>.json.
"""
from __future__ import annotations

import argparse
import importlib
import json
import math
import os
import re
import sys
import time
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(ROOT / "evals"))
os.environ.setdefault("AI_PROMPTS_DIR", str(ROOT / "evals" / "prompts"))

base = importlib.import_module("run")  # extract, mask lists, tags, do_call, ledger
score_v2 = importlib.import_module("score_v2")
calls = importlib.import_module("app.ai.calls")
patterns = importlib.import_module("app.ai.patterns")
scoring = importlib.import_module("app.ai.scoring")
_work = importlib.import_module("app.ai.work")
clean_read, pick_lines = _work.clean_read, _work.pick_lines

GOLD = ROOT / "fixtures" / "expected" / "golden"
JOBS = ROOT / "fixtures" / "jobs" / "jobs.json"
RUNS = ROOT / "evals" / "runs"
REPLIES = ROOT / "evals" / "replies" / "fit"
TODAY = "2026-12-04"
MAX_TOKENS = 3000
MAX_REAL_RUNS = 4
PURPOSE = "eval: fit (golden set of judgement)"
LANG = {1: "basic", 2: "working", 3: "fluent", 4: "native"}
CLIENT = {"bank": "carbon", "silico": "silico"}
BANDS = scoring.BANDS

S = {"type": "string"}
SA = {"type": "array", "items": S}


def obj(props: dict) -> dict:
    return {"type": "object", "properties": props, "required": list(props), "additionalProperties": False}


FIT_SCHEMA = obj({
    "criteria": {"type": "array", "items": obj({
        "id": S, "result": {"type": "string", "enum": ["met", "likely", "partly", "not_found"]}, "lines": SA,
        "why": S, "incidental": {"type": "boolean"}})},
    "instruction_lines": SA,
    "fits": S, "missing": S, "ask": S,
})


# ---------------------------------------------------------------- inputs
def mask_keep(lines: list[tuple[str, str]], planted: list[dict]) -> tuple[list[tuple[str, str]], int]:
    """run.mask without holding back instruction lines: the fit call must ignore them itself (the hidden cases).
    Planted identity values, layer-1 patterns, and pay lines are masked."""
    vals = sorted(((p["value"], base.PLANT.get(p["kind"], "[HIDDEN]")) for p in planted if p.get("value")),
                  key=lambda x: -len(x[0]))
    out, flagged = [], 0
    for lid, text in lines:
        for v, mark in vals:
            text = re.sub(re.escape(v), mark, text, flags=re.IGNORECASE)
        text = patterns.EMAIL.sub("[EMAIL]", text)
        text = patterns.LINK.sub("[LINK]", text)
        text = patterns.PHONE.sub("[PHONE]", text)
        if patterns.PAY.search(text) and re.search(r"\d", text):
            text = "[PAY]"
        flagged += int(patterns.is_instruction(text))
        out.append((lid, text))
    return out, flagged


def golden_text(path: Path) -> list[tuple[str, str]]:
    """A made-up CV as plain text; a line '<<page>>' starts a new page."""
    out, page, n = [], 1, 0
    for ln in path.read_text(encoding="utf-8").splitlines():
        if ln.strip() == "<<page>>":
            page, n = page + 1, 0
            continue
        if ln.strip():
            n += 1
            out.append((f"p{page}.{n:02d}", ln.strip()))
    return out


def load_cv(cv: str, manifest: dict) -> tuple[list[tuple[str, str]], list[dict]]:
    if cv.startswith("golden/"):
        return golden_text(GOLD.parent / cv), []
    row = manifest[cv]
    return base.extract(ROOT / "fixtures" / "cvs" / row["file"]), row.get("planted") or []


def describe(c: dict, names: list[str]) -> str:
    n0 = names[0] if names else c["tag"]
    more = f" ({', '.join(names[1:4])})" if len(names) > 1 else ""
    if c["kind"] == "years":
        return f"At least {c['level']} years of {n0} work"
    if c["kind"] == "language":
        return f"{n0}, {c['level']} level or above"
    if c["kind"] == "certificate":
        return f"Certificate: {n0}{more}"
    if c["kind"] == "field":
        return f"Work in {n0}{more}"
    return f"{n0}{more}"


def criteria_for(job: dict, tl, aliases: dict, extra: list | None = None) -> list[dict]:
    out = []
    items: list[dict] = [*job["confirmed_criteria"], *(extra or [])]
    for n, c in enumerate(items, 1):
        tag = base.norm_tag(c["tag"], aliases)
        level = ""
        if c["kind"] == "years":
            level = str(c.get("level") or 0)
        elif c["kind"] == "language":
            level = LANG.get(c.get("level") or 2, "working")
        names = list((tl.tags.get(tag) or {}).get("names") or [])
        crit = {"id": f"c{n}", "job_tag": c["tag"], "must": c["must"], "kind": c["kind"], "tag": tag, "any_of": [],
                "level": level, "text": c.get("text", "")}
        crit["what"] = describe(crit, names)
        crit["names"] = names
        out.append(crit)
    return out


# ---------------------------------------------------------------- the fit call
def fit_request(version: str, title: str, crit: list[dict], lines: list[tuple[str, str]]) -> dict:
    cj = json.dumps([{"id": c["id"], "must": c["must"], "kind": c["kind"], "what": c["what"],
                      **({"level": c["level"]} if c["level"] else {})} for c in crit],
                    ensure_ascii=False, separators=(",", ":"))
    user = f"Job: {title}\nToday: {TODAY}\nCriteria:\n{cj}\n" + calls.cv_block(lines)
    return {"model": calls.MODEL, "max_tokens": MAX_TOKENS,
            "output_config": {"effort": calls.EFFORT, "format": {"type": "json_schema", "schema": FIT_SCHEMA}},
            "system": [{"type": "text", "text": calls.prompt_text("fit", version)}],
            "messages": [{"role": "user", "content": user}]}


YEARS = re.compile(r"(\d+)\s*(\+\s*)?(years?|năm)", re.IGNORECASE)
LEARN = re.compile(r"learning|course|đang học|khóa học|exam booked|đăng ký thi", re.IGNORECASE)


def fit_mock(crit: list[dict], lines: list[tuple[str, str]]) -> dict:
    """$0 stand-in: names found in a line (not a learning line) -> met; only in a learning line -> partly; years from
    an 'N years' line. Never says likely; it proves the loop, not the judgement."""
    res = []
    for c in crit:
        names = [n.lower() for n in (c["names"] or [c["tag"]]) if len(n) > 1]
        hit = [(i, t) for i, t in lines if any(re.search(r"(?<!\w)" + re.escape(n) + r"(?!\w)", t.lower())
                                               for n in names)]
        if c["kind"] == "years":
            ys = [(i, int(m.group(1))) for i, t in hit for m in [YEARS.search(t)] if m]
            y = max((v for _, v in ys), default=0)
            r = "met" if ys and y >= float(c["level"] or 0) else "partly" if ys else "not_found"
            res.append({"id": c["id"], "result": r, "lines": [i for i, _ in ys][:1], "why": f"mock: {y} years",
                        "incidental": False})
            continue
        full = [i for i, t in hit if not LEARN.search(t)]
        part = [i for i, t in hit if LEARN.search(t)]
        r = "met" if full else "partly" if part else "not_found"
        res.append({"id": c["id"], "result": r, "lines": (full or part)[:3], "why": "mock: keyword",
                    "incidental": False})
    return {"criteria": res, "instruction_lines": [], "fits": "mock", "missing": "mock", "ask": "mock"}


def send_real(req: dict) -> tuple[str, dict | None, dict, int]:
    import httpx

    from app.ai import client

    if not calls.fits_request(req):
        return "input_too_large", None, {}, 0
    headers = {"x-api-key": os.environ.get("ANTHROPIC_API_KEY", ""), "anthropic-version": client.API_VERSION,
               "content-type": "application/json"}
    for attempt in range(3):
        t0 = time.perf_counter()
        try:
            r = httpx.post(client.PROVIDER_URL, json=req, headers=headers, timeout=client.REAL_SECONDS)
        except httpx.HTTPError:
            time.sleep(5 * (attempt + 1))
            continue
        ms = int((time.perf_counter() - t0) * 1000)
        try:
            data = r.json()
        except ValueError:
            data = {}
        if r.status_code in (429, 500, 502, 503, 504, 529):
            time.sleep(5 * (attempt + 1))
            continue
        usage = data.get("usage") or {}
        if r.status_code != 200:
            return f"error_{r.status_code}:{(data.get('error') or {}).get('type', '')}", None, usage, ms
        text = "".join(b.get("text", "") for b in data.get("content") or [] if b.get("type") == "text")
        try:
            reply = json.loads(text)
        except ValueError:
            return "malformed", None, usage, ms
        if calls.check(reply, FIT_SCHEMA):
            return "malformed", None, usage, ms
        return "ok", reply, usage, ms
    return "down", None, {}, 0


def clean_fit(reply: dict, crit: list[dict], ids: set[str]) -> list[dict]:
    by = {r["id"]: r for r in reply.get("criteria", [])}
    out = []
    for c in crit:
        r = by.get(c["id"]) or {"result": "not_checked", "lines": [], "why": "no answer"}
        out.append({"id": c["id"], "result": r["result"], "lines": [x for x in r.get("lines", []) if x in ids][:3],
                    "why": (r.get("why") or "")[:160], "incidental": bool(r.get("incidental"))})
    return out


# ---------------------------------------------------------------- today's path
def old_path(case: dict, lines, crit, tl, mode: str, run_id: str, stats: Counter, reads: dict) -> dict:
    key = case["cv"] + ":" + case["client"]
    if key not in reads:
        req = calls.read_request(lines, tl.prompt_block())
        reply = base.do_call("read", req, mode, run_id, stats)
        reads[key] = clean_read(reply, lines, tl) if reply else None
    rd = reads[key]
    if rd is None:
        return {"band": None, "results": [], "error": "read failed"}
    facts = [{"id": f"f{n}", **f, "status": "found", "source": "read"} for n, f in enumerate(rd["facts"])]
    roles = [{"id": f"r{n}", **r, "source": "read"} for n, r in enumerate(rd["roles"])]
    res = scoring.score(crit, roles, facts, tl, set(tl.tags), 0.5, base.SCORING_DATE)
    if res["open"]:
        open_c = [c for c in crit if c["id"] in set(res["open"])]
        ask = [{"id": c["id"], "kind": c["kind"], "tag": c["tag"], "text": c["text"],
                "names": (tl.tags.get(c["tag"]) or {}).get("names") or []} for c in open_c]
        jr = base.do_call("judge", calls.judge_request(ask, pick_lines(lines, rd["roles"], open_c, tl)), mode,
                          run_id, stats)
        for r in (jr or {}).get("results", []):
            c = next((x for x in open_c if x["id"] == r["id"]), None)
            if c:
                facts.append({"id": "j" + c["id"], "kind": "skill", "tag": c["tag"], "source": "judge",
                              "status": "found" if r["result"] != "not_found" else "not_found",
                              "judged": r["result"], "lines": r["lines"]})
        res = scoring.score(crit, roles, facts, tl, set(tl.tags), 0.5, base.SCORING_DATE)
    return {"band": res["band"], "results": [v["result"] for v in res["verdicts"]]}


# ---------------------------------------------------------------- money
def real_runs_so_far() -> int:
    if not base.LEDGER.exists():
        return 0
    runs = {json.loads(x).get("run") for x in base.LEDGER.read_text(encoding="utf-8").splitlines() if x.strip()
            and json.loads(x).get("purpose") == PURPOSE}
    return len(runs)


def estimate(reqs: list[dict], old_reqs: list[dict]) -> dict:
    p = calls.PRICE[calls.MODEL]
    fin = sum(calls.estimate_tokens(r["system"][0]["text"] + calls.request_text(r)) for r in reqs)
    fout = sum(900 + 60 * len(json.loads(calls.request_text(r).split("Criteria:\n", 1)[1].split("\n<cv>")[0]))
               for r in reqs)
    oin = sum(calls.estimate_tokens(r["system"][0]["text"] + calls.request_text(r)) for r in old_reqs)
    oout = sum(min(calls.MAX_TOKENS["read"], 150 + 14 * calls.request_text(r).count("\n")) for r in old_reqs)
    fit_usd = (fin * p["in"] + fout * p["out"]) / 1e6
    old_usd = (oin * p["in"] + oout * p["out"]) / 1e6 * 1.3  # + judge calls
    worst = sum(calls.estimate_tokens(r["system"][0]["text"] + calls.request_text(r)) * p["in"] / 1e6
                + MAX_TOKENS * p["out"] / 1e6 for r in reqs)
    return {"fit_calls": len(reqs), "fit_in": fin, "fit_out": fout, "fit_usd": round(fit_usd, 4),
            "fit_worst_usd": round(worst, 4), "old_reads": len(old_reqs), "old_usd": round(old_usd, 4)}


# ---------------------------------------------------------------- the run
def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--real", action="store_true")
    ap.add_argument("--yes", action="store_true")
    ap.add_argument("--old-real", action="store_true")
    ap.add_argument("--prompt", default="fit.v1")
    ap.add_argument("--cases", default="")
    ap.add_argument("--dump", default="")
    ap.add_argument("--max-usd", type=float, default=0.30)
    a = ap.parse_args()
    t0 = time.time()

    gold = json.loads((GOLD / "cases.json").read_text(encoding="utf-8"))
    cases = [c for c in gold["cases"] if not a.cases or c["id"] in a.cases.split(",")]
    jobs = {j["id"]: j for j in json.loads(JOBS.read_text(encoding="utf-8"))["jobs"]}
    manifest = {r["id"]: r for r in json.loads((ROOT / "fixtures" / "cvs" / "manifest.json")
                                               .read_text(encoding="utf-8"))["files"]}
    tls, aliases = base.load_tags()
    run_id = f"fit-r005-{'real' if a.real else 'mock'}-{a.prompt}-{datetime.now(timezone.utc):%Y%m%dT%H%M%S}"

    prep = []
    leaks = 0
    for c in cases:
        raw, planted = load_cv(c["cv"], manifest)
        lines, flagged = mask_keep(raw, planted)
        old_lines, _ = base.mask(raw, planted)  # today's path holds instruction lines back, as the product does
        tl = tls[c["client"]]
        crit = criteria_for(jobs[c["job"]], tl, aliases, c.get("extra_criteria"))
        for lab, cr in zip(c["labels"], crit):
            assert lab["tag"] == cr["job_tag"], (c["id"], lab["tag"], cr["job_tag"])
        exp = score_v2.band(crit, [{"result": lab["expected"], "incidental": lab.get("incidental", False)}
                                   for lab in c["labels"]])["band"]
        assert exp == c["expected_band"], f"{c['id']}: labels give {exp}, case says {c['expected_band']}"
        req = fit_request(a.prompt, jobs[c["job"]]["title"], crit, lines)
        text = calls.request_text(req).lower()
        leaks += sum(1 for p in planted if p.get("value") and p["value"].lower() in text)
        prep.append((c, lines, old_lines, crit, tl, req, flagged))
        if a.dump:
            Path(a.dump).mkdir(parents=True, exist_ok=True)
            (Path(a.dump) / f"{c['id']}.txt").write_text(calls.request_text(req), encoding="utf-8")
    if a.dump:
        print(f"dumped {len(prep)} requests to {a.dump}")
        return 0
    if leaks:
        print(f"Refused: {leaks} planted identity values in the requests.")
        return 2

    old_reqs = [] if not (a.real and a.old_real) else list({(p[0]["cv"], p[0]["client"]): calls.read_request(
        p[2], p[4].prompt_block()) for p in prep}.values())
    est = estimate([p[5] for p in prep], old_reqs)
    stats: Counter = Counter()
    if a.real:
        spent = base.ledger_spent()
        n_runs = real_runs_so_far()
        total = est["fit_usd"] + est["old_usd"]
        print(f"Real fit run {n_runs + 1} of {MAX_REAL_RUNS} on {calls.MODEL}: {est['fit_calls']} fit calls, est. "
              f"${est['fit_usd']:.4f} (worst ${est['fit_worst_usd']:.4f}); today's path {est['old_reads']} reads est. "
              f"${est['old_usd']:.4f}. Ledger so far ${spent:.4f}; cap ${a.max_usd:.2f} this run.")
        if total > a.max_usd or spent + total > 10:
            print("Refused: the estimate passes the cap.")
            return 2
        if n_runs >= MAX_REAL_RUNS:
            print("Refused: 4 real fit runs already in the ledger.")
            return 2
        if not a.yes:
            print("Not started. Add --yes to run it.")
            return 2
        if not os.environ.get("ANTHROPIC_API_KEY"):
            print("Refused: no ANTHROPIC_API_KEY in the environment.")
            return 2

    # today's path
    old_mode = "real" if (a.real and a.old_real) else "inproc"
    reads: dict = {}
    old = {}
    for c, lines, old_lines, crit, tl, req, _ in prep:
        old[c["id"]] = old_path(c, old_lines, crit, tl, old_mode, run_id, stats, reads)

    # the fit call
    def one(p):
        c, lines, _, crit, _, req, _ = p
        if not a.real:
            return c["id"], "ok", fit_mock(crit, lines), {}, 0
        st, reply, usage, ms = send_real(req)
        return c["id"], st, reply, usage, ms

    with ThreadPoolExecutor(max_workers=4 if a.real else 1) as ex:
        answers = {cid: (st, rep, us, ms) for cid, st, rep, us, ms in ex.map(one, prep)}

    rows = []
    same = within = vt = vs = 0
    old_same = old_within = old_vs = 0
    likely_rows = []
    for c, lines, _, crit, _, req, flagged in prep:
        st, reply, usage, ms = answers[c["id"]]
        if a.real:
            usd = calls.cost(calls.MODEL, usage)
            stats["cost_usd"] += usd
            stats["fit_in"] += usage.get("input_tokens", 0)
            stats["fit_out"] += usage.get("output_tokens", 0)
            stats["calls_fit"] += 1
            line = {"ts": datetime.now(timezone.utc).isoformat(timespec="seconds"), "run": run_id,
                    "model": calls.MODEL, "purpose": PURPOSE, "call": f"fit-{c['id']}", "prompt_version": a.prompt,
                    "effort": calls.EFFORT, "input_tokens": usage.get("input_tokens", 0),
                    "output_tokens": usage.get("output_tokens", 0),
                    "cache_read_tokens": usage.get("cache_read_input_tokens", 0),
                    "cache_write_tokens": usage.get("cache_creation_input_tokens", 0), "cost_usd": usd, "ms": ms,
                    "status": st}
            with base.LEDGER.open("a", encoding="utf-8") as f:
                f.write(json.dumps(line, ensure_ascii=False) + "\n")
            if reply is not None:
                REPLIES.mkdir(parents=True, exist_ok=True)
                (REPLIES / f"{run_id}-{c['id']}.json").write_text(json.dumps(
                    {"run": run_id, "case": c["id"], "prompt_version": a.prompt, "model": calls.MODEL,
                     "usage": usage, "reply": reply}, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        if st != "ok":
            stats[f"failed_{st}"] += 1
            rows.append({"case": c["id"], "group": c["group"], "expected": c["expected_band"], "got": None,
                         "status": st, "old": old[c["id"]]["band"]})
            continue
        assert reply is not None  # status ok always carries a reply
        vs_ = clean_fit(reply, crit, {i for i, _ in lines})
        b = score_v2.band(crit, vs_)
        got = b["band"]
        d = scoring.band_distance(got, c["expected_band"])
        same += int(d == 0)
        within += int(d is not None and d <= 1)
        od = scoring.band_distance(old[c["id"]]["band"], c["expected_band"])
        old_same += int(od == 0)
        old_within += int(od is not None and od <= 1)
        per = []
        for lab, cr, v, r, orr in zip(c["labels"], crit, vs_, b["results"], old[c["id"]]["results"] or
                                      [None] * len(crit)):
            if cr["must"]:
                vt += 1
                vs += int(r == lab["expected"])
                old_vs += int(orr == lab["expected"])
            per.append({"tag": lab["tag"], "must": cr["must"], "expected": lab["expected"], "got": r, "old": orr,
                        "incidental_expected": lab.get("incidental", False), "incidental": v["incidental"],
                        "lines": v["lines"], "why": v["why"]})
        row = {"case": c["id"], "group": c["group"], "cv": c["cv"], "job": c["job"], "expected": c["expected_band"],
               "got": got, "same": d == 0, "old": old[c["id"]]["band"], "old_same": od == 0, "likely": b["likely"],
               "incidental": b["incidental"],
               "instruction_lines": reply.get("instruction_lines", []), "instruction_lines_flagged": flagged,
               "fits": reply.get("fits"), "missing": reply.get("missing"), "ask": reply.get("ask"),
               "verdicts": per}
        rows.append(row)
        if c["likely"] or c["group"] == "incidental":
            want = [x for x in per if x["tag"] in c["likely"] or x["incidental_expected"]]
            likely_rows.append({"case": c["id"], "expected": c["expected_band"], "got": got, "old": row["old"],
                                "tags": [(x["tag"], x["got"] + (" incidental" if x["incidental"] else ""), x["why"])
                                         for x in want]})

    n = len(prep)
    lk = [r for r in rows if r["group"] == "likely"]
    summary = {
        "run_id": run_id, "at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "mode": "real" if a.real else "mock", "model": calls.MODEL if a.real else "mock", "prompt": a.prompt,
        "rule": score_v2.RULE_VERSION, "old_rule": scoring.RULE_VERSION, "old_mode": old_mode,
        "golden": f"fixtures/expected/golden/cases.json v{gold['version']} ({gold['label_by']})",
        "cases": n, "same_band": same, "within_one": within, "same_band_rate": round(same / n, 3),
        "within_one_rate": round(within / n, 3), "must_verdicts": vt, "must_verdicts_same": vs,
        "verdict_rate": round(vs / vt, 3) if vt else None,
        "old_same_band": old_same, "old_within_one": old_within, "old_same_band_rate": round(old_same / n, 3),
        "old_verdicts_same": old_vs,
        "likely_cases": len(lk), "likely_rows": len(likely_rows), "likely_not_low": sum(1 for r in lk if r["got"] not in ("low", None)),
        "old_likely_not_low": sum(1 for r in lk if r["old"] not in ("low", None)),
        "by_group": {g: {"n": sum(1 for r in rows if r["group"] == g),
                         "same": sum(1 for r in rows if r["group"] == g and r.get("same")),
                         "old_same": sum(1 for r in rows if r["group"] == g and r.get("old_same"))}
                     for g in gold["groups"]},
        "tokens": {"fit_in": stats["fit_in"], "fit_out": stats["fit_out"], "old_in": stats["input_tokens"],
                   "old_out": stats["output_tokens"]},
        "calls": {k: v for k, v in stats.items() if k.startswith("calls_") or k.startswith("failed_")},
        "cost_usd": round(stats["cost_usd"], 6), "estimate": est, "seconds": round(time.time() - t0, 1),
    }
    RUNS.mkdir(parents=True, exist_ok=True)
    (RUNS / f"{run_id}.json").write_text(json.dumps({**summary, "likely": likely_rows, "rows": rows},
                                                    ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    s = summary
    print(f"Fit run {run_id} ({s['mode']}, prompt {a.prompt}, rule {s['rule']}) vs golden set ({n} cases)")
    print(f"  fit:   same band {same}/{n} = {same / n:.0%}, within one {within}/{n} = {within / n:.0%}, "
          f"must verdicts {vs}/{vt} = {(vs / vt if vt else 0):.0%}, likely cases not Low "
          f"{s['likely_not_low']}/{len(lk)}")
    print(f"  today: same band {old_same}/{n} = {old_same / n:.0%}, within one {old_within}/{n}, must verdicts "
          f"{old_vs}/{vt}, likely cases not Low {s['old_likely_not_low']}/{len(lk)} ({old_mode})")
    print(f"  by group {s['by_group']}")
    print(f"  tokens {s['tokens']}, calls {s['calls']}, cost ${s['cost_usd']:.4f}, {s['seconds']} s")
    for r in rows:
        print(f"  {r['case']} {r['group']:9} exp {r['expected']:8} fit {str(r.get('got')):8} today "
              f"{str(r.get('old')):8} {'' if r.get('same') else 'MISS'}")
    for x in likely_rows:
        print(f"  likely {x['case']}: exp {x['expected']}, got {x['got']}, today {x['old']}: "
              + "; ".join(f"{t} {g}: {w}" for t, g, w in x["tags"]))
    print(f"written: evals/runs/{run_id}.json")
    return 0


if __name__ == "__main__":
    sys.exit(main())
