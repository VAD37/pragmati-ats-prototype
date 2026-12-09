Agent draft.

# Week 3 delivery ledger

Kept by the delivery owner from 5 Dec, 01:20, until the hand-in on Sun 6 Dec, 23:59. One row per thing the assignment asks for: where it sits, its state, its proof, and who closes the gap. Proof comes from gate 4 (the assignment check). Second run: `d995f05:.agents/runs/003-build-all/gate4-r2.md` (commit 76901b0), **on the live site at commit 6572cf6 from a clean reset**, 5 Dec 03:37 to 04:24. Rows it checked say "checked on live at 6572cf6". Two narrow reruns on live followed: third run `gate4-r3.md` at 891388e (checks 1, 8, 15, all three clients, 5 Dec 05:41 to 06:15) and fourth run `gate4-r4.md` at 60ba881 (Carbon Bank story and the scan, 06:37 to 06:46); rows they checked name that commit. Checks it did not rerun (3, 10, 18, the code share, the manifest count) keep the first run's verdict at efead90 (`gate4.md`), marked so.

States, used the same way in every row:

- **Proved**: gate 4 ran the check and it passed, with an example.
- **Proved, limited**: passed, with a part gate 4 says it did not run or that holds only in part.
- **Failing**: gate 4 shows it failing.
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
| Left out | The old system run live; Carbon Bank approval flow and its Excel tracker; bench roll-off, cross-pod search and pod locks; scheduling, offers, payroll and bench hand-off; the production controls of data room 5.4 no must step needs; adding Artifacts 10 to 12 to the course repo (owner's job). Source: `d995f05:.agents/DONE.md`, line 288 |

## Artifact 10: prototype (brief lines 80 to 84)

| # | Asked for | Where | State | Proof (gate 4 check; example) | Who closes the gap |
|---|---|---|---|---|---|
| 10.1 | A working, interactive prototype of the 3 flows, Carbon Bank and Silico | Live site; page tab 10 | Proved, limited (Carbon Bank checked on live at 60ba881, Silico at 891388e) | Check 1: must steps passing for both pilots 22 of 23; the 23rd (P4, the 1,000-CV volume run) is skipped on live by rule. Carbon Bank 22 PASS 1 SKIP at 60ba881 (gate4-r4); Silico 22 PASS 1 SKIP at 891388e (gate4-r3), not rerun at 60ba881. 6572cf6: 22 of 23 for both. Before the fixes (efead90): 14 of 23. Limit: 502s not seen again in 4 story runs (0, 0, 0 at 891388e; 0 at 60ba881) after the proxy retry and 12 threads; the cause on the node not reproduced, so not called fixed (issue 55) | Infra (issue 55, cause on the node) |
| 10.2a | Mock APIs, documented and running | `architecture/mocks.md`; page tab 10 | Proved, limited (checked on live at 6572cf6) | Check 4: HR positions answered 6 on Carbon Bank, the message box showed the link; fail switches are internal only and were not flipped on live (efead90: all four answered their switches) | None |
| 10.2b | Async HTTP 202 queues | Upload route; page tab 10 | Proved (checked on live at 6572cf6) | Check 4, example C: 202 in 10 ms, run done 4 s later | None |
| 10.2c | Row-level-security stub | Real row filters; page tab 10 | Proved (checked on live at 6572cf6) | Check 8, example E: the EU recruiter's search for a US-fenced person returns 0 rows, event 458 reason person_scope; Carbon Bank branch manager gets 0 rows for the executive-pay CV (story step 11) | None |
| 10.2d | Guest-JWT stub | Short link plus password (decision 005); page tab 10 | Proved (checked on live at 6572cf6) | Check 4, example D: guest open 204 at the anonymous level; the whole guest answer holds 0 planted employers, names, emails, phones, links of the 100 fixture CVs | None |
| 10.2e | Bench ERP simulator | None | Left out | Check 4 lists it left out; `DONE@d995f05` line 288 | Owner (accepts or reopens) |
| 10.2f | VN-PaySync simulator | None | Left out | Check 4; `DONE@d995f05` line 288 | Owner |
| 10.3a | Bilingual CVs of 4 to 9 pages | Fixture set; page tab 10 | Proved, limited (checked on live at 6572cf6) | Check 5: live database holds 20 CVs per client after the seed; the manifest (100 CVs, 23 bilingual, 21 of 4 to 9 pages) was not recounted (efead90 count) | Test data, if more long CVs are wanted |
| 10.3b | Duplicate job-board entries | Fixture set | Proved (checked on live at 6572cf6) | Check 3 and story step 3 pass on live for both pilots; example A shows a repeat skipped (efead90: 16 repeat-file skips) | None |
| 10.3c | Bench roll-offs | None | Left out | Check 4; `DONE@d995f05` line 288 | Owner |
| 10.3d | `exec_band_L9` executive-band records | Fixture set (named executive band, not L9) | Proved (checked on live at 6572cf6) | Check 5 and story step 11: the executive-pay probe passes | None |
| 10.3e | Multi-pod fixtures | Seed: 18 Silico pods | Proved (checked on live at 6572cf6) | Check 5: Silico 18 pods on live; the fenced person holds (10.2c) | None |

## Artifact 10: hard constraints (brief lines 23 to 26)

| # | Asked for | Where | State | Proof | Who closes the gap |
|---|---|---|---|---|---|
| H.1 | One shared core, 80% or more code reuse, client adapters, zero forks | Page tab 10 | Proved, limited (plain client checked on live at 891388e) | Check 6: the shared flow passes for both pilots; the plain third client 20 PASS, 1 FAIL (step 8), 2 SKIP (11, P4) at 891388e, with a golden set and round 1 from the seed (6572cf6: 14 pass, 7 fail). The one fail is the story's own text check "0 of 0" (issue 57), held until after the clinic. Share outside modules 95.9% (411 of 10,139 lines, health row 13 on today's tree, gate 1 r2); not rerun by gate 4 | Stories (issue 57, after the clinic) |
| H.2a | AI cost at or under $0.08 per evaluation | Page tab 12 | Proved (efead90) | Check 18, example Q: 10 real calls, $0.007875, $0.0007875 each, 101.6 times under | AI owner (larger run) |
| H.2b | Gross margin 65.0% or more | Page Overview | Left out | No statement claims it (`selection-sheet.md`, "What this set gives up") | Owner (accepts the gap in words) |
| H.3 | Each flow traces back to evidence and forward to an Impact Statement and an event | Page tabs 10 and 12 | Proved, limited (checked on live at 6572cf6) | Check 16: Carbon Bank recount matches the panel; Silico panel 0.0021 h against 0.0027 h from the stored seconds (the panel counts from the first file received; basis not stated on the page); story P3 passes for both | Telemetry (state the basis) |
| H.4 | Smallest end-to-end slice: removes a worst workaround, proves the shared core, earns endorsement | Page tab 10 | Written, not proved | No gate 4 check; endorsement needs the clinic | Owner (clinic) |

