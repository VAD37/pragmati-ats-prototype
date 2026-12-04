# server-fix-5 report, round 003

Schema and `db/seed/` changed: `db/schema.sql` (`eval_collect`), `db/seed/040`, `070`, new `072`. A deploy rebuilds `public`; the gate run reseeds live.

## Row 28, step 8: fixed
- Cause: the mock reader never sees a hidden-instruction line. The pattern layer holds it back (`cv_masked_lines.held_back`) before the AI read, so `cv_reads.instruction_lines` stays empty and `eval_collect()` counted 0 hidden CVs.
- Fix: `eval_collect()` counts a CV as hidden when the AI read flagged a line OR the pattern layer held one back (the stored CV's own mark, no file name). `GET /api/ai-check` is unchanged.
- Seed (`scripts/seed-demo.mjs`): the golden set of each pilot already held the fixture CV with a hidden instruction (Carbon cb-029, Silico si-015, both expected low); the seed now counts them, fails when none is in the set, and makes a new round when the last one has a different pair count or has not seen the hidden CV (keep tables outlive a reset).
- Proof (stories stack, mock, clean reset and seed): story step 8 PASS for Carbon ("hidden-instruction CVs kept 1 of 1") and Silico (same).
- The mock keeps the fit: the product gives the hidden CV `low` from its facts, the golden says `low`.
- CI `api` failure after da54429 was the API test, not the product: `step08-aicheck.mjs` set every fifth pair one band away and that pair was the hidden CV. The test now keeps the hidden CV's pair right (names from the manifest's `hidden_instruction`) and asserts the job holds one and `hidden_total >= 1`. Nothing weakened: it asserts more than before. CI run on d5d95c5 green.

## Rows 43, 44, Northwind step 9: fixed
- Cause 1: Northwind's skill tag list was the spike list only, so the story job's must-have "3 or more years in frontend development" had no tag and no CV could meet it: all 49 low.
- Cause 2: its seeded jobs were Silico's frontend and devops texts while its upload run holds the architects, devops and QA people of the CV pool.
- Fix: Northwind takes the second pilot's full list (`evals/tags/make-tags.mjs` writes `db/seed/072_third_client_skill_tags.sql`, after the client row; first try in 040 failed the client foreign key on reset, caught on the stack and fixed in 6572cf6). Own job texts in `fixtures/jobs/northwind.json`, `nw_platform_engineer.txt`, `nw_test_automation.txt`; `plain-client.mjs` reads their titles. No client name in `app/`.
- Proof: seeded Northwind first job strong 2, good 2, partial 1, low 15; story job after the fix strong 1, good 4, low 44; `--client northwind --step 1-9`: 1 to 7 and 9 PASS ("Lý Phương Oanh moved good to strong, Phan Khanh Loan rejected").
- Row 44 (P1 `9:application.decided`) follows 9: not re-walked here.

## Left
- Northwind step 8 still fails ("No check has run yet"): the plain client has no golden pairs of its own in `fixtures/expected/pairs.json` (pairs are for the pilots' jobs). Not asked for here.
- Stale golden pairs from the API test (20 pairs on Carbon) make the seed start one more round per run on a stack that was not freshly built; harmless.
- The stories image must be rebuilt after a pull (`stories` runs `pragmati-app:stories` from `.agents/local/stories/wt`; use its compose file or the db password is refused).
