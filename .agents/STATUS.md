# Status

Updated: 4 Dec 2026, by setup. Round: 0.

## Now

Workspace is set up. No product work has started. Nothing is waiting on the owner: `DONE.md` stands in for the plan.

Stage: 1, Contract. Exit lines true: 0. No clock deadlines (owner, 4 Dec).

Round 000, flow triage, is done. `DONE.md` is in its fourth version, from the owner's feedback of 4 Dec: picks CB-F4 + SI-F4, CB-F3 + CB-F5, SI-F5 + SI-F7; 23 must steps, renumbered; the old system is not shown; notes and tags, a home page and a golden set are in. Stage 1 now starts with the security design: the architecture owner writes it and the security owner attacks it on paper, both on Fable. Every role brings its checks up to date at its next plan step. Round 001 can start.

Readiness review, 4 Dec. The owner set what success is (`DONE.md` section 1): workflows run end to end, screens read like a person wrote them, and 10 to 40% wrong on mock data is acceptable. Stage 3 is now three slices, each tagged when it passes. Stage 1 gets two rounds, then the build starts. The site is public with no passcode. Checks that differed from `DONE.md` were brought in line, and the user tester's budgets follow the new step numbers. The list is at the bottom of `decisions.md`.

Must steps passing for both clients: 0 of 23. Slices tagged: 0 of 3. Regressions: 0. Findings no check caught: 0. Inbox items open: 0. Must steps parked: 0. Usage: about 13%, pause at 30%.

## Scoreboard

Filled from check output only. "Parked" means the stuck rule was used.

| Group | Role | Checks | Pass | Fail | Parked | Change since last round |
|---|---|---|---|---|---|---|
| Build | Product | 4 | 0 | 0 | 0 | not run |
| Build | Architecture | 7 | 0 | 0 | 0 | not run |
| Build | Data | 5 | 0 | 0 | 0 | not run |
| Build | Backend | 6 | 0 | 0 | 0 | not run |
| Build | UI | 10 | 0 | 0 | 0 | not run |
| Build | AI evaluation | 10 | 0 | 0 | 0 | not run |
| Build | Test data | 9 | 0 | 0 | 0 | not run |
| Measure and ship | Telemetry | 6 | 0 | 0 | 0 | not run |
| Measure and ship | Infra | 6 | 0 | 0 | 0 | not run |
| Check cold | Test | 7 | 0 | 0 | 0 | not run |
| Check cold | Security | 10 | 0 | 0 | 0 | not run |
| Check cold | Reviewer | 11 | 0 | 0 | 0 | not run |
| Check cold | User tester | 10 | 0 | 0 | 0 | not run |
| Story | Demo and validation | 5 | 0 | 0 | 0 | not run |

## Next

1. Commit and push the workspace as it stands: about 30 files are not in git yet. Then start round 001 on the nine stage 1 exit lines in `STAGES.md`. Stage 1 gets two rounds. Inputs from round 000: `runs/000-flow-triage/review-report.md` (scores, number checks) and `cv-sources.md` (the mix of the 100 generated CVs).
2. Product owner writes the selection sheet, the 3 flow sheets and one testable criterion per must step in `DONE.md`.
3. Test data designer writes the scenario list and expected results from those criteria.
4. Architecture owner picks the stack. Test owner builds the check command.

## Conflicts

Open: 0. See `conflicts.md`.

## Parked

Nothing.
