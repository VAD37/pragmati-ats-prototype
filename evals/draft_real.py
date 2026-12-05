"""Draft criteria for job texts with one or more draft prompt versions; prints must-haves and kinds per job.

Mock by default ($0, the rules mock). --real prints the estimate and refuses without --yes; caps --max-usd
(0.10) for the run; every real call is a ledger line. Job files are read as text only (untrusted data).
Run: docker run --rm --env-file <repo>/.env --entrypoint python -v <repo>:/repo -w /repo pragmati-app:local \
     -m evals.draft_real --client silico <files...> [--prompt draft-criteria.v2 --prompt draft-criteria.v3] [--real --yes]
"""
from __future__ import annotations

import argparse
import json
import os
import sys
import uuid
from datetime import datetime, timezone
from pathlib import Path

from app.ai import calls, client, patterns
from app.ai.tags import TagList

ROOT = Path(__file__).resolve().parents[1]
LEDGER = ROOT / "evals" / "ledger.jsonl"
os.environ.setdefault("AI_PROMPTS_DIR", str(ROOT / "evals" / "prompts"))


def load_tags() -> dict[str, TagList]:
    data = json.loads((ROOT / "evals" / "tags" / "skill-tags.json").read_text(encoding="utf-8"))
    return {c: TagList(rows, data["version"]) for c, rows in data["clients"].items()}


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("files", nargs="+")
    ap.add_argument("--client", required=True, choices=["silico", "carbon"])
    ap.add_argument("--prompt", action="append")
    ap.add_argument("--real", action="store_true")
    ap.add_argument("--yes", action="store_true")
    ap.add_argument("--max-usd", type=float, default=0.10)
    ap.add_argument("--out")
    a = ap.parse_args()
    prompts = a.prompt or [calls.PROMPT["draft"]]
    tls = load_tags()
    tl = tls[a.client]
    jobs = []
    for f in a.files:
        text = Path(f).read_text(encoding="utf-8", errors="replace")
        clean, _ = patterns.clean_job_text(text)
        jobs.append((Path(f).name, clean))
    mode = "real" if a.real else "inproc"
    reqs = [(n, pv, calls.draft_request(t, tl.prompt_block(), prompt_version=pv)) for n, t in jobs for pv in prompts]
    est = 0.0
    for _, _, r in reqs:
        n_in = len(json.dumps(r, ensure_ascii=False)) // 3
        est += calls.cost(calls.MODEL, {"input_tokens": n_in, "output_tokens": 800})
    print(f"{len(reqs)} draft calls, mode {mode}, estimate ${est:.4f} (cap ${a.max_usd})")
    if a.real and not a.yes:
        print("refused: add --yes")
        return 1
    if a.real and est > a.max_usd:
        print("refused: estimate over the cap")
        return 1
    run_id = f"draft-v3-{uuid.uuid4().hex[:6]}"
    spent, out = 0.0, []
    for i, (name, pv, req) in enumerate(reqs, 1):
        if spent >= a.max_usd:
            print("stopped: cap reached")
            break
        sent = client.send("draft", pv, req, mode)
        row = {"job": name, "prompt": pv, "status": sent.status, "criteria": (sent.reply or {}).get("criteria", [])}
        if mode == "real":
            usd = calls.cost(sent.model, sent.usage)
            spent += usd
            row["cost_usd"] = usd
            line = {"ts": datetime.now(timezone.utc).isoformat(timespec="seconds"), "run": run_id, "model": sent.model,
                    "purpose": "eval: draft_criteria", "call": f"draft-{i}", "prompt_version": pv,
                    "effort": calls.EFFORT, "input_tokens": sent.usage.get("input_tokens", 0),
                    "output_tokens": sent.usage.get("output_tokens", 0),
                    "cache_read_tokens": sent.usage.get("cache_read_input_tokens", 0),
                    "cache_write_tokens": sent.usage.get("cache_creation_input_tokens", 0), "cost_usd": usd,
                    "ms": sent.ms}
            with LEDGER.open("a", encoding="utf-8") as f:
                f.write(json.dumps(line, ensure_ascii=False) + "\n")
        out.append(row)
        musts = [c for c in row["criteria"] if c.get("must")]
        print(f"\n{name} {pv} {sent.status}: {len(musts)} must of {len(row['criteria'])}")
        for c in row["criteria"]:
            print(f"  {'MUST' if c.get('must') else 'nice'} {c.get('kind'):<11} {c.get('tag'):<24} "
                  f"{c.get('level') or '':<8} {c.get('text')}")
    print(f"\nspent ${spent:.6f}")
    if a.out:
        Path(a.out).write_text(json.dumps({"run": run_id, "mode": mode, "spent_usd": spent, "rows": out},
                                          ensure_ascii=False, indent=1), encoding="utf-8")
    return 0


if __name__ == "__main__":
    sys.exit(main())
