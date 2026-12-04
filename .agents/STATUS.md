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

Running when this was written:
- Gates 1 and 2 on the core pass (Sonnet; result in `core-gates.md`).
- Gate 3 on the server side (Fable; result in `gate3-server.md`): backend, AI and core together.
- UI (`ui3-brief.md`): sign-in as two client cards (pushed, a8d1e96), then seven owner items (CV read in the page, editable job, tags by search, bell, same-name CVs, themes, Vietnamese and English: 4e09e2a, ea15f86 pushed), then the switch to the core's new field names. Report due in `ui3-report.md`.

Owner feedback (`owner-feedback.md`): 25 items; the owner emptied `docs/feedbacks.md` on 4 Dec and kept the lines in `docs/_old_feedback`. Rows 1, 3, 5, 8, 9, 10, 11, 12 have a build behind them and wait for their gates; rows 13 to 20 are in the UI wave; open with nothing built: 4 (Settings that edit), 16 (old CVs), 21 to 25 (reuse of held CVs, real volumes, 25 real CVs, 1,000 Silico CVs, import from sources).

Owner rules added 4 Dec: the Week 2 pictures are the core vision (`.agents/docs/architecture/vision.md`); the core is general, client behaviour only in modules and settings (`platform-core.md`, default 70); three cold gates on every report (`checks/gates.md`); every agent reads `docs/feedbacks.md` at each step; one recruiter per client, no personas, no admin split, no "demo" wording; scripts in TypeScript, uv with a lock, lint, types, tests, CI. Agent-written docs live in `.agents/docs/`; `docs/` is the owner's only. Shared tree: never stash; commit with explicit paths (guide, section 5).

Must steps passing for both clients: 0 of 23 (no story script yet). Slices tagged: 0 of 3. Regressions: 0. Inbox items open: 0. Conflicts settled: 2. AI spend: $0.0074 of $10. Usage: 30%, pause at 40% (owner, 4 Dec). Check command: 147 checks, 13 pass.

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

1. Read `core-gates.md` and `gate3-server.md` if they exist; if not, run those gates again (prompts: the shape of `checks/gates.md`; gate 3 on Fable). Send "fix now" items to one server agent (data and backend roles together, as `core-brief.md` did), with backend gate 1 items 3 and 5 to 12.
2. If `ui3-report.md` is missing, start the UI role again from `ui3-brief.md` plus "Differences for the UI owner" in `core-report.md`. Then gates 1 and 2 (Sonnet) and gate 3 (Fable) on the UI.
3. Then, in this order, while usage allows: Settings that edit (default 63; server routes and screen); the rows for the product owner in `core-report.md` ("For the product owner": codes with no row in `messages.md`); typed shapes (`app/core/contracts.py`, generated TypeScript types; stack review steps 6 to 13); the outbox with listeners and notifications (slice B, default 73); feedback rows 16 and 21 to 25; test data owner: `fixtures/cvs/lib/seed.mjs` still writes the old unit and user lists; a cold user-tester walk of slice A on the live site; the story scripts for steps 1 to 9 and 11; tag `slice-ok-A-1`.
4. Real AI: only after the mock path passes. Add `DB_PASS_APP`, `DB_PASS_JOBS`, `DB_PASS_AI` to the node's `.env` first (`init` refuses real mode until they differ), then the 10-pair pilot ($2 cap). Steps 2 and 5 passing live with a real AI call passes stage 2.
5. Slices B (steps 12 to 16) and C (10, 17, 18, P1 to P5) follow the same pattern.

Open stage 1 lines and who closes them: 4 (contract script: test), 5 (AI contract script: test), 8 (cold read of `DONE.md` and the flow sheets: reviewer), 9 (number-check script: test).

Left open on purpose: architecture still lists security row 29 under "Known and accepted" (overruled; the database has the filter). At 40% usage stop and leave this file current (`usage-check.ps1 -Max 40`).

## Conflicts

Open: 0. Settled: 2 (free text in events; one mock message box per browser session). See `conflicts.md`.

## Parked

Nothing by the orchestrator. Test data check 1 shows parked in the check output; its role explains it in its report.
