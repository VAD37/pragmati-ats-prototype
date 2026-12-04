# Status

Updated: 4 Dec 2026, about 18:20, by the orchestrator. Round: 003 (`runs/003-build-all/plan.md`), build wave running.

## Now

Mode (owner, 4 Dec): build everything left today, all builders at once on Sonnet, gates after the wave (Sonnet for gates 1 and 2, Opus for gate 3). The usage pause line is lifted for this run (global 90% holds). Builders write in caveman mode (rule 11 of the plan). No generated PDF in git.

Round 002 is closed on the build side: slice A (steps 1 to 9, 11) reproduced live; the general core reproduced; the gate 3 fix-now items of the server (4) and of the screens (3) are fixed by their own reports (`server-fix-report.md`, `ui4-report.md`) and **not yet re-gated**.

Round 003 build wave: **all eight builders handed back** (about 18:40). Their reports are in `runs/003-build-all/` (`server-b`, `server-c`, `server-m`, `ui-b`, `ui-c`, `ui-m`, `data-volume`, `tooling`). By their own tests, none gated yet:
- Server: steps 10, 12 to 18, P1 to P3, P5; several modules per client and `GET /api/modules`; the HCM module asks (409 `confirm_needed`); `client.ui` for the low-hardware look; Settings that edit; import modules (LinkedIn, sample CVs); CV file route off unless `cv_download`; the plain client Northwind runs the core alone. Numbers reported: 365 SQL tests, 28 of 28 API tests on a clean tree.
- Screens: all of the above have screens; sharing screens (steps 12 to 16) were checked **in fake mode only**; the settings and admin screens on a local real stack; none on the live site.
- Data: volumes (Carbon Bank 210, Silico 130, a 1,000-CV set, pool of 650 made on demand, no generated PDF in git); 1,000 at once on the local stack: accepted in 42 s, finished in 531 s, slowest page 584 ms.
- Tooling: the hook judges only the commit; the pool is made inside the image build (56 s on the Pi).

CI is green on `main` from a43faec on; `live` moved (d786240 at 18:40) and the Pi is rebuilding; the site still served 2bb2985 at 18:45. After it lands: `node scripts/seed-demo.mjs https://pragmati-demo.vad37.com` (live data is wiped by the schema change).

Running now (started 18:40):
- Gate 1 on the whole wave (Sonnet) -> `runs/003-build-all/gate1.md`.
- Gate 3 on the server and gate 3 on the screens (Opus) -> `gate3-server.md`, `gate3-web.md`. They also re-test the 7 fix-now items of round 002.
- `wire` (Sonnet): every new screen against the real server for the three clients, walk scripts, small leftovers -> `wire-report.md`.
- `stories` (Sonnet): the scripted demo story through the screens, wired into the check command so must steps are counted -> `stories-report.md`, fails to `issues.md`.
- Gate 2 (reproduce the reports on the live site) starts when the site is deployed and seeded.

Then: fix agents for the gate fails; tag `slice-ok-A-1` and on; the real 10-pair AI pilot after the mock path passes.

Owner feedback (`owner-feedback.md`): 37 rows; rows 26 to 37 (4 Dec evening: visible modules, the core alone, low-hardware look, HCM asks, whole log entries, upload by hand, fewer clicks, CV preview with no download, shortlists pending, 4 GB) are in the build now. `DONE.md` defaults 83 to 92 hold them.

Must steps passing for both clients: 0 of 23 (no story script yet). Slices tagged: 0 of 3. Inbox items open: 3. AI spend: $0.0074 of $10 (mock only). Usage: 48% at 18:00.

A push reaches the site about 10 minutes after CI is green (`node scripts/deploy-check.ts --path /api/health`, from PowerShell); docs-only commits do not rebuild.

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
