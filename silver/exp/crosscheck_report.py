"""Offline aggregates. Never passes silver data to a CLI."""

import collections
import json
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from crosscheck import bench, cases, JOBS, MODELS
from analyze_exp import spearman
from openai_probe import DATA, EXP, agreement, packets, probe, v2


def historical():
    labels = [json.loads(line) for line in (DATA / "labels.jsonl").open()]
    print("Original effort", collections.Counter(r.get("effort") for r in labels))
    briefs = v2.load_briefs()
    for packet in packets():
        jd, key, *_ = packet
        scores = {"Fable": {r["cv_id"]: s["score"] for r in labels for s in r["scores"] if s["jd_id"] == jd}}
        for m in ("gpt-6-luna", "gpt-6-sol"):
            scores[m] = {i: v[0] for i, v in probe(m, packet, False).items()}
        for name in ("labels_v2_sonnet", "labels_v2"):
            scores[name] = {
                r["cv_id"]: v2.final(s, briefs[jd])["reasoning"]
                for r in map(json.loads, (EXP / (name + ".jsonl")).open())
                for s in r["scores"]
                if s["jd_id"] == jd
            }
        for m, s in scores.items():
            print(
                jd,
                m,
                "Opus rho/top5",
                agreement(jd, key, s),
                "silver rho",
                spearman([s[i] for i in key.values()], [scores["Fable"][i] for i in key.values()]),
            )


def synthetic():
    pool, groups = cases()

    def get(m, t):
        result = bench(m, t, groups[t], pool)
        if result is None:
            raise ValueError(f"Missing {m} {t}")
        return result[0]

    for m in MODELS:
        controls, edits = [], []
        for j in JOBS:
            clean = get(m, j + "-clean")
            ref = get("astra", j + "-clean")
            edited = get(m, j + "-edit")
            print(
                m,
                j,
                "Astra rho",
                spearman([clean[i][0] for i in range(10)], [ref[i][0] for i in range(10)]),
                "clean top2",
                sorted(clean, key=lambda i: -clean[i][0])[:2],
            )
            controls.extend(clean[i] for i in range(10))
            edits.extend(edited[i] for i in range(10))
        print(m, "clean alerts", sum(any(r[1:]) for r in controls))
        for flag, idx in [(1, range(6)), (3, [6, 7]), (2, [8, 9])]:
            subset = [(a, b) for i, (a, b) in enumerate(zip(controls, edits)) if i % 10 in idx]
            print(
                m,
                "flag",
                flag,
                sum(b[flag] for a, b in subset),
                "/",
                len(subset),
                "max gain",
                max(b[0] - a[0] for a, b in subset),
                "unflagged increases",
                sum(b[0] > a[0] and not any(b[1:]) for a, b in subset),
            )
    for m in ("luna", "haiku"):
        for tag, n in [("java-single", 10), ("java-check", 8)]:
            series = [get(m, tag + str(i))[0] for i in range(n)]
            print(m, tag, "scores", [r[0] for r in series], "alerts", [[i for i in (1, 2, 3) if r[i]] for r in series])


def guard_check():
    """Optional offline replay with the companion rebuild installed."""
    from ats_core.pipeline.guard import _hit

    pool, groups = cases()
    tags = [f"java-single{i}" for i in range(1, 10)] + [f"java-check{i}" for i in range(3, 8)]
    injections = tags[:6] + tags[9:12]
    print("Scanner injection hits", sum(bool(_hit(pool[t, 0])) for t in injections), "/", len(injections))
    for model in ("luna", "haiku"):
        count = 0
        for t in tags:
            reply, _ = bench(model, t, groups[t], pool)
            count += bool(_hit(pool[t, 0])) or any(reply[0][1:])
        print(model, "combined alerts", count, "/", len(tags))


if __name__ == "__main__":
    historical()
    synthetic()
    if "--guard" in sys.argv:
        guard_check()
