# Report: test, round 001

Step 4, build and check. Speed mode (owner, 4 Dec): outside questions and settle step skipped. Orchestrator's rulings applied: must-step tags in `tests/checks/guards.json`, exit lines that files cannot prove print fail with a short reason, stage 1 read fresh (nine exit lines, stage 3 in slices), summary adds "slices tagged" and "must steps passing".

## Check results

Command: `node tests/checks/run.mjs`. Exit code 1 (fails exist). `--json` gives the same result for the orchestrator. Output of the last of three runs, in a quiet moment (136 check lines, 9 exit lines):

```
Run | Orchestrator | 1 | fail | guards none | missing: no script
Run | Orchestrator | 2 | fail | guards none | missing: no script
Run | Orchestrator | 3 | fail | guards none | missing: no script
Run | Orchestrator | 4 | fail | guards none | missing: no script
Run | Orchestrator | 5 | fail | guards none | missing: no script
Run | Orchestrator | 6 | fail | guards none | missing: no script
Run | Orchestrator | 7 | fail | guards none | missing: no script
Run | Orchestrator | 8 | fail | guards none | missing: no script
Run | Orchestrator | 9 | fail | guards none | missing: no script
Run | Orchestrator | 10 | fail | guards none | missing: no script
Build | Product | 1 | fail | guards none | missing: no script
Build | Product | 2 | fail | guards 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,P1,P2,P3,P4,P5 | missing: no script
Build | Product | 3 | fail | guards 6,P3 | missing: no script
Build | Product | 4 | fail | guards none | missing: no script
Build | Architecture | 1 | fail | guards none | missing: no script
Build | Architecture | 2 | fail | guards none | missing: no script
Build | Architecture | 3 | fail | guards none | missing: no script
Build | Architecture | 4 | fail | guards none | missing: no script
Build | Architecture | 5 | fail | guards 1 | missing: no script
Build | Architecture | 6 | fail | guards none | missing: no script
Build | Architecture | 7 | fail | guards none | missing: no script
Build | Architecture | 8 | fail | guards 16 | missing: no script
Build | Architecture | 9 | fail | guards 17 | missing: no script
Build | Architecture | 10 | fail | guards none | missing: no script
Build | Architecture | 11 | fail | guards 11 | missing: no script
Build | Architecture | 12 | fail | guards none | missing: no script
Build | Architecture | 13 | fail | guards P4 | missing: no script
Build | Architecture | 14 | fail | guards P1,P2 | missing: no script
Build | Data | 1 | fail | guards P5 | missing: no script
Build | Data | 2 | fail | guards 11 | missing: no script
Build | Data | 3 | fail | guards 18 | missing: no script
Build | Data | 4 | fail | guards none | missing: no script
Build | Data | 5 | fail | guards 9,10 | missing: no script
Build | Backend | 1 | fail | guards none | missing: no script
Build | Backend | 2 | fail | guards 2,P4 | missing: no script
Build | Backend | 3 | fail | guards 2,5,P4 | missing: no script
Build | Backend | 4 | fail | guards none | missing: no script
Build | Backend | 5 | fail | guards none | missing: no script
Build | Backend | 6 | fail | guards 3 | missing: no script
Build | UI | 1 | fail | guards none | missing: no script
Build | UI | 2 | fail | guards none | missing: no script
Build | UI | 3 | fail | guards none | missing: no script
Build | UI | 4 | fail | guards none | missing: no script
Build | UI | 5 | fail | guards 14 | missing: no script
Build | UI | 6 | fail | guards none | missing: no script
Build | UI | 7 | fail | guards none | missing: no script
Build | UI | 8 | fail | guards none | missing: no script
Build | UI | 9 | fail | guards none | missing: no script
Build | UI | 10 | fail | guards none | missing: no script
Build | AI evaluation | 1 | fail | guards 8 | missing: no script
Build | AI evaluation | 2 | fail | guards 2,5 | missing: no script
Build | AI evaluation | 3 | fail | guards 5 | missing: no script
Build | AI evaluation | 4 | fail | guards 6,P4 | missing: no script
Build | AI evaluation | 5 | fail | guards 1,9,16 | missing: no script
Build | AI evaluation | 6 | fail | guards 6 | missing: no script
Build | AI evaluation | 7 | fail | guards 1,5,P4 | missing: no script
Build | AI evaluation | 8 | fail | guards 6,P2 | missing: no script
Build | AI evaluation | 9 | fail | guards 5,6 | missing: no script
Build | AI evaluation | 10 | fail | guards 5,7 | missing: no script
Build | AI evaluation | 11 | fail | guards 1,3,7 | missing: no script
Build | AI evaluation | 12 | fail | guards 5 | missing: no script
Build | AI evaluation | 13 | fail | guards 4,10,12 | missing: no script
Build | AI evaluation | 14 | fail | guards 8 | missing: no script
Build | AI evaluation | 15 | fail | guards 1 | missing: no script
Build | AI evaluation | 16 | fail | guards 8 | missing: no script
Build | Test data | 1 | fail | guards none | missing: no script
Build | Test data | 2 | fail | guards none | missing: no script
Build | Test data | 3 | fail | guards none | missing: no script
Build | Test data | 4 | fail | guards none | missing: no script
Build | Test data | 5 | fail | guards 2,P4 | missing: no script
Build | Test data | 6 | fail | guards 3 | missing: no script
Build | Test data | 7 | fail | guards none | missing: no script
Build | Test data | 8 | fail | guards 8 | missing: no script
Build | Test data | 9 | fail | guards none | missing: no script
Build | Test data | 10 | fail | guards 5,8 | missing: no script
Build | Test data | 11 | fail | guards 8 | missing: no script
Build | Test data | 12 | fail | guards none | missing: no script
Build | Test data | 13 | fail | guards none | missing: no script
Build | Test data | 14 | fail | guards none | missing: no script
Build | Test data | 15 | parked | guards none | parked: the owner made data-room AI numbers reference only (default 31)
Measure and ship | Telemetry | 1 | fail | guards P1 | missing: no script
Measure and ship | Telemetry | 2 | fail | guards P3 | missing: no script
Measure and ship | Telemetry | 3 | fail | guards P1 | missing: no script
Measure and ship | Telemetry | 4 | fail | guards P1 | missing: no script
Measure and ship | Telemetry | 5 | fail | guards 9 | missing: no script
Measure and ship | Telemetry | 6 | fail | guards 6 | missing: no script
Measure and ship | Infra | 1 | fail | guards none | missing: no script
Measure and ship | Infra | 2 | fail | guards none | missing: no script
Measure and ship | Infra | 3 | fail | guards none | missing: no script
Measure and ship | Infra | 4 | fail | guards none | missing: no script
Measure and ship | Infra | 5 | fail | guards P5 | missing: no script
Measure and ship | Infra | 6 | fail | guards none | missing: no script
Check cold | Test | 1 | fail | guards none | 23 of 23 must steps have no script in steps/
Check cold | Test | 2 | pass | guards none | 136 check lines, 9 exit lines, summary present
Check cold | Test | 3 | fail | guards all | missing: no script
Check cold | Test | 4 | fail | guards none | missing: no script
Check cold | Test | 5 | fail | guards none | missing: no script
Check cold | Test | 6 | fail | guards 2,14,15,P4 | missing: no script
Check cold | Test | 7 | pass | guards none | every fail has an issue line and an owner
Check cold | Test | 8 | pass | guards none | 43 runs with a missing or half-written input: a line for every remaining row, no crash, no stack tra
Check cold | Security | 1 | fail | guards 11 | missing: no script
Check cold | Security | 2 | fail | guards 13,14,15 | missing: no script
Check cold | Security | 3 | fail | guards 4 | missing: no script
Check cold | Security | 4 | fail | guards none | missing: no script
Check cold | Security | 5 | fail | guards 15 | missing: no script
Check cold | Security | 6 | fail | guards 2 | missing: no script
Check cold | Security | 7 | fail | guards none | missing: no script
Check cold | Security | 8 | fail | guards none | missing: no script
Check cold | Security | 9 | fail | guards 17 | missing: no script
Check cold | Security | 10 | fail | guards 8 | missing: no script
Check cold | Reviewer | 1 | fail | guards none | missing: no script
Check cold | Reviewer | 2 | fail | guards none | missing: no script
Check cold | Reviewer | 3 | fail | guards none | missing: no script
Check cold | Reviewer | 4 | fail | guards none | missing: no script
Check cold | Reviewer | 5 | fail | guards 6,P3 | missing: no script
Check cold | Reviewer | 6 | fail | guards none | missing: no script
Check cold | Reviewer | 7 | fail | guards 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18 | missing: no script
Check cold | Reviewer | 8 | fail | guards none | missing: no script
Check cold | Reviewer | 9 | fail | guards none | missing: no script
Check cold | Reviewer | 10 | fail | guards none | missing: no script
Check cold | Reviewer | 11 | fail | guards none | missing: no script
Check cold | User tester | 1 | fail | guards 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18 | missing: no script
Check cold | User tester | 2 | fail | guards 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18 | missing: no script
Check cold | User tester | 3 | fail | guards none | missing: no script
Check cold | User tester | 4 | fail | guards none | missing: no script
Check cold | User tester | 5 | fail | guards none | missing: no script
Check cold | User tester | 6 | fail | guards none | missing: no script
Check cold | User tester | 7 | fail | guards none | missing: no script
Check cold | User tester | 8 | fail | guards none | missing: no script
Check cold | User tester | 9 | fail | guards none | missing: no script
Check cold | User tester | 10 | fail | guards none | missing: no script
Story | Demo and validation | 1 | fail | guards none | missing: no script
Story | Demo and validation | 2 | fail | guards P3 | missing: no script
Story | Demo and validation | 3 | fail | guards none | missing: no script
Story | Demo and validation | 4 | fail | guards none | missing: no script
Story | Demo and validation | 5 | fail | guards none | missing: no script
Stage | stage 1 | 1 | fail | guards - | criteria 23 of 23 complete, scenarios: none
Stage | stage 1 | 2 | pass | guards - | 23 of 23 steps have a proof and a real pass line
Stage | stage 1 | 3 | pass | guards - | 4 of 4 sheets exist, start with Agent draft and are not stubs
Stage | stage 1 | 4 | fail | guards - | missing: no script
Stage | stage 1 | 5 | fail | guards - | missing: no script
Stage | stage 1 | 6 | fail | guards - | security design note missing
Stage | stage 1 | 7 | pass | guards - | 0 checks with no guards
Stage | stage 1 | 8 | fail | guards - | missing: no script
Stage | stage 1 | 9 | fail | guards - | missing: no script

== Summary (fills the STATUS.md scoreboard)

| Group | Role | Checks | Pass | Fail | Parked | Change since last round |
|---|---|---|---|---|---|---|
| Run | Orchestrator | 10 | 0 | 10 | 0 | no earlier run |
| Build | Product | 4 | 0 | 4 | 0 | no earlier run |
| Build | Architecture | 14 | 0 | 14 | 0 | no earlier run |
| Build | Data | 5 | 0 | 5 | 0 | no earlier run |
| Build | Backend | 6 | 0 | 6 | 0 | no earlier run |
| Build | UI | 10 | 0 | 10 | 0 | no earlier run |
| Build | AI evaluation | 16 | 0 | 16 | 0 | no earlier run |
| Build | Test data | 15 | 0 | 14 | 1 | no earlier run |
| Measure and ship | Telemetry | 6 | 0 | 6 | 0 | no earlier run |
| Measure and ship | Infra | 6 | 0 | 6 | 0 | no earlier run |
| Check cold | Test | 8 | 3 | 5 | 0 | no earlier run |
| Check cold | Security | 10 | 0 | 10 | 0 | no earlier run |
| Check cold | Reviewer | 11 | 0 | 11 | 0 | no earlier run |
| Check cold | User tester | 10 | 0 | 10 | 0 | no earlier run |
| Story | Demo and validation | 5 | 0 | 5 | 0 | no earlier run |

Totals: 136 checks, 3 pass, 132 fail, 1 parked
Stage 1 exit lines true: 3 of 9
Must steps passing: 0 of 23
Slices tagged: 0
Orphan scripts: 0
Checks with guards unknown: 0

Must steps (script, then failing checks that guard it):
1 | fail | script fail: missing: no script | guard checks failing: 10
2 | fail | script fail: missing: no script | guard checks failing: 11
3 | fail | script fail: missing: no script | guard checks failing: 8
4 | fail | script fail: missing: no script | guard checks failing: 7
5 | fail | script fail: missing: no script | guard checks failing: 13
6 | fail | script fail: missing: no script | guard checks failing: 12
7 | fail | script fail: missing: no script | guard checks failing: 7
8 | fail | script fail: missing: no script | guard checks failing: 12
9 | fail | script fail: missing: no script | guard checks failing: 8
10 | fail | script fail: missing: no script | guard checks failing: 7
11 | fail | script fail: missing: no script | guard checks failing: 8
12 | fail | script fail: missing: no script | guard checks failing: 6
13 | fail | script fail: missing: no script | guard checks failing: 6
14 | fail | script fail: missing: no script | guard checks failing: 8
15 | fail | script fail: missing: no script | guard checks failing: 8
16 | fail | script fail: missing: no script | guard checks failing: 7
17 | fail | script fail: missing: no script | guard checks failing: 7
18 | fail | script fail: missing: no script | guard checks failing: 6
P1 | fail | script fail: missing: no script | guard checks failing: 6
P2 | fail | script fail: missing: no script | guard checks failing: 4
P3 | fail | script fail: missing: no script | guard checks failing: 6
P4 | fail | script fail: missing: no script | guard checks failing: 9
P5 | fail | script fail: missing: no script | guard checks failing: 4

Result: FAIL (exit 1)
```

