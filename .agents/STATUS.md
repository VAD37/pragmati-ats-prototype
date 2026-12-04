# Status

Updated: 4 Dec 2026, by the orchestrator. Round: 002, waves 2 and 3 running.

## Now

Speed mode (owner, 4 Dec): the role loop is plan then build, stage 1 got one round, and the build runs beside its open lines. See the last rows of `decisions.md`.

Stage: 1 and 2 overlap. Stage 1 exit lines true: 5 of 9 (lines 1, 2, 3, 6, 7). Stage 2 exit lines true: 0 of 3.

Wave 1 of round 002 is done and pushed: the stack (`compose.yml`, `app/`, deploy), the database (`db/`, 174 SQL tests), the screens in fake mode (`web/`), the attack on paper and its fixes, the criteria fixes and messages. The live site (https://pragmati-demo.vad37.com) serves the UI and the skeleton: sign-in, runs, upload, unpack and read work; every other route answers 501. Memory on the node: 513 MB used, limits 2,304 MB.

Round 002 (`runs/002-skeleton-and-slice-a/`), what is done and checked:
- AI part on the mock: gates 1 and 2 run, committed a916cac. Mock against the 60 expected pairs: same band 55 of 60.
- Backend slice A (steps 1 to 9 and 11): gate 2 reproduced it on the live site (12 of 12 API tests, seed script, manual walk; `backend-gate2.md`). Gate 1 failed on 14 items (`backend-gate1.md`): 1, 2, 4, 13 fixed by the core pass, 14 logged, 3 and 5 to 12 open (CV download route, 30-page cut-off with no flag, test gaps per step).
- Tooling (`tooling-report.md`, `tooling-gates.md`): the health command (`node tests/checks/health.ts`, 14 rows, ceilings only go down), pre-commit hook, CI on every push, `uv.lock` with a hashed install, the check command in TypeScript. Gates found only stale doc lines; fixed.
- General-core pass (`core-report.md`, commit 8009833, live): unit kinds and reviewer roles as settings, units inside units, `external_ref`, `person_scopes`, review routes per unit, no staff-role guards, the HR connector in the bank module, one recruiter per client, 6 main branches with 42 branches and 8 departments, 18 client pods, a third client seeded as rows. Its own numbers: 234 SQL tests pass, 13 of 13 API tests live, pilot words in the schema 0.
- The live site follows the `live` branch: CI (about 1 minute) moves it only when green; docs-only commits do not rebuild.

Gates on the newest work (all results in the run folder):
- Core pass: gates 1 and 2 reproduced it (`core-gates.md`); three minor items logged.
- Server side, gate 3 on Fable (`gate3-server.md`): FAIL, 4 fix-now items: only 2 of 14 phone formats masked before the AI; one oversized ZIP or a row that always fails can stop the worker for good; events name a role, not the acting user; any user of any client can change the one AI budget.
- Screens, gate 3 on Fable (`gate3-web.md`): FAIL, 3 fix-now items: no error boundary (one odd reply blanks the app); a session that ends is not handled; the UI writes pilot words ("Bank manager", "position", "Grade").
- UI wave 4, gates 1 and 2 (`ui3-gates.md`): FAIL: saving tags on a CV answers 422 on live (no `unit_id` sent); tag dialog list covers Save; dark placeholders 3.56 to 1; "position POS-..." written by the UI; a sentence about the file never being sent while the file route still answers.

Running when this was written (4 Dec, about 17:30):
- Server fix agent (`server-fix-brief.md`; report due in `server-fix-report.md`): the 4 fix-now items in one schema push, then tests that cannot fail, five unit tests, API tests in CI, the old `hr_position` names out, job `description` stored and returned, `employer`, `place`, `arrived_at` on list rows, tags in the seed, the CV file route.
- UI fix agent (`ui4-brief.md` plus the items of `ui3-gates.md`; report due in `ui4-report.md`).

Owner feedback (`owner-feedback.md`): 25 items; the owner emptied `docs/feedbacks.md` on 4 Dec and kept the lines in `docs/_old_feedback`. Rows 1, 3, 5, 8, 9, 10, 11, 12 have a build behind them and wait for their gates; rows 13 to 20 are in the UI wave; open with nothing built: 4 (Settings that edit), 16 (old CVs), 21 to 25 (reuse of held CVs, real volumes, 25 real CVs, 1,000 Silico CVs, import from sources).

Owner rules added 4 Dec: the Week 2 pictures are the core vision (`.agents/docs/architecture/vision.md`); the core is general, client behaviour only in modules and settings (`platform-core.md`, default 70); three cold gates on every report (`checks/gates.md`); every agent reads `docs/feedbacks.md` at each step; one recruiter per client, no personas, no admin split, no "demo" wording; scripts in TypeScript, uv with a lock, lint, types, tests, CI. Agent-written docs live in `.agents/docs/`; `docs/` is the owner's only. Shared tree: never stash; commit with explicit paths (guide, section 5).

Must steps passing for both clients: 0 of 23 (no story script yet). Slices tagged: 0 of 3. Regressions: 0. Inbox items open: 0. Conflicts settled: 2. AI spend: $0.0074 of $10. Usage: 34%, pause at 40% (owner, 4 Dec): start nothing new past the line. Check command: 147 checks, 13 pass.

A push is live about 10 minutes after CI passes (`node scripts/deploy-check.ts --path /api/health`, from PowerShell); the site answers 502 or a sign-in 503 for a minute or two during a deploy.

## Scoreboard

From `node tests/checks/run.mjs`, 4 Dec, during wave 2 (the table is from before the UI checks 11 to 13 and the gates file; the latest total is 142 checks, 9 pass, 132 fail, 1 parked). A check with no script counts as a fail, so most fails mean "no script yet".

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

1. If `server-fix-report.md` or `ui4-report.md` is missing from the run folder, look at `git log` and `git status` for what landed, then start that role again from its brief (`server-fix-brief.md`, `ui4-brief.md` with `ui3-gates.md`), telling it what is already committed. Never `git stash` in this tree (guide, section 5).
2. When both are in: gates 1 and 2 on Sonnet for each (one agent may run both), then gate 3 on Fable only on the fix-now items (did each close, with a test that fails without it). A fail goes back to the role.
3. Not assigned yet: `deploy/Caddyfile` answers 200 with the front page for a missing `/assets/*` file, cacheable for a year (gate 3 web); the `react-router` advisories; headless walks of the screens in CI on the fake build; request models and generated web types (`app/core/contracts.py`); rows for the product owner's message sheet (`core-report.md`, "For the product owner"); `fixtures/cvs/lib/seed.mjs` still writes the old unit and user lists.
4. Then, in this order: Settings that edit (default 63; routes and screen); real volumes (rows 22 to 24: more than 100 CVs per client, 25 real CVs by upload only, 1,000 for Silico); slice B (steps 12 to 16: shortlist sent to the unit's review route, links, answers, the outbox with listeners, which also makes Silico's module fire); feedback rows 16, 21, 25 (old CVs, reuse of held CVs, import from sources as a module); CV pages rendered in the page (row 20); the story scripts for steps 1 to 9 and 11 and a cold user-tester walk on the live site; tag `slice-ok-A-1`.
5. Real AI: only after the mock path passes. Add `DB_PASS_APP`, `DB_PASS_JOBS`, `DB_PASS_AI` to the node's `.env` first (`init` refuses real mode until they differ), then the 10-pair pilot ($2 cap). Steps 2 and 5 passing live with a real AI call passes stage 2.
6. Slice C (10, 17, 18, P1 to P5) follows the same pattern.

Open stage 1 lines and who closes them: 4 (contract script: test), 5 (AI contract script: test), 8 (cold read of `DONE.md` and the flow sheets: reviewer), 9 (number-check script: test).

Left open on purpose: architecture still lists security row 29 under "Known and accepted" (overruled; the database has the filter). At 40% usage stop and leave this file current (`usage-check.ps1 -Max 40`).

## Conflicts

Open: 0. Settled: 2 (free text in events; one mock message box per browser session). See `conflicts.md`.

## Parked

Nothing by the orchestrator. Test data check 1 shows parked in the check output; its role explains it in its report.