## Artifact 10: written parts per flow (brief Steps 1 to 3)

| # | Asked for | Where | State | Proof | Who closes the gap |
|---|---|---|---|---|---|
| W.1 | Pick 3 of 20 with a rubric, balanced | `selection-sheet.md`; page tab 10 | Written, not proved | No gate 4 check. Weights are an agent default on the owner's order | Owner (adopt weights) |
| W.2 | Flow 1: as-is, zero-switch path, mechanism, recovery path | `flow-1-screening.md`; page tab 10 | Proved, limited (checked on live at 6572cf6) | Check 9: empty file refused 422 with a plain line; a wrong-type file fails with a plain line and a "Save the name" control; a partly-image PDF reads; at a $0 AI limit: "The AI budget is used up. Screen this CV by hand." AI really down: not run on live (no switch reachable); at efead90 the screen showed only "Running" | Test (AI-down screen, issue 42) |
| W.3 | Flow 2 (Carbon Bank): same four parts | `flow-2-...md`; page tab 10 | Proved (checked on live at 60ba881) | Check 1: Carbon Bank passes steps 1 to 18 on live, note and tags on a job included; step 4 224 CVs read, 224 identity-hidden events | None |
| W.4 | Flow 3 (Silico): same four parts | `flow-3-...md`; page tab 10 | Proved (checked on live at 891388e) | Check 1: Silico passes steps 1 to 18 on live (also at 6572cf6); step 12 (no planted detail at the anonymous level) passes; guest answer 0 hits (example D, 6572cf6) | None |
| W.5 | Leading indicator named per flow | Page tab 10 | Written, not proved | Taken from each statement's "improving" clause; the flow sheets do not label it | Product (label it) |
| W.6 | One Impact Statement per flow and per client, course wording, step maths | Flow sheets; page tab 10 | Proved, limited (checked on live at 6572cf6) | Check 16: 4 statements, 14 numbers; no statement joins two clients | None |
| W.7 | No invented percentages; live audit test | Page tabs 10 and 12; Source | Proved, limited (checked on live at 6572cf6) | Check 16; each page number has a Source row | None |
| W.8 | Assumptions listed; each technology difference has a decision note | `d995f05:.agents/DONE.md`; `decisions/`; page tab 10 | Proved, limited (efead90) | Check 10: 118 defaults, 9 decision notes; difference-by-difference check not run | Test (optional) |

