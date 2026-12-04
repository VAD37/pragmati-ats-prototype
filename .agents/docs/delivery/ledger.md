Agent draft.

# Week 3 delivery ledger

Kept by the delivery owner from 5 Dec, 01:20, until the hand-in on Sun 6 Dec, 23:59. One row per thing the assignment asks for: where it sits, its state, its proof, and who closes the gap. Gate 4 (the assignment check, `.agents/runs/003-build-all/gate4.md`) had not reported when this was written, so no row is "proved by gate 4" yet. Each row names the gate 4 check that will prove or fail it.

States, used the same way in every row:

- **Proved**: gate 4 ran the check and it passed, with an example.
- **Written, not proved**: the part exists as a file or a screen, and no gate 4 run has checked it.
- **Failing**: a run shows it failing today (story run, `issues.md`, or a walk on live).
- **Missing**: nothing exists for it.
- **Left out**: left out by choice; the decision is named.

## Plan line (outcome.md, Check 1)

| Check 1 line | Answer |
|---|---|
| One reader | The course reviewer (teacher and the Monday 7 Dec review panel) acting for the two pilots' decision makers. They know the case and the Week 2 design. They must decide whether the three picks, as built, answer the Week 3 brief and deserve a "go" from the buyers and the two vetoes (Carbon Bank CISO, Silico CTO) |
| The question, one sentence | Which 3 of the 20 hiring flows, rebuilt as a working prototype, get the decision makers to "go", and do recruiters use it? (`sources/workspace/00-problem.md`, line 8) |
| Every part and where it sits | Rows below, column "Where". Page tabs: Overview, 10 Prototype, 11 Validation, 12 Telemetry, Source |
| Numbers needed, found or not | Every number on the page has a row in the Source tab (`site/90-source.md`) with its source line or the route and time it was read. Not found: the recruiters' own clinic numbers (clinic not run), every "after" figure of days or hours as a measurement (only projected), the cost per evaluation on more than 10 pairs, the 60-pair golden-set agreement |
| Layout and why | The course site's v2 layout (left contents, one page per artifact, internal tabs, Source tab with row anchors), already used for artifacts 01 to 09. It fits because Week 3 joins that same site, and its tables carry the flow steps, trace rows and hypotheses, which are tables in their sources |
| Left out | The old system run live; Carbon Bank approval flow and its Excel tracker; bench roll-off, cross-pod search and pod locks; scheduling, offers, payroll and bench hand-off; the production controls of data room 5.4 no must step needs; adding Artifacts 10 to 12 to the course repo (owner's job). Source: `.agents/DONE.md`, line 288 |

## Artifact 10: prototype (brief lines 80 to 84)

| # | Asked for | Where | State | Proof (gate 4 check; example) | Who closes the gap |
|---|---|---|---|---|---|
| 10.1 | A working, interactive prototype of the 3 flows, Carbon Bank and Silico | Live site; page tab 10, "What is built" | Failing in part | Gate 4 check 1, not yet reported. Story run: 15 of 23 must steps pass for both clients locally (a9cad9f), 12 of 23 on live (a34d92e) (`stories-report.md`) | Test (gate 4 rerun); server and screens for rows 28 to 39 of `issues.md` |
| 10.2a | Mock APIs, documented and running | `.agents/docs/architecture/mocks.md`; page tab 10 | Written, not proved | Gate 4 check 4, not yet reported. Four mocks: sign-in, HR positions, message box, AI | Test (gate 4) |
| 10.2b | Async HTTP 202 queues | Upload route answers 202 (`api.md` line 53); page tab 10 | Written, not proved | Gate 4 check 4. Clinic walk: upload accepted in 13 ms | Test (gate 4) |
| 10.2c | Row-level-security stub | Real row filters in the database, not a stub; page tab 10 | Failing in part | Gate 4 checks 4 and 8. Story step 11 fails for Silico (issue 30: seed put the fenced person on an EU job; server-fix-3 reports it closed locally, test bound still fails) | Test (bound in `s11.ts`); gate 4 |
| 10.2d | Guest-JWT stub | Replaced by a short link plus password (decision 005); page tab 10 | Written, not proved | Gate 4 check 4: one guest open. Story steps 13 to 15 pass both clients, live | Test (gate 4) |
| 10.2e | Bench ERP simulator | None | Left out | `DONE.md` line 288: bench roll-off and bench hand-off left out | Owner (accepts or reopens) |
| 10.2f | VN-PaySync simulator | None | Left out | `DONE.md` line 288: payroll hand-off left out | Owner |
| 10.3a | Bilingual CVs of 4 to 9 pages | `fixtures/cvs/manifest.json`; page tab 10 | Written, not proved | Gate 4 check 5. Manifest: 23 bilingual of 100; 21 CVs of 4 to 9 pages, 15 of them bilingual | Test (gate 4: seeded database count) |
| 10.3b | Duplicate job-board entries | Manifest: 1 byte copy, 2 same-person pairs across files | Written, not proved | Gate 4 check 5; story step 3 passes both clients on live | Test (gate 4) |
| 10.3c | Bench roll-offs | None | Left out | `DONE.md` line 288 | Owner |
| 10.3d | `exec_band_L9` executive-band records | Manifest: 6 CVs in the executive band (named `cb_band_executive`, not L9) | Written, not proved | Gate 4 checks 5 and 8 | Test (gate 4) |
| 10.3e | Multi-pod fixtures | Seed: Silico 18 client pods; 1 CV fenced to one pod | Written, not proved | Gate 4 check 5; story step 11 Silico failing (issue 30) | Test |

## Artifact 10: hard constraints (brief lines 23 to 26)

| # | Asked for | Where | State | Proof | Who closes the gap |
|---|---|---|---|---|---|
| H.1 | One shared core, 80% or more code reuse, client adapters, zero forks | Page tab 10, "Shared core" | Written, not proved | Gate 1: Python 10,933 lines, modules 403 (3.7%), core 96.3%; no client name in the core. Gate 4 check 6 not yet reported. Third client (Northwind) cannot make a job on screen (issue 35, form has no pay band field) | Screens (job form); test (gate 4 check 6) |
| H.2a | AI cost at or under $0.08 per evaluation | Page tab 12, "Cost per evaluation" | Written, not proved | Real run of 10 pairs: $0.000788 per evaluation (ledger, run `pilot-003`). Gate 4 check 18 not yet reported | Test (gate 4); AI owner (golden 60-pair run) |
| H.2b | Gross margin 65.0% or more | Page Overview, "What it gives up" | Left out | No statement claims it: the approval stage stays (`selection-sheet.md`, "What this set gives up") | Owner (accepts the gap in words) |
| H.3 | Each flow traces back to evidence and forward to an Impact Statement and an event | Page tabs 10 and 12 | Written, not proved | Trace table: 14 statement numbers, each with a step; 12 projected, 2 measured with a limit. Gate 4 check 16 not yet reported | Test (gate 4) |
| H.4 | Smallest end-to-end slice: removes a worst workaround, proves the shared core, earns endorsement | Page tab 10, "The three picks" | Written, not proved | Endorsement needs the clinic (not run) | Owner (clinic) |

## Artifact 10: written parts per flow (brief Steps 1 to 3)

| # | Asked for | Where | State | Proof | Who closes the gap |
|---|---|---|---|---|---|
| W.1 | Pick 3 of 20 with a rubric, balanced: shared, Carbon Bank, Silico | `selection-sheet.md`; page tab 10 | Written, not proved | All 20 scored; weights are an agent default on the owner's order | Owner (adopt weights) |
| W.2 | Flow 1: as-is friction, zero-switch path, mechanism, recovery path | `flow-1-screening.md`; page tab 10 | Written, not proved | Gate 4 check 9 (recovery forced on stack) not yet reported | Test (gate 4) |
| W.3 | Flow 2 (Carbon Bank): same four parts | `flow-2-bank-intake-and-review.md`; page tab 10 | Written, not proved | As W.2 | Test |
| W.4 | Flow 3 (Silico): same four parts | `flow-3-silico-anonymous-shortlist.md`; page tab 10 | Written, not proved | As W.2. Story step 12 Silico failing on live: employer name left in the anonymous view (issue 31; server-fix-3 reports fixed in mask v3, not rerun on live) | Test (rerun on live) |
| W.5 | Leading indicator named per flow | Page tab 10, one line per flow | Written, not proved | Taken from each statement's "improving" clause; the flow sheets do not label it "leading indicator" | Product (label it in the sheets) |
| W.6 | One Impact Statement per flow and per client, course wording, step maths | Flow sheets; page tab 10 | Written, not proved | 4 statements (flow 1 has one per client). Gate 4 check 16 | Test (gate 4) |
| W.7 | No invented percentages; live audit test (point at the to-be node) | Page tabs 10 and 12; Source tab | Written, not proved | Each number has a Source row; no statement claims the 65% floor or the under-4-hours target | Test (gate 4 check 16) |
| W.8 | Assumptions listed; each technology that differs has a decision note | `.agents/docs/decisions/` (9 notes); page tab 10 | Written, not proved | Gate 4 check 10 | Test |

## Artifact 11: validation (brief lines 86 to 91)

| # | Asked for | Where | State | Proof | Who closes the gap |
|---|---|---|---|---|---|
| 11.1 | Dual-audience plan | `validation/plan.md`; page tab 11 | Written, not proved | Gate 4 check 11 | Test (gate 4) |
| 11.2 | Iteration hypotheses with pass or fail thresholds and what changes next | Same; page tab 11 | Written, not proved | 9 recruiter and 6 decision-maker hypotheses; several pass lines are guesses, labelled so | Owner (move any guess) |
| 11.3 | Validation script: 3 hands-on tasks and Mom Test questions per client | `clinic-hands-on.md`, `clinic-questions.md`; page tab 11 | Failing in part | 5 of 6 tasks walked to the end on live; Silico task 1 was blocked by a $0 AI limit (set back at 00:55, not walked again). Gate 4 check 13 | Demo and validation (walk S1 again) |
| 11.4 | Clinic Change Log: real recruiter feedback and revisions shipped by Sunday | `validation/change-log.md`; page tab 11 | Missing (clinic part) | Clinic on 5 Dec morning, not yet run. The owner's own 14 shipped feedback rows are real and listed | Owner (clinic notes); demo and validation (rows, commits) |

## Artifact 12: telemetry (brief lines 93 to 98)

| # | Asked for | Where | State | Proof | Who closes the gap |
|---|---|---|---|---|---|
| 12.1 | PII-free event schema with `event_name`, `ui_trigger`, `tenant_context`, `properties` | `architecture/events.md`, `telemetry/trace.md`; page tab 12 | Failing in part | Three of four fields exist under other names. `ui_trigger` is not stored. Agent scan of 4,055 live events: 0 emails or phones. Gate 4 check 15 | Server (add a screen-action field), or owner accepts the gap |
| 12.2 | Each Impact Statement mapped to events and formulas | `trace.md` section 2; page tab 12 | Written, not proved | 14 numbers mapped; 12 projected, 2 measured with a limit. Gate 4 check 16 | Test (gate 4) |
| 12.3 | Live event console during demo and clinic tasks | Activity log page; page tab 12 | Written, not proved | Gate 4 check 17 (action to event, seconds between) | Test (gate 4) |
| 12.4a | `latency_ms`, `cache_hit`, `token_cost_usd` per AI call | AI calls page; page tab 12 | Written, not proved | Fields `ms`, `outcome`/`cache_read_tokens`, `cost_usd` on each call row. Gate 4 check 18 | Test (gate 4) |
| 12.4b | `duration_sec` | `seconds` in `run.finished` | Written, not proved | Per run, not per call | Test |
| 12.4c | Collision blocks | None | Missing | Pod locks are left out, so no event exists | Owner (accepts) |

## Problem, traps and the owner's Focus

| # | Asked for | Where | State | Proof | Who closes the gap |
|---|---|---|---|---|---|
| P.1 | At least one flow shared by both clients | Flow 1; page tab 10 | Written, not proved | Gate 4 checks 1 and 6 | Test |
| P.2 | Real front end, back end, database; only outside systems mocked | Page tab 10 | Written, not proved | Gate 4 check 3 | Test |
| P.3 | Success: each flow passes its criteria live, for both clients | Page Overview, tab 10 | Failing | 12 of 23 must steps on live (a34d92e); fails in issues 28 to 39 | Server, screens; test reruns |
| P.4 | The AI never auto-rejects; override logged with who | Page tab 10 | Written, not proved | Story step 9 passes both clients on live. Gate 4 check 7 | Test |
| P.5 | No real personal data in fixtures, logs or events | Page tabs 10 and 12 | Written, not proved | Fixtures are generated; the 25 real public CVs stay outside git. Gate 4 check 15 scan | Test |
| P.6 | Events stored, and they compute the numbers | Page tab 12 | Failing in part | Machine times compute from events; days and hours cannot (no recruiter clock). Issue 34 (a shown figure differed from a recount; reported fixed in 8526acb, not rerun) | Test (rerun); telemetry |
| P.7 | Focus: per client, a CV uploaded, scored by AI, shown in the log, its AI run checkable | Page tab 10, "One CV followed" | Written, not proved | Gate 4 check 2 (one CV per client followed by id) | Test (gate 4) |
| P.8 | AI checked against a golden set | AI check page | Failing | Story step 8 fails both clients: "No check has run yet" (issue 28). Real pilot: 10 of 10 same band, stored locally only | Server (store a round); AI owner |

## The hidden assignment (outcome.md)

| # | Asked for | Where | State | Proof | Who closes the gap |
|---|---|---|---|---|---|
| O.1 | One self-contained site with tabs; Source tab; numbers open their Source row | `site/index.html` | Written, not proved | Built by `site/build.py`: 5 pages, 14 internal tabs, 148 in-page links, 0 unresolved, 0 prose warnings, 0 outside links, 0 script errors at 1280 px and 390 px. Numbers inside the Impact Statement sentences and arithmetic results are not linked one by one (their step maths rows are) | Delivery |
| O.2 | Check 2 run line by line | `delivery-report.md` | Written | See the report | Delivery |
| O.3 | Recommendation, cost, biggest risk in 30 seconds; strongest case against | Page Overview | Written, draft | Recommendation line marked draft: the wording is the owner's | Owner |
| O.4 | Opens from the public link on a phone; nothing private | Page | Missing (not published) | Not published by rule; the orchestrator publishes after the owner's review | Owner, then orchestrator |
| O.5 | The owner can explain every number aloud | Demo sheet; Source tab | Owner only | Not an agent's check | Owner |
| O.6 | Artifacts 10 to 12 joined to the course site | Course repo (read-only here) | Left out | `DONE.md` line 288. The page sources are in v2's shape so the owner can add them unchanged | Owner |

## Counts

Rows: 49. Proved by gate 4: 0 (not reported yet). Written, not proved: 32 (O.3 counted here, as a draft). Failing or failing in part: 7 (10.1, 10.2c, 11.3, 12.1, P.3, P.6, P.8). Missing: 3 (11.4 clinic part, 12.4c, O.4). Left out: 5 (10.2e, 10.2f, 10.3c, H.2b, O.6). Done by delivery: 1 (O.2). Owner only: 1 (O.5).
