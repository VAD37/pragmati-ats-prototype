Gate 1, backend, round 002 (slice A): FAIL

Work checked: commit 5f07e83, read from a worktree at that commit (app/api, app/core, app/jobs, app/modules, scripts/seed-demo.mjs, tests/api, and the db functions they call). Report and brief read: `backend-report.md`, `backend-brief.md`. Sources read: `docs/_old_feedback`, `.agents/owner-feedback.md`, `DONE.md` (steps 1 to 9, 11; defaults 59, 60, 62, 66, 68, 70, 71, 80), `platform-core.md`, `case-brief.md`, `api.md`, `events.md`, `criteria.md`, `messages.md`, `decisions.md` (row "Slice A details" and the rows above it), `security-design.md` for the limits.

Items (item | source line | result)

## Check 1 and 4: traces, silent areas

1. Jobs: make from template, text or file; criteria edit and confirm (ops/jobs.py) | DONE step 1, defaults 32 to 34 | pass
2. Bank job needs a budgeted HR position; pay band from its grade (modules/carbon/__init__.py) | DONE step 1; decisions "Slice A details" | pass
3. Pay band mapping G1 to G4 staff, G5 to G7 specialist, G8 and G9 manager, E executive | decisions "Slice A details" (from fixtures/jobs/jobs.json) | pass
4. Silico module registered for `review.confirmed`, writes nothing yet | DONE step 16 | pass
5. Upload, runs, stages, source, consent time (api/runs.py, ops/runs.py, jobs/intake.py) | DONE step 2; case-brief has consent as silent ("leave out"), but DONE step 2 and DR-5.4:71 ask for the time | pass
6. Same file skipped; same person by email or phone merged; split (intake.py, ops/work.py, ops/people.py) | DONE step 3, default 3 | pass
7. Identity hidden before the AI, one event per CV with counts (core/mask.py, ops/work.py) | DONE step 4, default 12 | pass
8. Screened list, quotes copied from stored lines, four bands (api/screening.py) | DONE step 5, default 36 | pass
9. Default sort best fit first; `sort=missing_first` kept | decisions row "Default sort of the screened list" (orchestrator). DONE step 5 says missing must-haves come first | pass, logged. Note A below
10. Cost panel, $4.12 "quoted", limit never above `AI_BUDGET_USD`, $10 | DONE step 6, handout $4.12, ai-model-budget | pass
11. AI check page reads `keep.eval_runs` and `keep.golden_pairs`; pass line 60 | DONE step 8, default 44 | pass
12. Decisions with reason of 20 or more; reason on `decisions`, event holds `reason_chars` | DONE step 9 | pass
13. Notes and tags, no free text in events | DONE step 10, default 39 | pass
14. Hidden-match: 404, one `access.blocked`, no search text stored (hidden_match in schema.sql) | DONE step 11 | pass
15. `GET /api/hr-positions`, `/api/home`, `/api/tags`, `/api/session/users` (`primary`, `can`), brand accent and logo | orchestrator brief decision 2; decisions "Slice A details"; owner feedback 1 | pass. The `home` 14-day window is untraced (Fails 14)
16. No screen, user, role, permission, setting or service added beyond the brief | case-brief sections 8 and 9 | pass
17. Original CV served as a file download (api/screening.py:303 to 318, `Content-Disposition: attachment`) | DONE default 80 ("no download button and no file link"), owner feedback line 17 | fail (Fails 3)

## Check 2: untraced details a user does not see

18. Limits taken from `upload_limits` settings: 10 MB file, 95 MB request, 1,500 files, 100 to 1 ratio, 20 000 job-text characters, 30 drafts an hour, 2 open runs, 1.5 GB stored | `security-design.md` lines 106 to 110; decisions row "Security design choices" and "Agent-set numbers" | pass
19. 20 seconds and 256 MB for the read child; 30 pages a file | decisions row "Agent-set numbers", security-design line 106 | pass
20. Other limits in code: reason 2,000, note 4,000, tag name 60, typed name 2 to 120, title 120, place 120, level 40, criteria per job 40, `any_of` 5, tag 80, job text minimum 20, home 14 days | no source, no decisions row | fail (Fails 14)

