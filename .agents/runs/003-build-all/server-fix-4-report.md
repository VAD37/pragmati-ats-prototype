# server-fix-4: AI check page (row 28)

Commit af316f9 (main, live). CI green (health, image, api, sql, live). Live on af316f9, seeded.

Works:
- keep.eval_runs.client_id (class C, row filter; null = site round from evals/run.py --store, read by all). keep.golden_pairs.set_by (class C). Pairs found again by file hash + job text hash, so they outlive a reset.
- db functions golden_pair_set (user) and eval_collect (AI role); event keys eval.started (pairs); work_add lets a user queue ai_eval.
- app/core/ops/aicheck.py; routes PUT /api/ai-check/golden, POST /api/ai-check/rounds (202, 409 no_golden_set), GET /api/ai-check (same shape, rounds oldest first).
- work kind ai_eval in app/ai/work.py: expected vs stored band per pair, no AI call, $0, mode = stack mode, one keep.eval_results per pair, event eval.run_stored.
- seed-demo.mjs: golden pairs from fixtures/expected/pairs.json for first job, one round. Carbon 5 pairs 60%/100%, Silico 4 pairs 100%/100%, Northwind none (own fixtures have no pairs).
- Tests: db/tests/87_fix4.sql (424 pass 0 fail), tests/api/step08-aicheck.mjs (in run-all, 37 of 37 pass).

Choices: round reads the band the product stored (no re-score: priced act); golden model = "expected_bands", cost 0; rounds stay oldest first (page and step 8 take the last); per-criterion not measured (null).

Differences for the screens:
- Golden line says "scored once by {model} for {usd}": model is expected_bands (hand-set bands). Wording should say "expected bands set by a user".
- per_criterion_pct is 0 when unmeasured: show "not measured" (verdicts not stored per round).
- Add 'ev.eval.started' label in web/src/i18n/names.*.ts ("An AI check was started").
- Optional: a "Start a check" button calling POST /api/ai-check/rounds then reloading GET /api/ai-check.
- hidden_kept of hidden_total is 0 of 0 with the seeded pairs (no hidden-instruction CV among them).

Left: per-criterion verdicts; step 8 story walk on live (tests/story not mine).
