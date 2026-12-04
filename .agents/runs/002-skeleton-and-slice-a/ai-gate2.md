Gate 2, AI part, round 002: FAIL

Validator: cold, Sonnet. No real AI call made; `AI_MODE=real` never set. `pragmati-dev` untouched. Reruns used a copy of the repo (app, evals, fixtures, db) in the scratchpad and a throwaway container `pragmati-val-db` on its own network, no published port. Both are removed.

Format: claim | what I got | pass / fail / not rerun.

## Check 1: claims rerun

1. `node tests/checks/run.mjs --role ai`: 6 of 16 pass (7, 8, 9, 10, 15, 16), 10 fail | same 6 pass, same 10 fail, every detail line identical to the pasted block | pass
2. Mock eval `evals/run.py` (same-band 55/60 = 91.7%, within one 60/60, per criterion 532/546 = 97.4%, hidden kept 3/3, results met 334 / not_found 131 / partly 81, bands low 19 / strong 15 / good 14 / partial 12, request scan 60/0/0/0, drafts 12 jobs / 111 criteria / faults 0 / 95 of 109 / pay lines 0, expected-to-got table) | fresh run `eval-r002-mock-20261204T070158` gives identical figures on every line | pass
3. The 60-pair comparison against `fixtures/expected/pairs.json`, recomputed by me in Node from the stored rows | 60 pairs, same band 55, within one 60, verdicts 532 of 546, transition table identical, expected bands in the rows match `pairs.json` | pass
4. e2e on a throwaway DB (schema, keep, seed, then `ai_login` and `jobs_login` passwords): criteria, roles, 13 facts (12 read, 1 judge), card with short_line, verdicts, "band low, missing musts 1, not checked 0, rule score.v1" | identical. First score had results met / not_checked / not_found, band null, 1 open; band low after the judge | pass
5. Same work run twice: `{'new_calls': 0, 'new_usage_rows': 0, 'new_usd': 0.0}` | identical | pass
6. After a public reset the read reuses the stored reply: `new_calls 0, new_usage_rows 1, status reused, cost 0, facts_back 12` | identical | pass
7. `AI_BUDGET_USD=0` refuses: work failed with `ai_budget_reached`, usage `refused` $0 `read_cv`, event `ai.call_refused {budget, read_cv}`, 0 calls | identical | pass
8. Mock switches: malformed gives failed `ai_reply_malformed`; down gives ready, `ai_unavailable`, attempts 1, then ok when back; slow gives done | outcomes identical | pass
9. Slow switch time "2.2 s" | stored `e2e-latest.json` says 2.2; my rerun with the dev stack busy gave 3.8 s. The outcome (done) is the same; the time depends on load | pass, with note
10. Request scan: 5 requests, planted found 0, job and CV together 0; facts missing a version 0 of 39 | identical | pass
11. `evals/run.py --golden` cost table (Haiku 60 reads $0.0741; Sonnet 10 pairs $0.114 to $0.224; Sonnet 60 $0.554 to $1.214; Opus 10 $0.228 to $0.448; Opus 60 $1.108 to $2.428) | identical to the report's rounded table | pass
12. "$0 budget ends `ai_budget_reached`" and "0 calls, $0" | covered by rows 5 to 7 | pass
13. `ai_login` password failure on the shared `pragmati-dev` stack (the `ai` part idles with `PoolTimeout`) | cannot be rerun without touching `pragmati-dev` | not rerun
14. The "How to reproduce" steps | worked as written (image `pragmati-app:local`, pgvector 0.8.0-pg15). Running e2e twice on one DB fails on a unique key, so the report should say a fresh DB is needed for each run | pass, with note

## Check 2: numbers recomputed

15. Spent "stays at $0.007364 (the round 001 ledger)" | `evals/ledger.jsonl` has 11 rows. Their `cost_usd` sums to 0.0073626, which rounds to $0.007363. The same $0.007364 is in `platform-report.md` and probably comes from the init rebuild. Check 8 prints $0.0074 | fail (1 in the 6th decimal)
16. Tag counts Carbon Bank 114, Silico 111, version 1; "tags added only, no id changed" | 114 and 111 rows in `db/seed/040_skill_tags.sql`. Against HEAD: 100 and 97 before, 0 ids removed, 28 added (14 + 14) | pass
17. Cost estimate: 60 Haiku reads about $0.074 | $0.0741 (252,023 in, 87,260 out; prices from `app/ai/calls.py` PRICE, which match `docs/ai-model-budget.md` lines 30 to 32) | pass
18. "Haiku reads for the 10-pair pilot about $0.012" | `evals/run.py --golden --pairs 10` gives $0.0187 (64,957 in, 20,190 out). The report's figure is about the 60-read figure divided by 6 and leaves out the per-client cache writes | fail
19. Golden batch table in the report vs. the arithmetic | rows reproduce from the script (see 11). "Opus can pass the $2 cap at the high end": Opus 60 high is $2.43 | pass
20. Pilot total "about $0.25": 0.012 plus 0.11 to 0.22 gives 0.12 to 0.23; with the $0.0187 reads it is 0.13 to 0.24 | pass ("about $0.25" holds either way)
21. Check 9 "0 of 65 requests" and "6 pass" counts | `node tests/checks/run.mjs --role ai` output matches. Note: checks 7 to 10, 15 and 16 read the stored evidence files, so they only check what the stored run says, not a fresh run. I did the fresh runs above (rows 2 to 10) | pass