## Check 3: contradictions

21. Error texts against `messages.md` | messages.md rows | fail (Fails 1)
22. The word "team" on screen from the API and operations | DONE default 62 ("never team"; the word comes from a setting) | fail (Fails 2)
23. `cv.scored` and `run.finished` fields | events.md section 3; criteria step 5 | fail (Fails 4)
24. A decision made by user type: routes and operations (`grep` for role, user_type) | DONE default 68 | pass. Only the `primary` flag reads `user_type == "demo_lead"` (known, assigned)
25. Client name or code in a condition outside `app/modules/` | DONE default 59, platform-core rule 1 | pass: 0 branches. Hits are a comment (`core/ops/__init__.py:6`) and `Bank` in an employer suffix list (`core/patterns.py:54`), which is a general word, not a condition
26. Free text, name, email or phone in an event | events.md rules | pass. Event details hold counts, codes, ids and lengths only. `GET /api/events` joins the person's name on for display; it is not stored in the event
27. Free text or personal data in a log line | security-design line 134 | pass. The log lines in app/api, app/core, app/jobs hold work ids, kinds and codes

## Check 5: platform core

28. Client branches in the core | platform-core | pass: 0
29. Shared share | platform-core: 80% or more | pass: recounted 57 lines in `app/modules`, 4,859 elsewhere in `app`, 98.8%. The HR connector sits in `core/modules.py` and the route in `api/jobs.py` (known, assigned)

## Check 6: scope

30. Slice B and C routes stay 501 (`api/skeleton.py`) | brief | pass

## Must steps: pass line against code and test

31. Step 1: pass line (a) "screening runs started on an unconfirmed job: 0", (e) job row holds the position | `step01-jobs.mjs` | fail (Fails 6)
32. Step 2 | `criteria.md` step 2 | fail (Fails 5)
33. Step 3 | `criteria.md` step 3 | fail (Fails 7)
34. Step 4 | `criteria.md` step 4 | fail (Fails 8)
35. Step 5 | `criteria.md` step 5 | fail (Fails 9)
36. Step 6 | `criteria.md` step 6 | fail (Fails 10)
37. Step 7: five filter events, 0 new calls, $0 | `step07-repeat.mjs` checks all three | pass. Note B
38. Step 8: shape only, the numbers are the AI owner's | `step08-aicheck.mjs` | pass, as the report says. Note C
39. Step 9 | `criteria.md` step 9 | fail (Fails 11)
40. Step 11 | `criteria.md` step 11 | fail (Fails 12)

## Claims in the report

41. Commits `a4c32b3`, `88639ff`, `268d570` on main; lines of code 57 and 4,858 (recount 4,859); 0 client branches; no user-type gate in routes and operations | recounted and grepped | pass
42. "Three database functions still refuse by role name" (report line 247) | schema.sql | fail (Fails 13)
43. Seed script "signs in through the product's own routes" and exits non-zero on the first failure | scripts/seed-demo.mjs | pass. It makes 20 CVs from one source in one run per client, not the 125 CVs in three batches of step 2 or the 100 and more of default 81; the brief set 20

## Fails

