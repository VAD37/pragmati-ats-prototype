# Issues

Kept by the test owner. One line per issue. An issue closes only when its check passes.

Check column: `stage 1 line N` is an exit line in `STAGES.md`. `<role file>/*` is one grouped line for every check of that role with no script yet (the command prints each as fail, missing). `<role file>/<n>` is one check that has a script and fails. Round 001, 4 Dec, from `node tests/checks/run.mjs`.

| # | What fails | How to see it | Check | Owner role | State |
|---|---|---|---|---|---|
| 1 | No criterion file with all fields for the 23 must steps, and no scenario list | `node tests/checks/stages/1-1.mjs`. Needs `.agents/docs/product/criteria.md` and `docs/test-data/scenarios.md` | stage 1 line 1 | Product, Test data | open |
| 2 | Proof and pass line not readable for each must step | `node tests/checks/stages/1-2.mjs` | stage 1 line 2 | Product | open |
| 3 | The selection sheet and 3 flow sheets are not in `.agents/docs/product/` | `node tests/checks/stages/1-3.mjs` | stage 1 line 3 | Product | open |
| 4 | API, table and event contracts: no script yet, and files not written | Command prints missing: no script | stage 1 line 4 | Architecture | open |
| 5 | Job form, criteria list, CV profile, scoring rule and cost design contracts: no script yet | Command prints missing: no script | stage 1 line 5 | AI evaluation | open |
| 6 | Security design note not written, and no paper attack on file | `node tests/checks/stages/1-6.mjs` | stage 1 line 6 | Architecture, Security | open |
| 8 | Cold read of `DONE.md` and the flow sheets: no script, no report | Command prints missing: no script | stage 1 line 8 | Reviewer | open |
| 9 | Number comparison against session notes: no script yet | Command prints missing: no script | stage 1 line 9 | Product | open |
| 10 | Orchestrator checks have no script | Command prints missing: no script | orchestrator/* | Orchestrator | open |
| 11 | Product checks have no script | Same | product/* | Product | open |
| 12 | Architecture checks have no script | Same | architecture/* | Architecture | open |
| 13 | Data checks have no script | Same | data/* | Data | open |
| 14 | Backend checks have no script | Same | api/* | Backend | open |
| 15 | UI checks have no script | Same | ui/* | UI | open |
| 16 | AI evaluation checks have no script | Same | ai/* | AI evaluation | open |
| 17 | Test data checks have no script | Same | test-data/* | Test data | open |
| 18 | Telemetry checks have no script | Same | telemetry/* | Telemetry | open |
| 19 | Infra checks have no script | Same | infra/* | Infra | open |
| 20 | Test checks 3 to 6 have no script (story run, break test, determinism of the story run, fuzz run) | Same | test/* | Test | open |
| 21 | Security checks have no script | Same | security/* | Security | open |
| 22 | Reviewer checks have no script | Same | reviewer/* | Reviewer | open |
| 23 | User tester checks have no script. `tests/ux/walk.mjs` prints them but is not registered | Same | user-tester/* | User tester | open |
| 24 | Demo and validation checks have no script | Same | demo/* | Demo and validation | open |
| 25 | None of the 23 must steps has a story script | Command prints each step as fail, script missing | steps/* | Test, after Backend and UI exist | open |
| 26 | Test check 1 fails: 23 of 23 must steps have no script | `node tests/checks/scripts/test/1.mjs` | test/1 | Test | open |

## Story run, round 003 (4 Dec): `node tests/story/run.ts <base URL>`

One row per failing step and client. Screenshots are under `.agents/local/stories/` (local, not in git). Seen on the local stack `stories` (commit a9cad9f, mock AI) unless it says live. A row closes when the step passes in the run.

| # | Step | Client | What a user sees | What the step expects | Screenshot | Owner |
|---|---|---|---|---|---|---|
| 27 | 3 | Carbon, Silico | A person found in two files with two sources is one record, but no screen has a "split" control (searched the CV page and the library) | The recruiter can split a wrong merge (DONE.md step 3) | `2026-12-04T15-31-02/carbon-3-fail.png`, `2026-12-04T15-42-36/silico-3-fail.png` | screens (a route may be needed: sharing) (wire-2, e69dba8: the CV panel on the CV page offers "Split from the other CVs" when a person has more than one CV, `POST /api/persons/{id}/split`; tried on the fake, the local seed has no person with two CVs; step 3 to be re-run) |
| 28 | 8 | Carbon, Silico | "AI check" says "No check has run yet": the seed holds no golden set and no evaluation round | A golden set with rounds, so the page shows a pass rate | `2026-12-04T15-31-02/carbon-8-fail.png`, `2026-12-04T15-42-36/silico-8-fail.png` | settings/ops/imports |
| 29 | 10 | Carbon, Silico | "Write a note" in the CV menu is greyed ("Later"); the job page has no control for a tag or a note. A tag on a CV and the filter by tag work | A note on a CV and tags and a note on a job | `2026-12-04T15-42-36/silico-10-fail.png` | screens (wire-2, e69dba8: "Write a note" opens the notes dialog on a CV (CV menu, CV page) and on a job; a job has tags and notes under its title; wire-rest checks a job note, a job tag and the server holding both) |
| 30 | 11 | Silico | The EU recruiter searches "Rachel Whitfield" (fenced to the US Core pod) and gets the CV: the demo seed has the person on the EU job "Senior Frontend Engineer (React)" | 0 rows for the EU recruiter on every route, 1 blocked event per search (scenario S11-N-SI) | `2026-12-04T15-42-36/silico-11-fail.png` | settings/ops/imports (seed-demo) |
| 31 | 12 | Silico | At the anonymous level the shared view still quotes the employer: "Frontend Developer - LoomPay" (Andrew Hoàng; same for 3 more of 5) | No planted detail of the hidden kinds (employer included) left at the level | `2026-12-04T15-42-36/silico-12-fail.png` | sharing |
| 32 | 17 | Silico | The erase receipt dialog is 734 px tall in a 768 px window and does not scroll: "Open receipts" and "Done" cannot be reached | The receipt and its buttons reachable on a 1366 x 768 screen | `2026-12-04T15-42-36/silico-17-fail.png` | screens (wire-2, e69dba8: every dialog is now at most as tall as the window and its body scrolls; wire-rest checks the erase and receipt dialogs' buttons are inside a 1366 x 768 window) |
| 33 | P2 | Carbon, Silico | Operations shows the api part at 95% to 100% of its memory limit (live: 319 of 320 MiB); the local api was OOM-killed once during the 300-CV volume run and the guest link answered "Something went wrong" for a moment | No part at its limit (more than 97%) | `2026-12-04T15-31-02/carbon-P2-fail.png`, `2026-12-04T15-42-36/silico-P2-fail.png` | settings/ops/imports (infra limits) |
| 34 | P3 | Silico | Numbers shows "Screening time" 0.0016 days measured; recomputed from the stored events of the run it is 0.00062 (the shown figure counts from the run row's creation, the events from "received") | Each measured number equals a recount from stored events | `2026-12-04T15-42-36/silico-P3-fail.png` | settings/ops/imports |
| 35 | 1 to 17, P1 to P5 | Northwind | "Create job" answers "Pay band is missing. Pick the pay band for this job." and the form has no pay band field; the plain client cannot make a job, so every later step has nothing to run on | A third client with no module makes a job and runs the plain steps | `2026-12-04T15-58-20/northwind-1-fail.png` | modules (job form: wire) |
| 36 | 17 | Silico (live, a34d92e) | After "Erase for good" the stored side still holds the person: cv_text 1, persons 1, shared_views 1 (twice on live, Carbon's erase leaves none) | No table holds the name, id or CV ids after an erase | `2026-12-04T17-01-03/silico-17-fail.png` | settings/ops/imports |
| 37 | P2 | Carbon, Silico (live) | Operations shows AI cost $0.00; the cost page shows $0.0152 ("AI checks outside the product, counted apart"); the Read stage shows 0 where the run holds 2 | The operations page equals the cost page and the run stages | `2026-12-04T17-09-20/carbon-P2-fail.png`, `2026-12-04T17-01-03/silico-P2-fail.png` | settings/ops/imports |
| 38 | 6, 7 | Silico (live) | A PUT to the budget and a page load answered 502 from the tunnel while the api part sat at 319 of 320 MiB (same cause as 33) | The limit changes and the pages load | `2026-12-04T17-01-03/silico-6-fail.png` | settings/ops/imports (infra limits) |
| 39 | 10 | Carbon, Silico (live, a34d92e) | A note on a CV and a tag on a CV work; the job page still has no control for a tag or a note on the job | Tags and a note on the job | `2026-12-04T17-09-20/carbon-10-fail.png` | screens |

State, 5 Dec: rows 27 (split), 29 (note on a CV) and 32 (dialogs fit 768 px) were fixed by e69dba8: step 3 passes on live for both clients. Rows 30, 31 and 36 were still failing on live in the last clean pass.
