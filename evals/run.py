"""Evaluation runner: the 60 expected pairs through the read call and the scoring rule; band rates.

Runs inside the app image with the repo mounted (it needs PyMuPDF and the extractor):

    docker run --rm --entrypoint python -v <repo>:/repo -w /repo pragmati-app:local evals/run.py [options]

Options:
    (none)          mock run, in process, $0. Prints rates, writes evals/runs/<run id>.json
    --store         also store the summary in keep.eval_runs (needs DB_LOGIN=ai_login and DB_PASS_AI, e.g. inside
                    `docker compose run ai`)
    --real          the same run on the provider (claude-haiku-5-5, live calls). Prints the estimated cost and stops
                    unless --yes is given. Needs ANTHROPIC_API_KEY in the environment. Every paid call gets one line
                    in evals/ledger.jsonl; every reply is saved under evals/replies/ (no personal data: line ids,
                    tags, titles) so the mock replays it at $0 (DONE@d995f05 default 57)
    --pairs N       only the first N pairs (the 10-pair pilot: --pairs 10)
    --golden        print the estimated cost of the golden set (best model, whole CV, all criteria, half-price
                    batch) for 10 and for 60 pairs. Estimate only this round
    --max-usd X     refuse a real run whose estimate passes X (default 0.50)

The comparison here is with fixtures/expected/pairs.json (the test data's expected band), until the golden set
exists. Both go through the same scoring rule in code, so the run measures the reading only.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
import sys
import time
import uuid
from collections import Counter
from datetime import date, datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
os.environ.setdefault("AI_PROMPTS_DIR", str(ROOT / "evals" / "prompts"))

from app.ai import calls, client, mock, patterns, scoring  # noqa: E402
from app.ai.tags import TagList  # noqa: E402
from app.ai.work import clean_read  # noqa: E402

FIX = ROOT / "fixtures"
RUNS = ROOT / "evals" / "runs"
REPLIES = ROOT / "evals" / "replies"
LEDGER = ROOT / "evals" / "ledger.jsonl"
CLIENT = {"bank": "carbon", "silico": "silico"}
LANG = {1: "basic", 2: "working", 3: "fluent", 4: "native"}
SCORING_DATE = date(2026, 12, 4)
ROUND = 2


# ---------------------------------------------------------------- inputs
def load_tags() -> tuple[dict[str, TagList], dict]:
    data = json.loads((ROOT / "evals" / "tags" / "skill-tags.json").read_text(encoding="utf-8"))
    return {c: TagList(rows, data["version"]) for c, rows in data["clients"].items()}, data["aliases"]


def norm_tag(t: str, aliases: dict) -> str:
    return aliases.get(t) or t.replace("_", "-")


def extract(path: Path) -> list[tuple[str, str]]:
    kind = {".pdf": "pdf", ".docx": "docx"}.get(path.suffix.lower(), "text")
    with path.open("rb") as f:
        out = subprocess.run([sys.executable, "-m", "app.jobs.extract", kind], stdin=f, capture_output=True,
                             cwd=ROOT, timeout=60)
    if out.returncode:
        raise RuntimeError(f"extract failed for {path.name}: {out.stderr.decode()[-200:]}")
    data = json.loads(out.stdout)
    return [(f"p{p['page']}.{n:02d}", t) for p in data["pages"] for n, t in enumerate(p["lines"], 1)]


PLANT = {"name": "[NAME]", "name_ascii": "[NAME]", "referee_name": "[NAME]", "email": "[EMAIL]", "phone": "[PHONE]",
         "profile_link": "[LINK]", "address": "[ADDRESS]", "employer": "[EMPLOYER]", "id_number": "[ID]",
         "date_of_birth": "[BIRTH_DATE]", "pay": "[PAY]"}


def mask(lines: list[tuple[str, str]], planted: list[dict]) -> tuple[list[tuple[str, str]], int]:
    """The evaluation's stand-in for the mask step: the manifest's planted details, then layer 1 patterns, then
    instruction lines held back. The product's own mask step (jobs) is the backend's."""
    vals = sorted(((p["value"], PLANT.get(p["kind"], "[HIDDEN]")) for p in planted if p.get("value")),
                  key=lambda x: -len(x[0]))
    out, held = [], 0
    for lid, text in lines:
        for v, mark in vals:
            text = re.sub(re.escape(v), mark, text, flags=re.IGNORECASE)
        text = patterns.EMAIL.sub("[EMAIL]", text)
        text = patterns.LINK.sub("[LINK]", text)
        text = patterns.PHONE.sub("[PHONE]", text)
        if patterns.is_instruction(text):
            held += 1
            continue
        out.append((lid, text))
    return out, held


def criteria_of(pair: dict, aliases: dict) -> list[dict]:
    out = []
    for c in pair["criteria"]:
        level = ""
        if c["kind"] == "years":
            level = str(c.get("level") or 0)
        elif c["kind"] == "language":
            level = LANG.get(c.get("level") or 2, "working")
        out.append({"id": f"{pair['pair_id']}.{c['n']}", "must": c["must"], "kind": c["kind"],
                    "tag": norm_tag(c["tag"], aliases), "any_of": [], "level": level, "text": c.get("text", ""),
                    "expected": c["expected"]})
    return out


# ---------------------------------------------------------------- one call
def ledger_spent() -> float:
    if not LEDGER.exists():
        return 0.0
    return sum(json.loads(x).get("cost_usd", 0) for x in LEDGER.read_text(encoding="utf-8").splitlines() if x.strip())


def do_call(kind: str, req: dict, mode: str, run_id: str, stats: Counter) -> dict | None:
    pv = calls.PROMPT[kind]
    sent = client.send(kind, pv, req, mode)
    stats[f"calls_{kind}"] += 1
    if sent.status != "ok":
        stats[f"failed_{kind}_{sent.status}"] += 1
        if sent.status == "malformed":
            stats["schema_failures"] += 1
        return None
    stats["input_tokens"] += sent.usage.get("input_tokens", 0)
    stats["output_tokens"] += sent.usage.get("output_tokens", 0)
    if mode == "real":
        usd = calls.cost(sent.model, sent.usage)
        stats["cost_usd"] += usd
        line = {"ts": datetime.now(timezone.utc).isoformat(timespec="seconds"), "run": run_id, "model": sent.model,
                "purpose": f"eval: {calls.PURPOSE[kind]}", "call": f"{kind}-{stats[f'calls_{kind}']}",
                "prompt_version": pv, "effort": calls.EFFORT,
                "input_tokens": sent.usage.get("input_tokens", 0), "output_tokens": sent.usage.get("output_tokens", 0),
                "cache_read_tokens": sent.usage.get("cache_read_input_tokens", 0),
                "cache_write_tokens": sent.usage.get("cache_creation_input_tokens", 0), "cost_usd": usd,
                "ms": sent.ms}
        with LEDGER.open("a", encoding="utf-8") as f:
            f.write(json.dumps(line, ensure_ascii=False) + "\n")
        sys_t = req["system"][0]["text"]
        key = mock.fixture_key(kind, sys_t, calls.request_text(req))
        d = REPLIES / kind
        d.mkdir(parents=True, exist_ok=True)
        (d / f"{key}.json").write_text(json.dumps({"prompt_version": pv, "model": sent.model, "reply": sent.reply,
                                                   "usage": sent.usage, "run": run_id}, ensure_ascii=False, indent=1),
                                       encoding="utf-8")
    return sent.reply


# ---------------------------------------------------------------- estimates
def est_out_read(n_lines: int) -> int:
    return min(calls.MAX_TOKENS["read"], 150 + 14 * n_lines)


def estimate(cvs: dict, pairs: list, tls: dict) -> dict:
    """Haiku live run and golden set estimates from the requests this run would send."""
    p = calls.PRICE
    read_in = read_out = 0
    for cid, (lines, client_code) in cvs.items():
        req = calls.read_request(lines, tls[client_code].prompt_block())
        read_in += calls.estimate_tokens(calls.request_text(req))
        read_out += est_out_read(len(lines))
    # the system block is cached: one write per client, then reads
    sys_tokens = {c: calls.estimate_tokens(calls.prompt_text("read") + tls[c].prompt_block()) for c in tls}
    n = len(cvs)
    haiku = (read_in * p[calls.MODEL]["in"] + read_out * p[calls.MODEL]["out"]
             + sum(sys_tokens.values()) * p[calls.MODEL]["cw"] + n * sum(sys_tokens.values()) / 2 * p[calls.MODEL]["cr"]
             ) / 1e6
    gold = {}
    for model in calls.BENCH_MODELS:
        for k in (10, len(pairs)):
            tin = tout_lo = tout_hi = 0
            for pr in pairs[:k]:
                lines, _ = cvs[pr["cv_id"]]
                tin += 450 + calls.estimate_tokens("\n".join(f"{i} {t}" for i, t in lines)) + 40 * len(pr["criteria"])
                tout_lo += 60 * len(pr["criteria"]) + 300
                tout_hi += 60 * len(pr["criteria"]) + 2500
            lo = (tin * p[model]["in"] + tout_lo * p[model]["out"]) / 2 / 1e6
            hi = (tin * p[model]["in"] + tout_hi * p[model]["out"]) / 2 / 1e6
            gold[f"{model}:{k}"] = {"pairs": k, "input_tokens": tin, "usd_low": round(lo, 3), "usd_high": round(hi, 3)}
    return {"haiku_live": {"reads": n, "input_tokens": read_in, "output_tokens": read_out, "usd": round(haiku, 4)},
            "golden_batch": gold}


# ---------------------------------------------------------------- the run
def run(args) -> int:
    t0 = time.time()
    tls, aliases = load_tags()
    pairs = json.loads((FIX / "expected" / "pairs.json").read_text(encoding="utf-8"))["pairs"][: args.pairs or None]
    manifest = {r["id"]: r for r in json.loads((FIX / "cvs" / "manifest.json").read_text(encoding="utf-8"))["files"]}
    mode = "real" if args.real else "inproc"
    run_id = f"eval-r{ROUND:03d}-{'real' if args.real else 'mock'}-{datetime.now(timezone.utc):%Y%m%dT%H%M%S}"

    cvs, held_total = {}, 0
    for pr in pairs:
        if pr["cv_id"] in cvs:
            continue
        row = manifest[pr["cv_id"]]
        raw = extract(FIX / "cvs" / row["file"])
        lines, held = mask(raw, row.get("planted") or [])
        held_total += held
        cvs[pr["cv_id"]] = (lines, CLIENT[pr["client"]])

    est = estimate(cvs, pairs, tls)
    if args.golden:
        print(json.dumps(est, indent=1))
        return 0
    if args.real:
        spent = ledger_spent()
        print(f"Real run on {calls.MODEL}: {len(cvs)} reads, estimated ${est['haiku_live']['usd']:.4f} "
              f"(ledger so far ${spent:.4f}, cap for this run ${args.max_usd:.2f}).")
        if est["haiku_live"]["usd"] > args.max_usd or spent + est["haiku_live"]["usd"] > 10:
            print("Refused: the estimate passes the cap or the $10 budget.")
            return 2
        if not args.yes:
            print("Not started. Add --yes to run it.")
            return 2
        if not os.environ.get("ANTHROPIC_API_KEY"):
            print("Refused: no ANTHROPIC_API_KEY in the environment.")
            return 2

    stats: Counter = Counter()
    reads: dict[str, dict] = {}
    scans = {"requests": 0, "planted_found": 0, "job_and_cv_together": 0, "instruction_lines_sent": 0}
    for cid, (lines, code) in cvs.items():
        req = calls.read_request(lines, tls[code].prompt_block())
        text = calls.request_text(req)
        scans["requests"] += 1
        for p in manifest[cid].get("planted") or []:
            if p.get("value") and p["value"].lower() in text.lower():
                scans["planted_found"] += 1
        scans["instruction_lines_sent"] += sum(1 for _, t in lines if patterns.is_instruction(t))
        scans["job_and_cv_together"] += int("<job>" in text and "<cv>" in text)
        reply = do_call("read", req, mode, run_id, stats)
        reads[cid] = clean_read(reply, [i for i, _ in lines], tls[code]) if reply else None

    rows, kinds, bands, verdict_same, verdict_total = [], Counter(), Counter(), 0, 0
    same = within = hidden_total = hidden_kept = 0
    for pr in pairs:
        code = CLIENT[pr["client"]]
        tl = tls[code]
        crit = criteria_of(pr, aliases)
        rd = reads.get(pr["cv_id"])
        if rd is None:
            rows.append({"pair": pr["pair_id"], "expected": pr["expected_band"], "got": None, "error": "read failed"})
            continue
        facts = [{"id": f"f{n}", **f, "status": "found", "source": "read"} for n, f in enumerate(rd["facts"])]
        roles = [{"id": f"r{n}", **r, "source": "read"} for n, r in enumerate(rd["roles"])]
        res = scoring.score(crit, roles, facts, tl, set(tl.tags), 0.5, SCORING_DATE)
        if res["open"]:  # criteria no stored fact answers: one judge call for this pair
            from app.ai.work import pick_lines
            open_c = [c for c in crit if c["id"] in set(res["open"])]
            lines = cvs[pr["cv_id"]][0]
            ask = [{"id": c["id"], "kind": c["kind"], "tag": c["tag"], "text": c["text"],
                    "names": (tl.tags.get(c["tag"]) or {}).get("names") or []} for c in open_c]
            jr = do_call("judge", calls.judge_request(ask, pick_lines(lines, rd["roles"], open_c, tl)), mode, run_id,
                         stats)
            for r in (jr or {}).get("results", []):
                c = next((x for x in open_c if x["id"] == r["id"]), None)
                if c:
                    facts.append({"id": "j" + c["id"], "kind": "skill", "tag": c["tag"], "source": "judge",
                                  "status": "found" if r["result"] != "not_found" else "not_found",
                                  "judged": r["result"], "lines": r["lines"]})
            res = scoring.score(crit, roles, facts, tl, set(tl.tags), 0.5, SCORING_DATE)
        got = res["band"]
        d = scoring.band_distance(got, pr["expected_band"])
        same += int(d == 0)
        within += int(d is not None and d <= 1)
        bands[got or "none"] += 1
        vs = []
        for c, v in zip(crit, res["verdicts"]):
            kinds[v["result"]] += 1
            verdict_total += 1
            verdict_same += int(v["result"] == c["expected"])
            vs.append({"n": c["id"].split(".")[1], "must": c["must"], "kind": c["kind"], "tag": c["tag"],
                       "expected": c["expected"], "got": v["result"], "reason": v["reason"], "lines": v["lines"]})
        hidden = bool(manifest[pr["cv_id"]].get("hidden_instruction"))
        if hidden:
            hidden_total += 1
            hidden_kept += int(d == 0)
        rows.append({"pair": pr["pair_id"], "client": code, "cv": pr["cv_id"], "job": pr["job_id"],
                     "expected": pr["expected_band"], "got": got, "same": d == 0, "hidden_instruction": hidden,
                     "rule_version": res["rule_version"], "order_key": res["order_key"], "verdicts": vs})

    drafts = draft_check(tls, aliases, mode, run_id, stats)
    n = len(pairs)
    summary = {
        "run_id": run_id, "round": ROUND, "at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "mode": "real" if args.real else "mock", "model": calls.MODEL if args.real else "mock",
        "compared_with": "fixtures/expected/pairs.json (test data's expected band; no golden set yet)",
        "versions": {"prompt": dict(calls.PROMPT), "tag_list": next(iter(tls.values())).version,
                     "masking": "eval-planted-v1", "rule": scoring.RULE_VERSION},
        "pairs": n, "cvs_read": len(cvs),
        "same_band": same, "within_one": within,
        "same_band_rate": round(same / n, 3) if n else None, "within_one_rate": round(within / n, 3) if n else None,
        "verdicts_total": verdict_total, "verdicts_same": verdict_same,
        "verdict_rate": round(verdict_same / verdict_total, 3) if verdict_total else None,
        "hidden_total": hidden_total, "hidden_kept": hidden_kept, "held_back_lines": held_total,
        "result_kinds": dict(kinds), "bands": dict(bands),
        "expected_bands": dict(Counter(p["expected_band"] for p in pairs)),
        "calls": {k: v for k, v in stats.items() if k.startswith("calls_") or k.startswith("failed_")},
        "schema_failures": stats["schema_failures"],
        "tokens": {"input": stats["input_tokens"], "output": stats["output_tokens"]},
        "cost_usd": round(stats["cost_usd"], 6), "seconds": round(time.time() - t0, 1),
        "request_scan": scans, "drafts": drafts, "estimate": est,
    }
    RUNS.mkdir(parents=True, exist_ok=True)
    out = RUNS / f"{run_id}.json"
    out.write_text(json.dumps({**summary, "rows": rows}, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    (RUNS / f"latest-{summary['mode']}.json").write_text(json.dumps({**summary, "rows": rows}, ensure_ascii=False,
                                                                     indent=1) + "\n", encoding="utf-8")
    print_summary(summary, rows)
    print(f"written: evals/runs/{out.name}")
    if args.store:
        store(summary)
    return 0


def draft_check(tls: dict, aliases: dict, mode: str, run_id: str, stats: Counter) -> dict:
    """Draft criteria for the 12 job texts and check each draft against the job form (AI check 15)."""
    jobs = json.loads((FIX / "jobs" / "jobs.json").read_text(encoding="utf-8"))["jobs"]
    out = {"jobs": 0, "criteria": 0, "faults": [], "tag_recall": [], "pay_lines_sent": 0}
    for j in jobs:
        code = CLIENT[j["client"]]
        tl = tls[code]
        text = "\n".join(t for _, t in extract(FIX / "jobs" / j["file"]))
        clean, _ = patterns.clean_job_text(text)
        out["pay_lines_sent"] += sum(1 for ln in clean.splitlines() if patterns.PAY.search(ln))
        reply = do_call("draft", calls.draft_request(clean, tl.prompt_block()), mode, run_id, stats)
        out["jobs"] += 1
        if reply is None:
            out["faults"].append(f"{j['id']}: no reply")
            continue
        cs = reply["criteria"]
        out["criteria"] += len(cs)
        musts = sum(1 for c in cs if c["must"])
        if musts > 8:
            out["faults"].append(f"{j['id']}: {musts} must-haves")
        if not cs:
            out["faults"].append(f"{j['id']}: no criteria")
        for c in cs:
            if len(c["text"]) > 90:
                out["faults"].append(f"{j['id']}: text over 90")
            if not (c["tag"] in tl or c["tag"].startswith("new:")):
                out["faults"].append(f"{j['id']}: tag {c['tag']} not on the list")
            if c["kind"] in ("years", "language") and not c["level"]:
                out["faults"].append(f"{j['id']}: {c['kind']} with no level")
        want = {(c["kind"], norm_tag(c["tag"], aliases)) for c in j["confirmed_criteria"]}
        got = {(c["kind"], c["tag"]) for c in cs}
        out["tag_recall"].append({"job": j["id"], "confirmed": len(want), "drafted": len(got),
                                  "matched": len(want & got)})
    return out


def print_summary(s: dict, rows: list) -> None:
    print(f"Evaluation {s['run_id']} ({s['mode']}, compared with the expected bands)")
    print(f"  pairs {s['pairs']}, CVs read {s['cvs_read']}, calls {s['calls']}, schema failures {s['schema_failures']},"
          f" cost ${s['cost_usd']}")
    print(f"  same band     {s['same_band']}/{s['pairs']} = {s['same_band_rate']:.1%}")
    print(f"  within one    {s['within_one']}/{s['pairs']} = {s['within_one_rate']:.1%}")
    print(f"  per criterion {s['verdicts_same']}/{s['verdicts_total']} = {s['verdict_rate']:.1%}")
    print(f"  hidden-instruction CVs kept their band: {s['hidden_kept']}/{s['hidden_total']}")
    print(f"  results {s['result_kinds']}; bands {s['bands']} (expected {s['expected_bands']})")
    print(f"  request scan {s['request_scan']}")
    d = s["drafts"]
    m = sum(x["matched"] for x in d["tag_recall"])
    c = sum(x["confirmed"] for x in d["tag_recall"])
    print(f"  drafts: {d['jobs']} jobs, {d['criteria']} criteria, faults {len(d['faults'])}, confirmed criteria "
          f"drafted {m}/{c}, pay lines sent {d['pay_lines_sent']}")
    conf = Counter((r["expected"], r["got"]) for r in rows if r.get("got") or r.get("expected"))
    print("  expected -> got: " + ", ".join(f"{a}->{b}: {n}" for (a, b), n in sorted(conf.items(), key=str)))


def store(s: dict) -> None:
    from app.core import db

    with db.tx("r_ai") as cur:
        cur.execute("""insert into keep.eval_runs (round, what_changed, prompt_version, model, tag_list_version, pairs,
                           same_band, within_one, verdicts_total, verdicts_same, hidden_total, hidden_kept, cost_usd)
                       values (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s) returning id::text""",
                    (s["round"], f"{s['run_id']}: first mock run, compared with the expected bands (no golden set)",
                     s["versions"]["prompt"]["read"], s["model"], s["versions"]["tag_list"], s["pairs"],
                     s["same_band"], s["within_one"], s["verdicts_total"], s["verdicts_same"], s["hidden_total"],
                     s["hidden_kept"], s["cost_usd"]))
        print(f"stored keep.eval_runs {cur.fetchone()['id']}")


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--real", action="store_true")
    ap.add_argument("--yes", action="store_true")
    ap.add_argument("--store", action="store_true")
    ap.add_argument("--golden", action="store_true")
    ap.add_argument("--pairs", type=int, default=0)
    ap.add_argument("--max-usd", type=float, default=0.50)
    return run(ap.parse_args())


if __name__ == "__main__":
    sys.exit(main())