Done-when evidence:

1. One line per check for all 15 roles' files, one per stage 1 exit line, then the summary: shown above. Test check 2 passes (its script re-runs the command and counts lines against rows).
2. Three runs in a row: byte-identical (`cmp` on three output files, 4 Dec, when no other role was writing). While other roles write their files the output changes between runs, because the checks files and docs themselves change. Seen twice: test-data added rows 10 to 15, and the architecture owner added rows 8 to 14.
3. Registered script removed: `scripts/test/1.mjs` moved away gave `Check cold | Test | 1 | fail | guards none | missing: no script`. Put back, it printed its own reason again. Same done with `scripts/test/2.mjs`.
4. No service, Docker or network. The only outside call is `git tag -l`, local; if git fails the count is 0. Exit 0 only if no check and no exit line fails. 2 for a bad option.
5. Machine-readable: `--json` (keys: lines, stageLines, scoreboard, totals, exitLinesTrue, mustStepsPassing, mustPassingIds, steps, slicesTagged, orphanScripts, checksWithUnknownGuards, warnings, exitCode). `--save <file>` stores a snapshot, `--prev <file>` fills the "Change since last round" column (tried: "no change").

Test checks, one line each:

- 1: fail. 23 of 23 must steps have no script in `steps/`. Waits for backend and UI.
- 2: pass.
- 3: fail, missing (story run, needs the product).
- 4: fail, missing (break test).
- 5: fail, missing. The command is stable; the story run does not exist, and a check passes only when all of it does.
- 6: fail, missing (fuzz run, starts at stage 2).
- 7: pass. Every failing exit line and every failing check has an issue line with an owner (`.agents/issues.md`; checks with no script are one grouped line per role).
- 8: pass. 43 runs on a scratch copy, each input removed or cut to 40 characters: no crash, no stack trace, one line for every remaining row.

