Agent draft.

# Week 3 delivery ledger

Kept by the delivery owner from 5 Dec, 01:20, until the hand-in on Sun 6 Dec, 23:59. One row per thing the assignment asks for: where it sits, its state, its proof, and who closes the gap. Proof comes from gate 4 (the assignment check, `.agents/runs/003-build-all/gate4.md`, commit 5d743f1). **Every gate 4 verdict is pinned at commit efead90**, older than the server fixes of 00:33 to 01:17 (employer mask, erase seed, plain client job, numbers, api memory). A fix made after efead90 is written "fixed by its builder, not yet re-proved" and never counted as a pass. A rerun on the live site from a clean reset comes before the clinic.

States, used the same way in every row:

- **Proved (efead90)**: gate 4 ran the check and it passed, with an example.
- **Proved, limited (efead90)**: passed, with a part gate 4 says it did not run or that holds only in part.
- **Failing (efead90)**: gate 4 or a story run shows it failing. If a builder reports a fix since, the row says so.
- **Not run**: gate 4 did not run it.
- **Written, not proved**: the part exists, and gate 4 has no check for it.
- **Missing**: nothing exists for it.
- **Left out**: left out by choice; the decision is named.

## Plan line (outcome.md, Check 1)

| Check 1 line | Answer |
|---|---|
| One reader | The course reviewer (teacher and the Monday 7 Dec review panel) acting for the two pilots' decision makers. They know the case and the Week 2 design. They must decide whether the three picks, as built, answer the Week 3 brief and deserve a "go" from the buyers and the two vetoes (Carbon Bank CISO, Silico CTO) |
| The question, one sentence | Which 3 of the 20 hiring flows, rebuilt as a working prototype, get the decision makers to "go", and do recruiters use it? (`sources/workspace/00-problem.md`, line 8) |
| Every part and where it sits | Rows below, column "Where". Page tabs: Overview, 10 Prototype, 11 Validation, 12 Telemetry, Source |
| Numbers needed, found or not | Every number on the page has a row in the Source tab (`site/90-source.md`) with its source line, or the record and time it was read. Not found: the recruiters' own clinic numbers (clinic not run), every "after" figure of days or hours as a measurement (only projected), the cost per evaluation on more than 10 pairs, the 60-pair golden-set agreement |
| Layout and why | The course site's v2 layout (left contents, one page per artifact, internal tabs, Source tab with row anchors), already used for artifacts 01 to 09. It fits because Week 3 joins that same site, and its tables carry the flow steps, trace rows and hypotheses, which are tables in their sources |
| Left out | The old system run live; Carbon Bank approval flow and its Excel tracker; bench roll-off, cross-pod search and pod locks; scheduling, offers, payroll and bench hand-off; the production controls of data room 5.4 no must step needs; adding Artifacts 10 to 12 to the course repo (owner's job). Source: `.agents/DONE.md`, line 288 |

## Artifact 10: prototype (brief lines 80 to 84)

| # | Asked for | Where | State | Proof (gate 4 check; example) | Who closes the gap |
|---|---|---|---|---|---|
| 10.1 | A working, interactive prototype of the 3 flows, Carbon Bank and Silico | Live site; page tab 10 | Failing (efead90) | Check 1: 14 of 23 must steps pass for both clients on the gate 4 stack (Carbon Bank 18, Silico 15). Failing: 8, 9, 10, 11, 12, 17, P1, P2, P3. Live half not run. Fixes since (mask, seed fence, erase seed, numbers): fixed by their builders, not yet re-proved | Test (gate 4 rerun on live); server and screens (issues 28 to 42) |
| 10.2a | Mock APIs, documented and running | `architecture/mocks.md`; page tab 10 | Proved (efead90) | Check 4: sign-in, HR positions, message box, AI each answered through the fail-switch probe; nothing unlisted answered | None |
| 10.2b | Async HTTP 202 queues | Upload route; page tab 10 | Proved (efead90) | Check 4, example G: 202 in 13 ms, run done 9 s later; live 202 in 11 ms and 5 ms | None |
| 10.2c | Row-level-security stub | Real row filters; page tab 10 | Failing (efead90) | Check 8: pay-band wall holds (branch manager 0 rows, events 474 and 475, reason pay_band). Silico pod wall does not hold as seeded: the EU recruiter read a US-fenced person's full CV, 200, no event; holds once the fence is set (event 515). Seed fix aaf77c4 and d51864f: fixed by its builder, not yet re-proved | Test (rerun); settings/ops/imports (seed) |
| 10.2d | Guest-JWT stub | Short link plus password (decision 005); page tab 10 | Proved (efead90) | Check 4, example H: wrong password 403, right password 204 (event 486, level masked), original refused 403, taken back 403 | None |
| 10.2e | Bench ERP simulator | None | Left out | Check 4 lists it left out; `DONE.md` line 288 | Owner (accepts or reopens) |
| 10.2f | VN-PaySync simulator | None | Left out | Check 4; `DONE.md` line 288 | Owner |
| 10.3a | Bilingual CVs of 4 to 9 pages | Fixture set; page tab 10 | Proved, limited (efead90) | Check 5: 23 bilingual of 100; 21 of 4 to 9 pages, the minority of the set; seeded database holds 4 (Carbon Bank) and 2 (Silico) of 4 to 9 pages; example cb-011, 5 pages, bilingual | Test data, if more long CVs are wanted |
| 10.3b | Duplicate job-board entries | Fixture set | Proved (efead90) | Check 5: 1 byte copy in the manifest; 16 repeat-file skips stored; 1 person with 2 sources | None |
| 10.3c | Bench roll-offs | None | Left out | Check 4; `DONE.md` line 288 | Owner |
| 10.3d | `exec_band_L9` executive-band records | Fixture set (named executive band, not L9) | Proved (efead90) | Check 5: 6 executive-band CVs; example cb-036, blocked for a branch manager (check 8) | None |
| 10.3e | Multi-pod fixtures | Seed: 18 Silico pods | Proved (efead90) | Check 5: 18 pods, 4 persons fenced to a pod; but the seeded fence fails (10.2c) | See 10.2c |

## Artifact 10: hard constraints (brief lines 23 to 26)

| # | Asked for | Where | State | Proof | Who closes the gap |
|---|---|---|---|---|---|
| H.1 | One shared core, 80% or more code reuse, client adapters, zero forks | Page tab 10 | Failing (efead90) | Check 6: 95.8% of `app/` outside modules (411 of 9,844 lines in modules), client names in the core 0. Fails because the plain third client cannot make a job (form needs a pay band): 20 of 23 steps fail. Server fix 5621b4a (lowest band by default): fixed by its builder, not yet re-proved; the form still has no band field | Screens (job form); test (rerun) |
| H.2a | AI cost at or under $0.08 per evaluation | Page tab 12 | Proved (efead90) | Check 18, example Q: 10 real calls, $0.007875, $0.0007875 each, 101.6 times under | AI owner (larger run) |
| H.2b | Gross margin 65.0% or more | Page Overview | Left out | No statement claims it (`selection-sheet.md`, "What this set gives up") | Owner (accepts the gap in words) |
| H.3 | Each flow traces back to evidence and forward to an Impact Statement and an event | Page tabs 10 and 12 | Proved, limited (efead90) | Check 16: 14 numbers mapped; 3 formulas re-run on stored events; 12 projected, 2 measured with a limit; Carbon Bank numbers panel failed story step P3 | Test (rerun P3) |
| H.4 | Smallest end-to-end slice: removes a worst workaround, proves the shared core, earns endorsement | Page tab 10 | Written, not proved | No gate 4 check; endorsement needs the clinic | Owner (clinic) |

## Artifact 10: written parts per flow (brief Steps 1 to 3)

| # | Asked for | Where | State | Proof | Who closes the gap |
|---|---|---|---|---|---|
| W.1 | Pick 3 of 20 with a rubric, balanced | `selection-sheet.md`; page tab 10 | Written, not proved | No gate 4 check. Weights are an agent default on the owner's order | Owner (adopt weights) |
| W.2 | Flow 1: as-is, zero-switch path, mechanism, recovery path | `flow-1-screening.md`; page tab 10 | Failing in part (efead90) | Check 9: with the AI down, the run page says only "Running" for 25 s; nothing says the AI is down; the run finishes by itself when it returns. Empty file refused 422 with a plain line; wrong-type file fails with a plain line; image-only page not proven | Screens and server (an "AI is down" line); test (image-only case) |
| W.3 | Flow 2 (Carbon Bank): same four parts | `flow-2-...md`; page tab 10 | Proved, limited (efead90) | Checks 1 and 4: Carbon Bank steps 12 to 16 pass; link refusals proved (example H). Step 10 (note and tags on a job) fails both clients | Screens (step 10, issue 39) |
| W.4 | Flow 3 (Silico): same four parts | `flow-3-...md`; page tab 10 | Failing (efead90) | Check 1: Silico step 12 fails (employer left for 5 people at the anonymous level). Mask v3 (93f34fb, 7c87750, d57fc5f): fixed by its builder, not yet re-proved | Test (rerun) |
| W.5 | Leading indicator named per flow | Page tab 10 | Written, not proved | Taken from each statement's "improving" clause; the flow sheets do not label it | Product (label it) |
| W.6 | One Impact Statement per flow and per client, course wording, step maths | Flow sheets; page tab 10 | Proved, limited (efead90) | Check 16: 4 statements; no statement joins two clients | None |
| W.7 | No invented percentages; live audit test | Page tabs 10 and 12; Source | Proved, limited (efead90) | Check 16; each page number has a Source row | None |
| W.8 | Assumptions listed; each technology difference has a decision note | `.agents/DONE.md`; `decisions/`; page tab 10 | Proved, limited (efead90) | Check 10: 118 defaults, 9 decision notes; difference-by-difference check not run | Test (optional) |

## Artifact 11: validation (brief lines 86 to 91)

| # | Asked for | Where | State | Proof | Who closes the gap |
|---|---|---|---|---|---|
| 11.1 | Dual-audience plan | `validation/plan.md`; page tab 11 | Proved (efead90) | Check 11 | None |
| 11.2 | Hypotheses with pass or fail thresholds and what changes next | Same; page tab 11 | Proved, limited (efead90) | Check 12: R1 to R9, D1 to D6; R9 has no number (left out) | Owner (move any guess) |
| 11.3 | Validation script: 3 tasks and Mom Test questions per client | Clinic sheets; page tab 11 | Not run (partly) | Check 13: scripts exist for both clients. Gate 4 walk, Carbon Bank: task 1 finished in 5 clicks, task 2 in 6 clicks; task 3 not finished by the walker (story step for it passes). Silico walk and every live walk not run by the gate. Silico AI limit read $10 on live at 19:00 UTC | Demo and validation (walk Silico and live before the clinic) |
| 11.4 | Clinic Change Log: real recruiter feedback and revisions by Sunday | `validation/change-log.md`; page tab 11 | Missing (clinic part) | Check 14 passes the pre-clinic form: clinic section empty and says so; owner rows real; no simulated row | Owner (clinic notes); demo and validation (rows, commits) |

## Artifact 12: telemetry (brief lines 93 to 98)

| # | Asked for | Where | State | Proof | Who closes the gap |
|---|---|---|---|---|---|
| 12.1 | PII-free event schema with `event_name`, `ui_trigger`, `tenant_context`, `properties` | Page tab 12 | Failing in part (efead90) | Check 15 passes: 0 hits in 515 events, 3,302 usage rows and 2,313 AI call rows. `ui_trigger` not stored (Part 4) | Server (add a screen-action field), or owner accepts |
| 12.2 | Each Impact Statement mapped to events and formulas | Page tab 12 | Proved, limited (efead90) | Check 16 | None |
| 12.3 | Live event console | Activity log page; page tab 12 | Proved (efead90) | Check 17, example P: live Carbon Bank 1.4 s and Silico 1.1 s from click to the log line | None |
| 12.4a | `latency_ms`, `cache_hit`, `token_cost_usd` per AI call | AI calls page; page tab 12 | Proved (efead90) | Check 18: `ms`, `cache_read_tokens` and outcome `reused`, `cost_usd` present | None |
| 12.4b | `duration_sec` | Run-finished event | Proved (efead90) | Check 18: `seconds` per run, not per call | None |
| 12.4c | Collision blocks | None | Missing | Check 18 and Part 4: no field; pod locks left out | Owner (accepts) |

## Problem, traps and the owner's Focus

| # | Asked for | Where | State | Proof | Who closes the gap |
|---|---|---|---|---|---|
| P.1 | At least one flow shared by both clients | Flow 1; page tab 10 | Proved, limited (efead90) | Check 1: steps 1 to 7 pass both clients; step 9 fails Silico (a list wait) | Test (rerun) |
| P.2 | Real front end, back end, database; only outside systems mocked | Page tab 10 | Proved, limited (efead90) | Check 3: a tag set on screen read back after an api restart; the bundle search for fake data not run (no tool) | None |
| P.3 | Success: each flow passes its criteria live, for both clients | Page Overview, tab 10 | Failing (efead90) | Check 1: 14 of 23 on the gate 4 stack; live half not run | Server, screens; test (live rerun) |
| P.4 | The AI never auto-rejects; override logged with who | Page tab 10 | Proved (efead90) | Check 7, example E: event 452 names the user, old good, new strong, reason 72 characters (length only); AI rejects 0 | None |
| P.5 | No real personal data in fixtures, logs or events | Page tabs 10 and 12 | Proved (efead90) | Check 15, example N: 0 hits of 155 seeded names, 95 emails, 163 phones, 27 ids, 77 links | None |
| P.6 | Events stored, and they compute the numbers | Page tab 12 | Failing in part (efead90) | Check 16: three formulas re-run match; Carbon Bank numbers panel 0 rows (story P3). Numbers fix 8526acb: fixed by its builder, not yet re-proved | Test (rerun) |
| P.7 | Focus: per client, a CV uploaded, scored by AI, in the log, its AI run checkable | Page tab 10 | Proved, limited (efead90) | Check 2, examples A and B: cb-011 and si-040 followed by id on the gate 4 stack. On live every CV was already held, so no fresh chain there | Test (live chain with a new CV) |
| P.8 | AI checked against a golden set | AI check page | Failing (efead90) | Story step 8 fails both clients: "No check has run yet" (issue 28; server-fix-3: left, not built) | Server; AI owner |
| P.9 | Identity and the executive pay band never reach the AI (Carbon Bank CISO veto) | Page tab 10 | Proved, limited (efead90) | Check 8, example F: masked text holds `[NAME] [PHONE] [EMAIL] [ADDRESS]`; Carbon Bank employer masked. Silico: **employer names reach the AI; names, contacts and ids do not** (144 stored request texts hold a seeded employer). Gate 4 counted the employer as a leak; owner judges | Owner (is an employer in the AI text a leak?) |

## The hidden assignment (outcome.md)

| # | Asked for | Where | State | Proof | Who closes the gap |
|---|---|---|---|---|---|
| O.1 | One self-contained site with tabs; Source tab; numbers open their Source row | `site/index.html` | Written, not proved | Built by `site/build.py`; counts in `delivery-report.md` | Delivery |
| O.2 | Check 2 run line by line | `delivery-report.md` | Written | See the report | Delivery |
| O.3 | Recommendation, cost, biggest risk in 30 seconds; strongest case against | Page Overview | Written, not proved | Recommendation line marked draft: the wording is the owner's | Owner |
| O.4 | Opens from the public link on a phone; nothing private | Page | Missing (not published) | Not published by rule; the orchestrator publishes after the owner's review | Owner, then orchestrator |
| O.5 | The owner can explain every number aloud | Demo sheet; Source tab | Owner only | Not an agent's check | Owner |
| O.6 | Artifacts 10 to 12 joined to the course site | Course repo (read-only here) | Left out | `DONE.md` line 288. The page sources are in v2's shape so the owner can add them unchanged | Owner |

## Counts

Rows: 50. Proved (efead90): 13. Proved, limited (efead90): 12. Failing or failing in part (efead90): 9 (10.1, 10.2c, H.1, W.2, W.4, 12.1, P.3, P.6, P.8). Not run: 1 (11.3). Written, not proved: 5 (H.4, W.1, W.5, O.1, O.3). Missing: 3 (11.4 clinic part, 12.4c, O.4). Left out: 5 (10.2e, 10.2f, 10.3c, H.2b, O.6). Delivery's own: 1 (O.2). Owner only: 1 (O.5). Fixed by a builder after efead90 and not yet re-proved: 6 rows (10.1, 10.2c, H.1, W.4, P.6, and the employer mask under P.9).
