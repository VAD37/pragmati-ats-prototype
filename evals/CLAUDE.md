# evals/ index

Owned by the AI evaluation owner. The contract these serve: [.agents/docs/ai/ai-contract.md](../.agents/docs/ai/ai-contract.md).

- `ledger.jsonl`: one line per real AI call made outside the product (spikes, evaluation runs). The product counts it as money already spent against the $10 budget. Append only.
- `prompts/`: the prompts the backend starts from. `app/ai/` uses read-cv.v2, draft-criteria.v3, judge.v2; v1 is the spike's. `fit.v*` is the fit call's, used by `fit.py` only for now; every version file is kept. The tag list is appended to read and draft at run time.
- `run.py`: the evaluation over the 60 pairs in `fixtures/` on the mock; prints same-band and within-one rates, writes `runs/<run id>.json` and `runs/latest-mock.json`. `--store` saves to `keep.eval_runs`. `--real` prints the estimate and refuses without `--yes` (cap `--max-usd`, 0.50); real replies go to `replies/`. `--golden` prints the golden-set estimate. Run: `docker run --rm --entrypoint python -v <repo>:/repo -w /repo pragmati-app:local evals/run.py`.
- `fit.py`: the judgement loop (round 005). The fit call (`prompts/fit.v*.md`) over the **first golden set of judgement** (`fixtures/expected/golden/cases.json`: 33 cases, labels agent-set, to be confirmed by the owner), banded by `score_v2.py` (rule `score.v2`, contract 3.5), beside today's path (read, then `score.v1`) on the same cases. Mock by default ($0); `--real` prints the estimate, needs `--yes`, caps $0.30 a run and 4 real runs (counted in the ledger); `--old-real` runs today's path real too. Writes `runs/fit-<id>.json`, replies to `replies/fit/`. Run: `docker run --rm --env-file <repo>/.env --entrypoint python -v <repo>:/repo -w /repo pragmati-app:local evals/fit.py [--real --yes] [--prompt fit.v2]`.
- `draft_real.py` (`python -m evals.draft_real`): drafts given job text files with one or more draft prompt versions (`--prompt`, repeatable), prints must-haves and kinds. Mock by default; `--real` prints the estimate, needs `--yes`, caps `--max-usd` (0.10), one ledger line per call. The product's draft prompt is `draft-criteria.v3` (report `d995f05:.agents/runs/005-ai-fit/draft-v3-report.md`).
- `score_v2.py`: the band rule with `likely`; pure, evals only until stage 2.
- `e2e.py`: the ai part end to end on a throwaway database (read, draft, judge, score, repeat, budget $0, mock switches); writes `runs/e2e-latest.json`. Its docstring gives the env it needs.
- `runs/`: evaluation and end-to-end evidence; the AI check scripts read the two `latest` files.
- `pilot/`: the real pilot through the product (`pilot.mjs` run, `telemetry.mjs` pages against ledger, `summary.mjs` tokens, quotes and the sent-text identity scan, `namecheck.mjs`, `live-mock.mjs` live mock path). Usage in each file's first lines. Result: `runs/pilot-*.json`; report `d995f05:.agents/runs/003-build-all/ai-pilot-report.md`.
- `replies/`: recorded real replies of product runs (`pilot-001/`: 10 reads, claude-haiku-5-5, $0.007875). The ledger holds their cost (run `pilot-003`).
- `tags/`: `extra.json` (tags and spellings added to the seed's lists) and `make-tags.mjs` (writes `db/seed/040_skill_tags.sql` and `skill-tags.json`).
- `spike/`: round 001 spike. `spike.py`, `tags.json`, `cvs/`, `jobs/`, `out/` (recorded real replies).

Rules: `claude-haiku-5-5` only unless a run is flagged as golden set or benchmark. Made-up or masked text only. Never write the API key into a file or output.
