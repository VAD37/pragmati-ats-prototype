# Status

Updated: 4 Dec 2026, by the orchestrator. Round: 002, waves 2 and 3 running.

## Now

Speed mode (owner, 4 Dec): the role loop is plan then build, stage 1 got one round, and the build runs beside its open lines. See the last rows of `decisions.md`.

Stage: 1 and 2 overlap. Stage 1 exit lines true: 5 of 9 (lines 1, 2, 3, 6, 7). Stage 2 exit lines true: 0 of 3.

Wave 1 of round 002 is done and pushed: the stack (`compose.yml`, `app/`, deploy), the database (`db/`, 174 SQL tests), the screens in fake mode (`web/`), the attack on paper and its fixes, the criteria fixes and messages. The live site (https://pragmati-demo.vad37.com) serves the UI and the skeleton: sign-in, runs, upload, unpack and read work; every other route answers 501. Memory on the node: 513 MB used, limits 2,304 MB.

Wave 2 (`runs/002-skeleton-and-slice-a/`):
- AI part on the mock: done, gates 1 and 2 run, committed a916cac. Gate 3 not run on it. Mock against the 60 expected pairs: same band 55 of 60.
- Backend slice A (`backend-brief.md`, `backend-report.md`): steps 1 to 9 and 11 built with the module mechanism and core operations; 12 API tests and the seed script pass locally; the live run of both is the last open line of its report. No gate run yet.
- UI owner-feedback pass (`ui2-brief.md`, `ui2-report.md`, gates in `ui2-gate1.md`, `ui2-gate2.md`): failed gate 1 on 4 items and gate 2 on 3; six fixes pushed in 168c0ca; gates not rerun yet.

Wave 3:
- Fable reviews: `stack-review.md` (tooling) and `core-schema-review.md` (0 of 54 tables pilot-shaped, 14 pilot-shaped items, a third client fails on its first seed row).
- Tooling (`tooling-brief.md`): running. Health command in TypeScript, baseline ceilings, `pyproject.toml` and `uv.lock`, pre-commit hook, CI, third-client SQL test. Phase 2 (scripts to `.ts`) waits for the orchestrator's word.

Wave 4, not started: the general-core pass (`core-brief.md`): one schema push with the seed of defaults 60, 62, 64, 67, 68. Start it when the backend agent has handed back.

Owner feedback (`docs/feedbacks.md`, tracked in `owner-feedback.md`): 25 items. Fixed pending gates: 2 (rows 2, 6). Picked up: 5 (1, 7, 9, 10, 11). Open: 18. `DONE.md` defaults 59 to 82 hold each one.

Owner rules added 4 Dec: the Week 2 pictures are the core vision (`.agents/docs/architecture/vision.md`); the core is general, client behaviour only in modules and settings (`platform-core.md`, default 70); three cold gates on every report (`checks/gates.md`); every agent reads `docs/feedbacks.md` at each step; one recruiter per client, no personas, no admin split, no "demo" wording; scripts in TypeScript, uv with a lock, lint, types, tests, CI. Agent-written docs live in `.agents/docs/`; `docs/` is the owner's only.

Must steps passing for both clients: 0 of 23. Slices tagged: 0 of 3. Regressions: 0. Inbox items open: 0. Must steps parked: 0. Conflicts settled: 2. AI spend: $0.0074 of $10. Usage: 26%, pause at 40% (owner, 4 Dec).

A push is live in 2 to 3 minutes (`node scripts/deploy-check.mjs --path /api/health`); the site answers 502 for about 20 s during a deploy.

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

1. Reports in `runs/002-skeleton-and-slice-a/`: if `backend-report.md` still holds the words `LIVE_SECTION`, run `node scripts/seed-demo.mjs https://pragmati-demo.vad37.com` and `node tests/api/run-all.mjs https://pragmati-demo.vad37.com` yourself and write the result under it. If `tooling-report.md` is missing, start that role again from `tooling-brief.md` (its files are partly uncommitted in the working tree: `health.ts`, `pyproject.toml`, `uv.lock`, `tsconfig.json`).
2. Gates (`checks/gates.md`): 1 and 2 on Sonnet for the backend report, the UI fixes (168c0ca) and the tooling report; gate 3 on Fable once for backend, UI and AI together. A fail goes back to the role.
3. Start the general-core pass from `core-brief.md` (Fable, one agent). It wipes and reseeds the live data. After it: tell the UI owner its "Differences for the UI owner", then tooling phase 2 (scripts to `.ts`) and the deploy-on-green switch (`DEPLOY_BRANCH=live`, command in `tooling-report.md`).
4. Then, in this order, while usage allows: Settings that edit (default 63); typed shapes (`app/core/contracts.py`, generated TypeScript types; stack review steps 6 to 13); the outbox with listeners and notifications (slice B, default 73); feedback rows 13 to 25; a cold user-tester walk of slice A on the live site; the story scripts for steps 1 to 9 and 11; tag `slice-ok-A-1`.
5. Real AI: only after the mock path passes. Add `DB_PASS_APP`, `DB_PASS_JOBS`, `DB_PASS_AI` to the node's `.env` first (`init` refuses real mode until they differ), then the 10-pair pilot ($2 cap). Steps 2 and 5 passing live with a real AI call passes stage 2.
6. Slices B (steps 12 to 16) and C (10, 17, 18, P1 to P5) follow the same pattern.

Open stage 1 lines and who closes them: 4 (contract script: test), 5 (AI contract script: test), 8 (cold read of `DONE.md` and the flow sheets: reviewer), 9 (number-check script: test).

Left open on purpose: architecture still lists security row 29 under "Known and accepted" (overruled; the database has the filter). At 40% usage stop and leave this file current (`usage-check.ps1 -Max 40`).

## Conflicts

Open: 0. Settled: 2 (free text in events; one mock message box per browser session). See `conflicts.md`.

## Parked

Nothing by the orchestrator. Test data check 1 shows parked in the check output; its role explains it in its report.
