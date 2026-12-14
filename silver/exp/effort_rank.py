"""Secondary analysis. Complete the same four-role test for the new effort settings."""

from itertools import product
from statistics import mean
import json
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
import judge_run as jr
from effort_run import MODELS
from judge_report import JUDGES, rho, rounded


def extend():
    # Reuse the original 16 low-effort calls. Keep the primary analysis frozen.
    names = {}
    for label, config in MODELS.items():
        name = next((k for k, v in jr.MODELS.items() if v == config), label)
        names[label] = name
        jr.MODELS[name] = config
    return names


def report(names):
    def scores(m, j, r):
        return [v[0] for v in jr.fetch(m, j, r)]

    out = {}
    for label, m in names.items():
        refs = {
            a: mean(rho(scores(a, j, x), scores(m, j, y)) for j, x, y in product(range(4), range(2), range(2)))
            for a in JUDGES
        }
        out[label] = dict(
            **refs,
            balanced=refs["astra"] / 2 + (refs["opus"] + refs["fable"]) / 4,
            stability=mean(rho(scores(m, j, 0), scores(m, j, 1)) for j in range(4)),
        )
    return out


if __name__ == "__main__":
    names = extend()
    if "--run" in sys.argv:
        sys.argv.extend(["--models", *names.values()])
        jr.main()
    else:
        print(json.dumps(rounded(report(names)), indent=2))
