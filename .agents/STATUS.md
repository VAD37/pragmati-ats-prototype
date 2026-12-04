# Status

Updated: 4 Dec 2026, by the orchestrator. Round: 002, wave 1 running.

## Now

Speed mode (owner, 4 Dec): the role loop is plan then build, stage 1 got one round, and the build started beside its open lines. See the last rows of `decisions.md`.

Stage: 1 and 2 overlap. Stage 1 exit lines true: 3 of 9 (lines 2, 3, 7). Stage 2 exit lines true: 0 of 3.

Round 001 is done. On file and pushed: the 23 criteria, the selection sheet and 3 flow sheets (`docs/product/`); the system map, tables, security design, routes, events, mocks and decision notes 001 to 008 (`docs/architecture/`, `docs/decisions/`); the AI contract with a measured spike (`docs/ai/`, `evals/`); the check command (`node tests/checks/run.mjs`). Check output: `runs/001-contract/checks.md`.

Round 002, wave 1, is running (`runs/002-skeleton-and-slice-a/plan.md`): platform (compose, image, `app/` core, deploy), data (`db/`), UI (`web/`), security (attack on paper), product (criteria fixes, messages). Test data from round 001 is still writing `fixtures/`.

Must steps passing for both clients: 0 of 23. Slices tagged: 0 of 3. Regressions: 0. Findings no check caught: 0. Inbox items open: 0. Must steps parked: 0. Conflicts settled: 1. AI spend: $0.0074 of $10. Usage: 17%, pause at 30%.

Push and deploy work: a pushed commit is live in about a minute (`node scripts/deploy-check.mjs`). The live site still shows the placeholder page until the platform agent's first push.

## Scoreboard

From `node tests/checks/run.mjs`, 4 Dec, after round 001. A check with no script counts as a fail, so most fails mean "no script yet".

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

Totals: 136 checks, 3 pass, 132 fail, 1 parked.

## Next

A new orchestrator picks up here.

1. If wave 1 reports are missing from `runs/002-skeleton-and-slice-a/` (`platform-report.md`, `data-report.md`, `ui-report.md`, `security-report.md`, `product-report.md`), start that role again from its brief in the same folder. `runs/001-contract/test-data-report.md` missing: start test data again from its brief.
2. Commit and push each finished role's folders by path. Check the deploy with `node scripts/deploy-check.mjs --path /api/health`.
3. Join the pieces: `init` loads `db/`, the proxy serves `web/dist`, the site answers on the node. Fix what breaks before new work.
4. Wave 2, from `runs/002-skeleton-and-slice-a/plan.md`: backend (slice A routes and work kinds: steps 1 to 9 and 11), AI (`app/ai/`, then the 10-pair golden-set pilot), test (story scripts for slice A; point stage script 1-1 at `fixtures/scenarios.md`; add architecture checks 8 to 14 to the guards list), architecture (close the holes in `security-report.md`), user tester (cold walk of slice A).
5. When steps 2 and 5 pass on the live site with a real AI call, stage 2 is passed. When slice A passes with a cold walk and the screen gate, tag `slice-ok-A-1`.

Open stage 1 lines and who closes them: 1 (scenarios: test data), 4 (contract script: test), 5 (AI contract script: test), 6 (attack on file: security, then architecture), 8 (cold read of `DONE.md` and the flow sheets: reviewer), 9 (number-check script: test).

## Conflicts

Open: 0. Settled: 1 (free text in events). See `conflicts.md`.

## Parked

Nothing by the orchestrator. Test data check 1 shows parked in the check output; its role explains it in its report.
