#!/usr/bin/env python3
"""Blind ranking packets for the owner and the Opus reviewer: 12 masked real CVs per focus JD, random order,
no scores. Writes .agents/local/silver/exp/reference/{jd-08,jd-10}.md and key.json (letter -> cv id).
Run: .agents/local/silver/tools/.venv/bin/python -I silver/exp/blind_packet.py"""
import json, os, random

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
D = os.path.join(ROOT, ".agents/local/silver")
REF = os.path.join(D, "exp", "reference")
FOCUS = ["jd-08", "jd-10"]
PER = 4  # per stratum: top, middle, lateral
SEED = 20261216


def main():
    rng = random.Random(SEED)
    pool = [json.loads(l) for l in open(os.path.join(D, "exp", "pool.jsonl"), encoding="utf-8")]
    real = [r for r in pool if not r["id"].startswith(("gm-", "fx-"))]  # people only: no gamed or synthetic CVs
    os.makedirs(REF, exist_ok=True)
    key = {}
    for jd in FOCUS:
        chosen = []
        for tag in ("top", "middle", "lateral"):
            c = [r for r in real if f"{jd}:{tag}" in r["why"] and r not in chosen]
            chosen += c[:PER]
        others = [r for r in real if r not in chosen]
        rng.shuffle(others)
        chosen += others[: 12 - len(chosen)]
        rng.shuffle(chosen)
        letters = "ABCDEFGHIJKL"
        key[jd] = {letters[k]: r["id"] for k, r in enumerate(chosen)}
        jd_text = open(os.path.join(D, "jds", f"{jd}.md"), encoding="utf-8").read().strip()
        out = [f"# Blind ranking: {jd}", "",
               "Rank these 12 people for this job, 1 = the one you would most want to talk to first.",
               "Judge as a recruiter: could this person do the job, counting what they could learn fast?",
               "No scores are shown on purpose. Fill the table at the end. About 15 minutes.", "",
               "## The job", "", jd_text, ""]
        for k, r in enumerate(chosen):
            out += [f"## Candidate {letters[k]}", "", r["text"].strip(), ""]
        out += ["## Your ranking", "", "| Rank | Candidate letter | One-line reason (optional) |", "|---|---|---|"]
        out += [f"| {n} |  |  |" for n in range(1, 13)]
        open(os.path.join(REF, f"{jd}.md"), "w", encoding="utf-8").write("\n".join(out) + "\n")
        print(f"{jd}: {len(chosen)} candidates -> {os.path.join(REF, jd + '.md')}")
    json.dump(key, open(os.path.join(REF, "key.json"), "w"), indent=1)


if __name__ == "__main__":
    main()
