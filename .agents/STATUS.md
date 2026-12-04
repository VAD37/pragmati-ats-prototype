# Status

Updated: 4 Dec 2026, about 22:00, by the orchestrator. Round: 003 (`runs/003-build-all/plan.md`): build wave done, gates 1 and 3 in, fix wave landed, gate 2 and the AI pilot running.

## Now

Mode (owner, 4 Dec): build everything left today, all builders at once on Sonnet, gates after the wave (Sonnet for gates 1 and 2, Opus for gate 3). The usage pause line is lifted for this run (global 90% holds). Builders write in caveman mode (rule 11 of the plan). No generated PDF in git.

**The owner's Focus (unsaved lines in `docs/guide.md`, ranks first):** "Finish fixing workflows from assignment 6: SI F4+F5, CB F4+F3: can upload CV; there is log; there is telemetry to check AI agents run; CV can score by AI." Fixes and proof go to those first; sharing by link stays as built (decision row of 4 Dec).

Gates on the wave (all in `runs/003-build-all/`):
- Gate 1 (`gate1.md`): FAIL on checks 1 to 5. Core rule itself holds (no client name or branch in the core; modules 3.7% of the Python code). Fails: HCM refused instead of asking; LinkedIn capped at 25; module words hard-coded in the web; 17 unlogged limits.
- Gate 3 server (`gate3-server.md`): FAIL, 3 fix-now: a guest could take the api down with 20 link opens at once; any user could switch identity hiding off; an invented consent time. The 4 fix-now items of round 002 hold.
- Gate 3 screens (`gate3-web.md`): FAIL, 2 fix-now: a template edit moved it to another unit on the real server; module words hard-coded. The 3 fix-now items of round 002 hold; the reviewer page leaks nothing; no CV download anywhere.

Fix wave, by the builders' own reports, **not yet re-gated**:
- `server-fix-2` (`server-fix-2-report.md`; 87fdd32, a4d6800, ed37ba1): all 13 items plus a deadlock between closing a run and an upload in flight (it broke the plain client's seed on live). 381 SQL tests on a clean clone. Still running on five shape needs from the screens.
- `wire` (`wire-report.md`): every new screen walked on the real server for three clients, light and dark, both languages: sharing walk 528 ok local and 488 of 489 live; the rest 291 of 292 local and 296 live. Both gate 3 web fix-now items fixed.
- Live site: bd3071a, seeded for both pilots (Carbon Bank 187 CVs held, Silico 451).

Running now (started about 21:55):
- `stories`: the scripted demo story on the real screens, wired into the check command (877aee8, bd3071a); fails go to `issues.md`.
- `wire-2`: the screens after the server's changes (consent not stated, held people, limits), the story's screen fails.
- Gate 2 (Sonnet): reruns the claims of all ten reports on its own stack at a pinned commit -> `gate2.md`.
- `ai-pilot`: preconditions, then the first real run: 10 pairs on `claude-haiku-5-5`, at most $0.50, through the product's own path; telemetry proof -> `ai-pilot-report.md`.

Then: fix what gate 2 and the story leave open; tags `slice-ok-*` when the story passes on live from a clean reset; `owner-feedback.md` rows 26 to 37 get their proof lines.

Owner feedback (`owner-feedback.md`): 37 rows; rows 26 to 37 (4 Dec evening: visible modules, the core alone, low-hardware look, HCM asks, whole log entries, upload by hand, fewer clicks, CV preview with no download, shortlists pending, 4 GB) are in the build now. `DONE.md` defaults 83 to 92 hold them.

Must steps passing for both clients: 0 of 23 (no story script yet). Slices tagged: 0 of 3. Inbox items open: 4. AI spend: $0.0152 of $10 (first real run: 10 pairs, 10 of 10 same band, local stack; live stays on mock). Usage: 53% at 21:55.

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