## Artifact 11: validation (brief lines 86 to 91)

| # | Asked for | Where | State | Proof | Who closes the gap |
|---|---|---|---|---|---|
| 11.1 | Dual-audience plan | `validation/plan.md`; page tab 11 | Proved (checked on live at 6572cf6) | Check 11 | None |
| 11.2 | Hypotheses with pass or fail thresholds and what changes next | Same; page tab 11 | Proved, limited (checked on live at 6572cf6) | Check 12: R1 to R9, D1 to D6; R9 has no number (left out) | Owner (move any guess) |
| 11.3 | Validation script: 3 tasks and Mom Test questions per client | Clinic sheets; page tab 11 | Proved, limited (checked on live at 6572cf6) | Check 13, recruiter halves on live: Carbon Bank task 1 5 clicks 2.8 s, task 2 6 clicks 17.3 s, task 3 7 clicks 6.2 s; Silico task 1 5 clicks 3.1 s, task 2 7 clicks 5.8 s. Not timed: the reviewer's answers and the recruiter's confirm (walker selector), Silico task 3. 0 tasks stopped by the product | Demo and validation (time the reviewer half) |
| 11.4 | Clinic Change Log: real recruiter feedback and revisions by Sunday | `validation/change-log.md`; page tab 11 | Missing (clinic part) | Check 14 passes the pre-clinic form (checked on live at 6572cf6): clinic section empty, owner rows real, no simulated row | Owner (clinic notes); demo and validation (rows, commits) |

## Artifact 12: telemetry (brief lines 93 to 98)

| # | Asked for | Where | State | Proof | Who closes the gap |
|---|---|---|---|---|---|
| 12.1 | PII-free event schema with `event_name`, `ui_trigger`, `tenant_context`, `properties` | Page tab 12 | Proved, limited (checked on live at 60ba881) | Check 15: events 451, AI usage 7,192, AI calls 2,545 (request and reply text), 10,188 rows, referee names included: 0 hits (891388e: 9,364 rows, 0 hits; 6572cf6: 1 hit, issue 53, closed). Limited on `ui_trigger` alone: not stored, and the page marks it Missing; three of the four named fields are there. The scan finds only the values planted in the manifest | Server or owner (`ui_trigger`) |
| 12.2 | Each Impact Statement mapped to events and formulas | Page tab 12 | Proved, limited (checked on live at 6572cf6) | Check 16 (see H.3) | Telemetry |
| 12.3 | Live event console | Activity log page; page tab 12 | Proved (checked on live at 6572cf6) | Check 17: Carbon Bank event 0.8 s after the click, log line 0.88 s; Silico event 4.1 s, line 8.7 s (the save took 6 s) | None |
| 12.4a | `latency_ms`, `cache_hit`, `token_cost_usd` per AI call | AI calls page; page tab 12 | Proved (efead90) | Check 18: `ms`, `cache_read_tokens` and outcome `reused`, `cost_usd` present | None |
| 12.4b | `duration_sec` | Run-finished event | Proved (efead90) | Check 18: `seconds` per run, not per call | None |
| 12.4c | Collision blocks | None | Missing | Check 18 and Part 4: no field; pod locks left out | Owner (accepts) |