1. Error texts differ from `messages.md`, or have no row there. Not the text in `messages.md`: `not_found` "Nothing found." (`api/errors.py:12`, `core/errors.py:10`, `api/server.py:59`); `not_signed_in` "Your session ended. Sign in again." (`api/errors.py:13`); sign-in `outside_system_down` "Sign-in is not answering. Try again." (`api/session.py:23`, no "in a minute"); `file_too_large` "This ZIP is over 95 MB ..." for any file (`api/runs.py:80`); `too_many_runs` "Two batches are already open. Stop or close one ..." (`core/ops/runs.py:41`); `budget_capped` "The limit cannot pass $X, the cap set for this site." (`api/screening.py:488`, `:498`); run-item `file_too_large` and `storage_full` (`api/common.py:13`, `:18`). No row in `messages.md` and not logged: `text_too_long`, `slow_down` (`core/ops/jobs.py:76`, `:81`; `api/screening.py:496`), `job_file_too_large` (`api/jobs.py:221`, `:230`), the bank module's refusals (`modules/carbon/__init__.py:30` to `:37`, sent as `bad_request`), 20 run-item texts in `api/common.py:12` to `:34`, and the codes `not_ready` and `server_error` (`api/session.py:24`, `api/server.py:75`), which `api.md` section 4 does not list either. Fix: put each text in `messages.md` and send it, or log it as agent-set.
2. The word "team" on screen, from code (not the seed): `api/session.py:104` and `:109` (the sign-in "can" line: "Sees every team", "Sees no team"); `core/ops/jobs.py:70` and `:110`; `core/ops/people.py:123`, `:128`, `:129`. DONE default 62: the word comes from a setting, never "team". The seed's own "team" is known and assigned; these are in the API and operations. Fix: take the word from the unit kind or a setting.
3. `GET /api/cvs/{id}/file` sends the original CV as a download (`api/screening.py:303` to `:318`, `Content-Disposition: attachment`). DONE default 80 and owner feedback line 17: read in the page, no download, no file link. Owner feedback row 23 is still "open", so this is the work not yet done; the route and the `open_original` action are in slice A as built.
4. Events do not carry the fields the sources name. `cv.scored` holds `band`, `model`, `reused`, `judge_calls`, `rule_version` (`core/ops/work.py:221`); `events.md` and `criteria.md` step 5 also name `input_tokens`, `output_tokens`, `cost_usd`. `reused` is true only on a rescreen (`p.get("rescreen")`), so a CV already read for another job shows `reused: false`. DONE step 5: "model, tokens, cost, and whether a stored result was reused". `run.finished` lacks `ai_calls` and `cost_usd` (`core/runstate.py:70`; `events.md` lists both).
5. Step 2 pass line, not what code and test check. (c) pages read plus flagged equal pages in the file: `jobs/extract.py:17` and `:33` stop at 30 pages with no flag, while `pages_found` is the full count (`jobs/intake.py:275`), so for a CV over 30 pages the sum is short; `events.md` says "Always". `hidden_dropped` is the constant 0 (`jobs/intake.py:277`); no code drops small text, so the number claims a measure it does not make. Test `step02-upload.mjs` has 4 files from one source: no ZIP, no three batches, no 125 CVs, no (e) "another page opens within 2 seconds while the run is in progress", no per-stage status for (b). The pages check (`q.pages.length === q.pages_total`) compares two counts from the same read.
6. Step 1 pass line (a) "screening runs started on a job with unconfirmed criteria: 0": `ops/runs.py:30` refuses, but `step01-jobs.mjs` never tries it. The job from a file (PDF or Word), and a bank job from pasted text, are not tested (the report admits the file one). (e) the job row holds the position: the test checks the pay band, not `hr_position_id`.
7. Step 3 test can pass with nothing proved: `step03-duplicates.mjs:22` to `:26`. If the two files already merged on an earlier run, it takes the else branch and passes on any stored `person.split` event, and `person.merged` is read over all events, not this run's. (a) "AI calls made for the duplicates: 0" is checked only as "stage is not identity_hidden" (`:30`), not against `keep.ai_usage`.
8. Step 4 pass line (a) "a scan of everything sent to the AI finds 0 planted details": no backend test runs it (the report says it is the AI owner's scan, line 201). (b) "identity-hidden events equal CVs sent": `step04-identity.mjs:21` checks `>= 1` per CV, not exactly 1, and not against the CVs sent.
9. Step 5: (c) the long senior CV quotes page 3 or later: not tested (`step05-list.mjs` takes the first 5 files of one source). (d) usage events equal CVs scored: not compared; the test counts `cv.scored` events only.
10. Step 6: (b) the AI call refused at the budget limit and (d) the recruiter carries on by hand: no test (`step06-cost.mjs`; the report lists "the budget change" as untested). (a) "shown total minus the sum of stored usage events: 0 cents" compares the cost route with the run route, both read from the same table, not a sum of usage rows.
11. Step 9: (c) "rows changed by an edit to a stored decision: 0" is tested only as "PUT answers 405 or 404" (`step09-decisions.mjs:27`): an absent route is not an add-only row. (e) "reasons stored on add-only rows tied to the person: 2" is not read back.
12. Step 11: Carbon Bank is tested on a job found by title, not on a person or CV in the executive band (`step11-access.mjs:11` to `:19`); default 6 and decisions row "Security row 29" say the person filter is the point. The blocked-event check is `>= 1` (`:22`) where the pass line is 1 per search. Silico is tested on a US pod job, not on a person fenced to the US pod (report line 197; fence waits for slice B).
13. Report claim "Three database functions still refuse by role name" (`backend-report.md:247`) is not backed. `db/schema.sql` has seven: `link_make` (line 1423), `link_take_back` (1449), `link_confirm` (1462), `run_stop` (1666), `budget_set_limit` (1731), `erase_person` (1824, admin only, DONE step 17 and default 68 say any user), `split_person` (1906). Four are slice B and C. The core-pass agent has three on its list; it needs seven.
14. Agent-set limits and a window with no source and no decisions row (row "Slice A details" lists others): reason 2,000 characters (`ops/people.py:31`), note 4,000 (`:134`), tag name 60 (`:155`), typed name 2 to 120 (`:74`), job title 120 (`ops/jobs.py:92`, `:155`), place 120 (`:161`), level 40 (`:159`), criteria per job 40 (`:199`), `any_of` 5 (`:186`), tag 80 (`:185`), job text minimum 20 characters (`:78`, `ops/work.py:264`), home chart 14 days (`api/screening.py:537`). Fix: one decisions row.

## Notes (not counted)

A. Default sort. `criteria.md` step 5 and DONE step 5 say missing must-haves come first; the orchestrator row logs best fit first with `sort=missing_first` one click away. Logged, so it passes check 3. The owner may overrule.
B. Step 7: `run.repeated` stores `new_calls: 0` as a literal (`core/ops/jobs.py`, `rescreen`), not a count; `rescreen` makes no AI call by construction (`judged` is true), so the number is right, but it is not measured. The test reads `ai_calls` from the run, which is measured.
C. Step 8: `ai_check` returns `hidden_kept` and `hidden_total` (pass line (c)); the test does not assert them. The AI owner's numbers; no gap on the backend side.
D. `GET /api/tags` returns every tag with no `q` (default 72, owner feedback row 15, open, assigned).
E. `modules/carbon/__init__.py` docstring says the position must be "in a unit of the job"; the code checks only that it exists and is budgeted. No source asks for the unit match. Remove the words or add the check.
F. `scripts/seed-demo.mjs` turns drafted must-haves with a `new:` tag into nice-to-haves before confirming (logged, row "Slice A details"). It hides a defect of the AI mock from the story test; the report names it under "Needs from other roles".

## Known, assigned (not counted)

- The seed still has two "demo lead" users and the word "team" (`scripts/seed-demo.mjs:74`, `tests/api/signin-users.mjs:12`, `db/seed`); `api/session.py:133` reads `user_type == "demo_lead"`.
- Database functions refuse by role name: three named by the brief; see Fails 13 for the other four.
- The HR connector sits in core code: `core/modules.py:_hr_position`, `api/jobs.py:hr_positions`.
- Unit words are not sent by the API (the UI row 127 asks for `kind_label`).

GATE 1: FAIL (14 items)