## Checks I shifted

None this step. The plan step already rewrote them (see `test-plan.md`).

## What changed

- `tests/checks/run.mjs`: the command.
- `tests/checks/lib.mjs`: readers for check tables, must step ids, guards, criteria. Missing or half-written files give empty data.
- `tests/checks/guards.json`: guards for every check that does not say so itself. 108 entries; AI evaluation and Test name theirs in the row, Product in its Guards column.
- `tests/checks/stages/1-1.mjs`, `1-2.mjs`, `1-3.mjs`, `1-6.mjs`, `1-7.mjs`: the exit lines files can prove.
- `tests/checks/scripts/test/1.mjs`, `2.mjs`, `7.mjs`, `8.mjs`: test checks 1, 2, 7, 8.
- `tests/checks/CLAUDE.md` and index files in `scripts/`, `stages/`, `steps/`, `scripts/test/`.
- `tests/CLAUDE.md`: one index line.
- `.agents/issues.md`: 26 lines.
- `.agents/checks/test.md`: three "Watch for" lines.

## Decisions I made

Also for `decisions.md` (orchestrator copies).

- One file `lib.mjs` shared by the command and the stage scripts, no `lib/` folder: smaller. Undo: split it.
- Scenario list for exit line 1 is `docs/test-data/scenarios.md`, with a `Step <id>` heading or mention per must step. No source names the file. Undo: change one path in `stages/1-1.mjs`. The test data role should write to it or tell me the real path.
- Exit line 1 passes only when both criteria (all five fields: Clients, Given, When, Then, Events) and scenarios cover all 23 steps.
- Exit line 3 needs the four sheets to start with `Agent draft.` and hold 20 or more non-blank lines, as planned.
- A guards entry that names an unknown step id counts as unresolved (`?`), so exit line 7 fails until fixed.
- Guards in `guards.json` are my reading of each row. Moderate on purpose: user tester 1 and 2 and reviewer 7 guard steps 1 to 18, product 2 guards all 23, test 3 guards all. Roles may override with a `Guards:` marker in their row, which wins over the file.
- Nested runs: the command's own test scripts set `CHECK_NESTED=1` (skips `scripts/test/`, so no loop) and `CHECK_NO_SCRIPTS=1` (runs no script).
- A parked check prints parked and does not block a step. Only fail blocks.
- "Slices tagged" counts tags named `slice-ok-*`; distinct slice letters print beside it.

## Pushback

None. Nothing in the brief breaks one of my checks.

## Needs from other roles

- Every role: when you add a check row, add `Guards: <ids or none>.` in the row. A row with no marker and no entry in `guards.json` prints guards `?` and makes exit line 7 fail. Tell me, or add the marker.
- Every role: write `scripts/<your checks file>/<n>.mjs` for each check (format in `tests/checks/CLAUDE.md`). Until then each prints fail, missing.
- Product: exit line 1 needs the criteria file complete (it is: 23 of 23) plus the scenario list from Test data.
- Test data: write `docs/test-data/scenarios.md`, one `Step <id>` entry per must step with its expected result. Blocks exit line 1.
- Architecture: security design note at `.agents/docs/architecture/security-design.md` (exit line 6). Exit lines 4 and 5 (contracts) have no script yet; I will write them once the files exist and say which paths count.
- Security: a `security-report.md` in a run folder that names the security design, for exit line 6.
- Orchestrator: STATUS.md scoreboard can be filled from the summary table or `--json`. Add the `steps/` and `scripts/` index lines to the root index if wanted. Copy my decisions above into `decisions.md`.

## For the owner's inbox

None.
