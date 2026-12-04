# stories report, round 003

Test owner `stories`. Story run: `node tests/story/run.ts <base URL> [--client carbon|silico|northwind] [--step 7 | 3-9 | 12,13,P1]`. It runs one function per must step (1 to 18, P1 to P5) in headless Chromium, as each client's sign-in user, on the real screens. Rows go to `.agents/local/stories/results.json`; `tests/checks/steps/<id>.ts` reads them (a step passes when its newest Carbon and Silico rows both pass), so the check command counts the 23 from this run, no second counting. Docs: `tests/story/CLAUDE.md`, `tests/checks/CLAUDE.md`, `tests/checks/steps/CLAUDE.md`, `tests/CLAUDE.md`.

## Count

- Must steps passing for both clients, local stack (commit a9cad9f, mock AI, clean reset and seed per client): **15 of 23**.
- Must steps passing for both clients, live (a34d92e, one reset and seed before the last pass): **12 of 23**. Live is a newer build than local: it holds the fixes of e69dba8 (split, note on a CV, dialogs), so step 3 passes there.

Local numbers come from the last clean-reset runs of each client (Carbon, Silico, Northwind; Carbon P4 rerun alone after a test fix). No full rerun was made after the wrap-up call (a full run takes about 45 minutes). The CI for the story commits is on `main`. The video was recorded and is complete.

## Steps by client (PASS / FAIL / SKIP; `-` not run)

| Step | Carbon local | Carbon live | Silico local | Silico live | Northwind local |
|---|---|---|---|---|---|
| 1 | PASS | PASS | PASS | PASS | FAIL |
| 2 | PASS | PASS | PASS | PASS | FAIL |
| 3 | FAIL | PASS | FAIL | PASS | FAIL |
| 4 | PASS | PASS | PASS | PASS | FAIL |
| 5 | PASS | PASS | PASS | PASS | FAIL |
| 6 | PASS | PASS | PASS | FAIL | FAIL |
| 7 | PASS | PASS | PASS | FAIL | FAIL |
| 8 | FAIL | FAIL | FAIL | FAIL | FAIL |
| 9 | PASS | PASS | PASS | PASS | FAIL |
| 10 | FAIL | FAIL | FAIL | FAIL | FAIL |
| 11 | PASS | PASS | FAIL | FAIL | SKIP |
| 12 | PASS | PASS | FAIL | FAIL | FAIL |
| 13 | PASS | PASS | PASS | PASS | FAIL |
| 14 | PASS | PASS | PASS | PASS | FAIL |
| 15 | PASS | PASS | PASS | PASS | FAIL |
| 16 | PASS | PASS | PASS | PASS | FAIL |
| 17 | PASS | PASS | FAIL | FAIL | FAIL |
| 18 | PASS | PASS | PASS | PASS | PASS |
| P1 | PASS | PASS | PASS | FAIL | FAIL |
| P2 | FAIL | FAIL | FAIL | FAIL | FAIL |
| P3 | PASS | PASS | FAIL | PASS | FAIL |
| P4 | PASS | SKIP | PASS | SKIP | SKIP |
| P5 | PASS | FAIL | PASS | - | FAIL |

Northwind runs the steps that need no module. It cannot make a job (issue 35), so everything after step 1 fails or skips there. P5 live: the reset command ran, the seed command inside the step failed, I seeded by hand once (seed ran 2 times in all on live, the first did not finish). P4 live: skipped by rule (the volume set is never uploaded to live).

## Failing steps, one line each

- 3 (Carbon, Silico, local): no screen splits a wrong merge. Fixed on live by e69dba8.
- 8 (both): AI check says "No check has run yet": no golden set or round stored.
- 10 (both): the job page has no tag or note control (CV menu note fixed in e69dba8).
- 11 (Silico): the EU recruiter finds the US-fenced Rachel Whitfield: the seed puts her on an EU job.
- 12 (Silico): the anonymous shared view quotes the employer ("Frontend Developer - LoomPay").
- 17 (Silico): local, the erase receipt is taller than the window; live, erase leaves cv_text, persons, shared_views rows.
- P2 (both): the api part runs at its memory limit (319 of 320 MiB live, OOM-killed once locally); live, the cost on Operations is 0 against $0.0152 on the cost page.
- P3 (Silico, local): measured screening time 0.0016 days shown, 0.00062 recomputed from events.
- 6 and 7 (Silico, live): 502 from the tunnel while the api sat at its memory limit.
- P5 (live): not completed, see above.

Rows with screenshots and owners: `.agents/issues.md`, issues 27 to 39.

## Fixed in the runner on the way (test side, no product code touched)

Steps 5, 7, 9 wait for slow screens; step 14 and 15 wait out "Too many tries just now"; pod wall (16) asks for the CV, not the name; a failed step signs in again so a dialog cannot cascade; P4 waits for every failed file name.

## Commits

877aee8, bd3071a, daacc74, 65b6786, 078cc72 and the last one of this report (tests only). CI green on the first. Health PASS before each.

## Recording

`.agents/local/stories/video-carbon/presenter-walk-carbon.webm`: 160 s, Carbon Bank, local stack, made by `node tests/story/present.ts <base URL> --client carbon`. The owner decides where it goes (not put in `docs/demo/`).

## What is left

- A clean local rerun on the current build (local runs a9cad9f; live is newer). Rows 27, 29, 32 should then close.
- Northwind needs the pay band fixed before its steps mean anything.
- Silico live steps 6 and 7 need a rerun once the api part has more memory.
- Live P5 needs one more reset and seed to finish, only when the owner allows another seed.
- Observed once: `POST /api/guest/open` answered 502 (1 of about 4,500 requests), and the local api container was OOM-killed once during the 300-CV upload.
