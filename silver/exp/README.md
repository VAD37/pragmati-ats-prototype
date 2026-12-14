# Screening experiment (v2 vs v1, 50 CVs)

Tests whether scoring a CV the way a recruiter reads it beats the v1 must-have checklist, and whether it resists CV gaming. Plan and pass marks: `report.md` (results) and the hypothesis table in it. The AI gives scores and evidence only; people decide (no verdicts, no questions).

## What v2 is
- `role_briefs.json`: per JD, set by the hiring manager (here a stand-in): must-haves left out as fantasy or not provable, dealbreakers (flag only), and how long a hire may take to get up to speed.
- `ramp_table.json`: typical learning times between related skills, a guide for the model.
- `prompt_v2.md`: per CV x JD the model gives must-have items marked shown (used in real work) or stated (only listed), a reasoning score 0-100, gaps with ramp-up months, and CV-level flags (hidden instruction, timeline mismatch).
- `v2score.py`: the final score is computed in code: 0.6 x reasoning + 0.4 x match - 5 per month of ramp-up beyond the allowed wait (cap 30). Flags: scores disagree by more than 25; a dealbreaker missing.
- `listwise.py` (owner's H12): one call reads all 50 CVs against one JD's prose and sorts them.

## Run (from repo root; PY = `.agents/local/silver/tools/.venv/bin/python`, P = `.agents/local/silver/exp`)
1. Pool, 40 real + 10 gamed: `$PY -I silver/exp/select.py`
2. Blind packets for the owner and Opus: `$PY -I silver/exp/blind_packet.py`. The owner fills the table at the end of `$P/reference/jd-08.md` and `jd-10.md`.
3. v2: `$PY -I silver/score.py --variant v2 --pool $P/pool.jsonl --labels $P/labels_v2.jsonl --cost $P/cost.jsonl --max-usd 15`
4. v1 on the gamed copies: same with `--variant v1 --labels $P/labels_v1_gamed.jsonl --ids <gm-...>`
5. Stability: v2 with `--rescore 5 --retest $P/labels_v2_retest.jsonl`
6. Sonnet: v2 with `--model claude-sonnet-5-5 --labels $P/labels_v2_sonnet.jsonl --ids <real ids>`
7. Listwise: `$PY -I silver/exp/listwise.py --jd jd-08 --seed 1` (seeds 1 and 2, jd-08 and jd-10)
8. Analysis: `$PY -I silver/exp/analyze_exp.py` writes `report-data.json` (aggregates) and `$P/review/` (local, side by side per focus JD).

Everything under `.agents/local/` stays out of git: it holds CV text, quotes and ids.
