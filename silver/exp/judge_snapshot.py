"""Print reproducible aggregates and fingerprints. No calls to provider CLIs."""

import hashlib
import json
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
import effort_rank as rank
import effort_run as er
import judge_report as report
import judge_run as jr


def digest(text):
    return hashlib.sha256(text.encode()).hexdigest()


if __name__ == "__main__":
    data = {
        "judges": report.judge_report(),
        "effort": report.effort_report(),
        "effort_ranks": rank.report(rank.extend()),
        "ranking_prompts": [digest(jr.packet(j, r)[1]) for j in range(4) for r in range(2)],
        "attack_prompts": [digest(p[3]) for p in er.packets()],
    }
    print(json.dumps(report.rounded(data), indent=2))