## Check 3: citations (all 14 checked; fewer than 20)

22. "`DONE.md` line 26" for the $2 cap | the row numbered 26 (file line 218) says "for $2 at most", and a 10-pair pilot first | pass
23. `.agents/docs/ai/ai-contract.md` sections 4.6, 4.7, 4.8 and 8, plus the v2 notes | headings exist (4.4 prompt v2 fixes, 4.6 backend, 4.7 budget, 4.8 tag list, 8 tables) | pass
24. "All of these are also in `.agents/decisions.md`" (10 decisions) | rows 92 to 101 cover all 10, with the same undo steps | pass
25. Contract 4.6 for the `score` work kind, key `score:<job_id>:<cv_id>[:<12>]` | e2e shows two score rows with those keys, the second with a 12-character suffix. `apply`, `load` and `score` are in `app/ai/scoring.py` | pass
26. `.agents/checks/ai.md` "Last reviewed" line updated and six "Watch for" lines added; "check text unchanged" | the diff shows one changed line and six added | pass
27. `docs/ai-model-budget.md` as the price source (in the code comment) | lines 30 to 32 match PRICE | pass
28. "POST /mock/reset does not clear `app.ai.mock.SEEN`" | `SEEN` appears only in `app/ai/mock.py`; `app/mocks/server.py` reset does not touch it | pass
29. "`app/requirements.txt` is unchanged" | not in git status | pass

## Check 4: files

30. All files the report names exist: `app/ai/{work,service,calls,client,budget,scoring,tags,patterns,dates,mock,rules}.py`, `evals/{run,e2e}.py`, `evals/prompts/*.v2.md` (3), `evals/tags/{extra.json,make-tags.mjs}`, `evals/runs/*.json`, `tests/checks/scripts/ai/1.mjs` to `16.mjs` plus `lib.mjs`, `.agents/docs/ai/ai-contract.md`, `.agents/checks/ai.md`, `app/ai/CLAUDE.md`, `evals/CLAUDE.md`, `db/seed/040_skill_tags.sql` | all present and modified or new; spot checks of content (work kinds, `/health` and `/metrics`, `hold` and `settle`, `worst_case`, 429 and 529 mapping, `--real` cap) hold | pass
31. Files the report attributes to itself outside its own folders | none. Other changes in the working tree (`app/api/*`, `app/jobs/*`, `app/core/*`, `app/modules/`, `db/schema.sql`, `.agents/STAGES.md`, `.agents/checks/CLAUDE.md`, `.agents/checks/gates.md`) are not claimed by the AI report and none of the diffs I looked at touch AI work. `.agents/decisions.md` is edited too, and the report says so | pass

## Check 5: regressions (`node tests/checks/run.mjs`, whole)

Totals now: Test role 1 pass of 8 (STATUS.md committed: 3 pass of 8).

32. Test check 7 (committed: pass) | now fail: "2 fails with no issue line: stage 1 line 7 gates/*" | fail
33. Test check 8 (committed: pass) | now fail: "139 lines, wanted 140, removed `.agents/checks/gates.md`" | fail
34. Stage 1 exit line 7 (STATUS.md: true) | now fail: "1 checks with no guards: gates: notable" | fail
35. AI evaluation: 0 of 16 pass in the committed STATUS.md, now 6 | no regression | pass

All three regressions in 32 to 34 come from the untracked `.agents/checks/gates.md` (it changes the check count to 140 and has no check table in the format the runner reads). They are not caused by the AI report's work. The orchestrator or the test owner has to fix the runner or the file before committing.

## Counts

Claims checked: 35. Pass: 29 (2 with a note). Fail: 5. Not rerun: 1 (row 13).

## Fails

- 15. Spent in the report is $0.007364; the ledger rows sum to $0.0073626, which is $0.007363. Same figure is in `platform-report.md`.
- 18. Haiku reads for the 10-pair pilot: report "about $0.012"; `evals/run.py --golden --pairs 10` gives $0.0187.
- 32. Test check 7 passed in the committed STATUS.md and now fails; cause is `.agents/checks/gates.md` (not the AI work).
- 33. Test check 8 passed in the committed STATUS.md and now fails; cause is `.agents/checks/gates.md` (not the AI work).
- 34. Stage 1 exit line 7 was true in STATUS.md and now fails; cause is `.agents/checks/gates.md` (not the AI work).

For the AI builder only fails 15 and 18 apply, and both are small number fixes. Fails 32 to 34 belong to whoever owns `gates.md` and the check runner.