## Problem, traps and the owner's Focus

| # | Asked for | Where | State | Proof | Who closes the gap |
|---|---|---|---|---|---|
| P.1 | At least one flow shared by both clients | Flow 1; page tab 10 | Proved (checked on live at 891388e and 60ba881) | Check 1: steps 1 to 9 pass for both pilots | None |
| P.2 | Real front end, back end, database; only outside systems mocked | Page tab 10 | Proved, limited (efead90) | Check 3: a tag set on screen read back after an api restart; the bundle search for fake data not run (no tool) | None |
| P.3 | Success: each flow passes its criteria live, for both clients | Page Overview, tab 10 | Proved, limited (Carbon Bank at 60ba881, Silico at 891388e) | Check 1: 22 of 23 for both pilots, P4 skipped on live by rule; Silico not rerun at 60ba881; the plain client fails 1 (step 8, the story's text check, issue 57); 502s not seen again in 4 runs, cause not found (issue 55) | Infra; stories |
| P.4 | The AI never auto-rejects; override logged with who | Page tab 10 | Proved (checked on live at 6572cf6) | Check 7, example F: event 496 (Khanh Bui) and 457 (Huy Tran) carry the user; reason length 77; AI rejects 0 | None |
| P.5 | No real personal data in fixtures, logs or events | Page tabs 10 and 12 | Proved, limited (checked on live at 60ba881) | Check 15: 10,188 rows, 0 hits, referees included; fixtures synthetic. Limit: a third person's name outside the manifest would not be found (gate4-r3, Left) | None |
| P.6 | Events stored, and they compute the numbers | Page tab 12 | Proved, limited (checked on live at 6572cf6) | Check 16: story P3 passes both pilots; Silico panel basis differs from the stored seconds | Telemetry |
| P.7 | Focus: per client, a CV uploaded, scored by AI, in the log, its AI run checkable | Page tab 10 | Proved (checked on live at 6572cf6) | Check 2, examples A and B: a Carbon Bank and a Silico CV followed by id on live: 202 in 10 ms, run done, band with cited lines, 12 log events, AI rows with model, mode, tokens, cost, ms | None |
| P.8 | AI checked against a golden set | AI check page | Proved, limited (checked on live at 891388e) | Story step 8 passes on live for both pilots: 2 rounds stored, hidden-instruction CVs kept 1 of 1; Silico golden set 4 pairs (6572cf6). The plain client now has a golden set and round 1: same fit 66.7%, within one fit 100%, mock AI (gate4-r3). The 60-pair golden run is not made | AI owner (60 pairs) |
| P.9 | Identity and the executive pay band never reach the AI (Carbon Bank CISO veto) | Page tab 10 | Proved (checked on live at 891388e; scan at 60ba881) | Check 8: names, emails, phones, ID numbers masked (example G, 6572cf6); a referee line as sent to the AI reads "Referee: [NAME], [PHONE]", employers and skills kept (gate4-r3 example, mask.v5, 22dda51); scan 0 hits. Employer names stay in the AI text by a logged decision (48 AI call rows); the anonymous shared view hides them | None (owner judges the employer decision) |

## Found and fixed tonight (gate 3 second run; gate 4 second and third runs)

| # | Found | Where | State | Proof | Who closes the gap |
|---|---|---|---|---|---|
| G3.1 | The mask hid a candidate's skills and languages from the AI as "employer" ("Good at English" lost "English"), so fits were scored without them | `gate3-r2.md` N1; page Overview | Proved fixed (checked on live at 6572cf6) | server-fix-6 (11aded2, unit tests that fail on the old code); gate 4 r2 spot check, example G: "English" and "Python" stay in the AI text and the criterion is met with the quoted line | None |
| G3.2 | Erasing one person rewrote other people's names in notes, decisions and answers (shared family and middle names) | `gate3-r2.md` N2; page Overview | Proved, limited (database test, not checked on live) | server-fix-6 (1d64160, 58015d2): a database test with two people sharing family and middle names fails on the old schema and passes now; story step 17 passes on live, but it does not test shared names | Test (a live check with shared names) |
| G4.1 | A referee's name (synthetic) unmasked in one stored AI request | `gate4-r2.md` check 15, issue 53; page Overview, tabs 10 and 12 | Proved fixed (checked on live at 891388e and 60ba881) | server-fix-7 (22dda51, mask.v5, unit tests); gate4-r3: referee masked in the AI text, scan 9,364 rows 0 hits; gate4-r4: 10,188 rows 0 hits | None |
| G4.2 | The referee fix stopped one Carbon Bank CV: a references heading at a page foot made the last scan take the next page's title for a referee (`cb-012`, 28 of 29 events) | `gate4-r3.md` check 1 step 4, issues 56 and 58; page Overview, tab 10 | Proved fixed (checked on live at 60ba881) | server-fix-8 (60ba881: referee rules run page by page, a test of that CV's lines); gate4-r4: step 4 224 of 224, `cb-012` read and scored. The CV was stopped, not sent: the scan fails closed | None |

