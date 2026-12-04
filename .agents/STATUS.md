# Status

Updated: 4 Dec 2026, by the orchestrator. Round: 002, wave 2 running.

## Now

Speed mode (owner, 4 Dec): the role loop is plan then build, stage 1 got one round, and the build runs beside its open lines. See the last rows of `decisions.md`.

Stage: 1 and 2 overlap. Stage 1 exit lines true: 5 of 9 (lines 1, 2, 3, 6, 7). Stage 2 exit lines true: 0 of 3.

Wave 1 of round 002 is done and pushed: the stack (`compose.yml`, `app/`, deploy), the database (`db/`, 174 SQL tests), the screens in fake mode (`web/`), the attack on paper and its fixes, the criteria fixes and messages. The live site (https://pragmati-demo.vad37.com) serves the UI and the skeleton: sign-in, runs, upload, unpack and read work; every other route answers 501. Memory on the node: 513 MB used, limits 2,304 MB.

Wave 2 is running (`runs/002-skeleton-and-slice-a/`):
- AI part on the mock: done, both gates run (`ai-gate1.md`, `ai-gate2.md`), committed a916cac. Mock against the 60 expected pairs: same band 55 of 60.
- Backend slice A (`backend-brief.md`): running. Also has: the module mechanism and core operations (`DONE.md` default 59), the demo lead sign-in (60), job templates (66).
- UI owner-feedback pass (`ui2-brief.md`): running. Client logo and readable text (61), sign-in (60), making a job (66), motion (65).

Owner feedback (`docs/feedbacks.md`, tracked in `owner-feedback.md`): 7 items; fixed 0, picked up 4 (1, 2, 6, 7), open 3 (3 and 5: demo data follows the data room, one recruiter across pods; 4: a Settings page where an admin edits everything loaded).

Owner rules added 4 Dec: the Week 2 pictures are the core vision (`docs/architecture/vision.md`, moving to `.agents/docs/`); two cold gates on every report (`checks/gates.md`); every agent reads `docs/feedbacks.md` at each step. Another session is moving agent-written docs from `docs/` to `.agents/docs/`: re-read paths before editing.

Must steps passing for both clients: 0 of 23. Slices tagged: 0 of 3. Regressions: 0. Inbox items open: 0. Must steps parked: 0. Conflicts settled: 2. AI spend: $0.0074 of $10. Usage: 24%, pause at 40% (owner, 4 Dec).

A push is live in 2 to 3 minutes (`node scripts/deploy-check.mjs --path /api/health`); the site answers 502 for about 20 s during a deploy.

## Scoreboard

From `node tests/checks/run.mjs`, 4 Dec, during wave 2. A check with no script counts as a fail, so most fails mean "no script yet".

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
| Check cold | Security | 13 | 0 | 13 | 0 | no earlier run |
| Check cold | Reviewer | 11 | 0 | 11 | 0 | no earlier run |
| Check cold | User tester | 10 | 0 | 10 | 0 | no earlier run |
| Story | Demo and validation | 5 | 0 | 5 | 0 | no earlier run |

Totals: 139 checks, 3 pass, 135 fail, 1 parked.

## Next

A new orchestrator picks up here.

1. If `backend-report.md` or `ui2-report.md` is missing from `runs/002-skeleton-and-slice-a/`, start that role again from its brief there. Run both gates (`checks/gates.md`, on Sonnet) on each report.
2. When both are in: `node scripts/seed-demo.mjs` locally and against the live site. Fix what breaks before new work.
3. Then the open owner-feedback rows: a seed pass (defaults 62 and 64: 42 branches, 12 Silico pods, a manager per unit, one recruiter across pods), then the Settings page (default 63). After that, while usage allows: a cold user-tester walk of slice A on the live site with the reviewer's screen gate; test owner's story scripts for steps 1 to 9 and 11 and the stage scripts for lines 4, 5, 8, 9; tag `slice-ok-A-1`.
4. Real AI: only after the mock path passes. Add `DB_PASS_APP`, `DB_PASS_JOBS`, `DB_PASS_AI` to the node's `.env` first (`init` refuses real mode until they differ), then the 10-pair pilot ($2 cap). Steps 2 and 5 passing live with a real AI call passes stage 2.
5. Slices B (steps 12 to 16) and C (10, 17, 18, P1 to P5) follow the same pattern.

Open stage 1 lines and who closes them: 4 (contract script: test), 5 (AI contract script: test), 8 (cold read of `DONE.md` and the flow sheets: reviewer), 9 (number-check script: test).

Left open on purpose: architecture still lists security row 29 under "Known and accepted" (overruled; the database has the filter). At 40% usage stop and leave this file current (`usage-check.ps1 -Max 40`).

## Conflicts

Open: 0. Settled: 2 (free text in events; one mock message box per browser session). See `conflicts.md`.

## Parked

Nothing by the orchestrator. Test data check 1 shows parked in the check output; its role explains it in its report.