## The hidden assignment (outcome.md)

| # | Asked for | Where | State | Proof | Who closes the gap |
|---|---|---|---|---|---|
| O.1 | One self-contained site with tabs; Source tab; numbers open their Source row | `site/index.html` | Written, not proved | Built by `site/build.py`; counts in `delivery-report.md` | Delivery |
| O.2 | Check 2 run line by line | `delivery-report.md` | Written | See the report | Delivery |
| O.3 | Recommendation, cost, biggest risk in 30 seconds; strongest case against | Page Overview | Written, not proved | Recommendation line marked draft: the wording is the owner's | Owner |
| O.4 | Opens from the public link on a phone; nothing private | Page | Missing (not published) | Not published by rule; the orchestrator publishes after the owner's review | Owner, then orchestrator |
| O.5 | The owner can explain every number aloud | Demo sheet; Source tab | Owner only | Not an agent's check | Owner |
| O.6 | Artifacts 10 to 12 joined to the course site | Course repo (read-only here) | Left out | `DONE@d995f05` line 288. The page sources are in v2's shape so the owner can add them unchanged | Owner |

## Counts

Rows: 54. Proved: 20 (17 checked on live: 11 at 6572cf6, W.4 at 891388e, W.3, P.1, P.9, G4.1, G4.2 at 891388e or 60ba881; 3 kept from efead90: H.2a, 12.4a, 12.4b). Proved, limited: 19 (W.8 and P.2 kept from efead90; G3.2 by a database test; 12.1 on `ui_trigger` alone; P.5 on the scan's planted list). Failing: 0. Written, not proved: 5 (H.4, W.1, W.5, O.1, O.3). Missing: 3 (11.4 clinic rows, 12.4c collision blocks, O.4 not published). Left out: 5 (10.2e, 10.2f, 10.3c, H.2b, O.6). Delivery's own: 1 (O.2). Owner only: 1 (O.5).

Before the fixes (efead90) 9 rows were failing; at 6572cf6, 3 (12.1, P.5, P.9, on one referee name). The third and fourth runs closed the referee leak: P.9 proved; 12.1 and P.5 proved with a limit (12.1 still lacks `ui_trigger`, so it is limited, not failing: the PII-free part the check tests passes, one named field is absent). Two rows added for what the gates found and the builders fixed (G4.1, G4.2).
