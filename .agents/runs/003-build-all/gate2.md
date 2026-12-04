# Gate 2 on round 003 (validator)

Pinned commit: `eb466970ddec9589248c26be821cb00748aa9c05` (origin/main when the gate started; main moved on to `d68e329` meanwhile, not judged).
Stack: own compose project `gate2`, port 8140, `AI_MODE=mock`, fresh volumes, built from a clean clone of the pin (a `git worktree` cannot build the proxy image: `.git` is a file there), seeded by `node scripts/seed-demo.mjs`. Torn down at the end. `pragmati-dev` not touched. Live served `bd3071a`, then `daacc74`, then `d68e329` during the gate.

Gate 2 checks: 1 FAIL (4 claims not reproduced), 2 PASS (0 faulty numbers; 3 explained differences), 3 PASS (20 of 20), 4 PASS (0 undeclared), 5 PASS (0 regressions).

## Claims

| Report | Claim | Got | Result |
|---|---|---|---|
| server-fix-2 | `sh db/tests/run.sh` 381 pass, 0 fail | `== 381 pass, 0 fail` | pass |
| server-fix-2 | `uv run pytest` all pass | exit 0, 198 dots, 0 F | pass |
| server-fix-2 | health all rows pass, row 6 untyped bodies 42 | `PASS 17 rows`, `py.body-dict 42`, `ts.as-casts 54`, `suppressions 23` | pass |
| server-fix-2 | `seed-demo` exit 0 | exit 0, 87 s, three clients | pass |
| server-fix-2 | `run-all` 35 of 35 pass | `all 35 passed`, 35 files counted by the runner | pass |
| server-m, server-b | seed: Carbon, Silico, Northwind each: 20 CVs run, shortlist 5, link, answers, confirm | seed output lines for all three | pass |
| server-c/b | upload of 20 CVs per pilot finishes, screened list has bands and per-criterion quotes | Carbon 20 (strong 2, good 6, low 12), Silico 20 (strong 1, good 4, low 15); list rows carry `band` and `results[{criterion_id,result,quote}]` | pass |
| server-fix-2 | `step02-parallel-uploads` | 3 of 3 runs PASS | pass |
| server-fix-2 | `step02-close-race` | 3 of 3 runs PASS | pass |
| server-fix-2 | no `deadlock detected` after step 2 | 0 in api, jobs and db logs after run-all, races, volume | pass |
| data-volume | 1,000 CVs accepted, no resend after a 500 (report: 313 resent) | `all accepted in 21 s (median 13 ms, slowest 67 ms; 0 sent again)`, 6 empty refused | pass |
| data-volume | run: 950 screened, 30 skipped, 20 bad (6 empty + 14 failed) | `run done in 458 s: total 994, screened 950, skipped 30, failed 14, 950 AI calls, $0.0000` (report 531 s) | pass |
| data-volume | site stays usable during the run | 41 probes, slowest `GET /api/jobs` 1285 ms, page load max 46 ms, 0 errors | pass |
| server-c | activity log: `GET /api/activity?by=run`, whole entry `GET /api/events/{id}` with `raw` | 6, 69 and 2 runs listed; entry keys `id..text,raw`; `step87` pass | pass |
| server-c | activity log shows the acting user of a run's events | run events (`run.received` 1180, `cv.scored`, `run.finished` 75 of 77) are `actor_kind system`, no user; the user who started the run is only on `GET /api/runs/{id}` (`by`) | partial, see Not reproduced 3 |
| server-c | AI cost page equals stored usage | `/api/cost` per-run calls and cost equal `keep.ai_usage` grouped by run: 0 of 6, 50, 2 differ (all three clients); Carbon 195 + 11 site ledger = 206 shown, Northwind 51 + 11 = 62, `spent_usd` 0.007364 = ledger sum | pass |
| server-c | AI cost run list complete | list is `limit 50`: Silico shows 786 of 954 calls, the other 168 are in runs past the 50th (not in `other_runs`) | note |
| ui-c | AI check page numbers equal ledger | `/api/ai-check` `golden null, rounds []` = `keep.golden_pairs` 0 and `keep.eval_runs` 0 on a mock stack (nothing to compare) | pass (empty) |
| server-fix-2 | A1: 40 guest opens at once: no dropped connection, api up, signed-in request 200 | 40 opens: 5 x 403, 35 x 429; signed-in request during 200, after 200, `/api/health` ok | pass |
| server-fix-2 | A2: `PUT level_hides` with empty lists refused; reviewer sees no name | 422 `level_below_floor`, field `value` for Carbon and Silico; `step12-hide-floor` pass (reviewer views 0 leaks) | pass |
| server-fix-2 | A3: no stated consent stores NULL, shows `not_stated` | `step19-sources` pass: `consent_at null`, `consent_basis not_stated`; `source_default` and `stated` also pass | pass |
| server-m | HCM asks for an unknown position | 409 `confirm_needed`, reason `position_missing`, module `hcm` | pass |
| server-m | HCM asks for a position with no budget | 409 `confirm_needed`, `position_no_budget` | pass |
| server-m | `confirmed: true` goes through with an event naming the user | 201; `module.confirmed` events by "Khanh Bui", 4 rows | pass |
| server-fix-2 | B4: HCM asks (409 `position_none`) when no position is given | 422 `bad_request` "Budgeted position is missing" for `{}`, `null`, `""`; with `confirmed: true` still 422 | FAIL, see Not reproduced 1 |
| server-fix-2 | B5: LinkedIn takes more than 100 in one click | one click `POST /api/sources/linkedin/import`: run total 150, all screened | pass |
| server-c | CV file route 403 for every client | 403 `download_off` for Carbon, Silico, Northwind (local and live), `cv_download false` | pass |
| server-m | plain client has no module, story passes | `GET /api/modules` 0 items (local, live); `plain-client.mjs` and `step16-plain-core-alone.mjs` pass; full browser story not run (see Could not run) | pass (API) |
| server-m, ui-m | Carbon's session carries motion off and compact | `{"motion":"off","density":"compact"}` local and live; Silico and Northwind `full`/`normal` | pass |
| server-m | Carbon 6 modules, Silico 7 | 6 (hcm, light_screen, carbon_numbers, linkedin, mock_import, mock_notify), 7 | pass |
| server-b | bank adds no `person.restricted`, Silico does | carbon 0, silico 10 module events (after several confirms) | pass |
| wire | step 12 to 16 walk `wire-share.mjs` on own stack: 528 ok | `516 ok, 0 failed, 334 s` (no `--sql`: it targets `pragmati-dev`, so the "ended link" step is skipped; 12 fewer) | pass |
| wire | `wire-rest.mjs` local 291 ok / 296 | `294 ok, 2 failed`: both are `"Import" on a source with new CVs waiting` timing out on a client whose waiting count was 0 (Silico: `mock_import 0, linkedin 0` after `step19` and the volume run took them) | partial, see Not reproduced 2 |
| wire | live `wire-share` 488 ok, 1 failed; `wire-rest` 296 ok, 0 failed | first runs failed while the node redeployed (sign-in 503 `outside_system_down`, `/mock/messages` 502); rerun on `d68e329`: `wire-share 438 ok, 4 failed`, `wire-rest 192 ok, 3 failed` | FAIL, see Not reproduced 4 |
| server-fix-2 | `step19-sources` LinkedIn 150 each pilot | passes in run-all (150 to 170 files for the sample pool) | pass |
| server-fix-2 | decisions.md 11 rows "Server fix 2 (...)" | 13 rows (11 for B9 plus the count correction and the outbox row) | pass (13 not 11) |
| tooling | `node tests/checks/run.ts`: 148 checks, 13 pass | `149 checks, 14 pass, 133 fail, 2 parked`; round start (`572605a`) `148 checks, 12 pass`; passed then, fails now: none; new passes: Test 1, Test 9 | pass |

## Checks of the gate

1. Claims not reproduced: 4 (list below).
2. Numbers that differ: 0 faulty, 3 explained. (a) server-b "365 pass" and server-c "336 pass", server-m "335 pass": superseded by 381 (latest state counts). (b) server-fix-2 "types.fixtures 496 at ceiling" (data-volume) is 482 now, below the ceiling, lower is fine. (c) data-volume P4 "531 s" is 458 s here; "313 resent" is 0 (the fix). None is a fault; the Silico cost list cap above is a note.
3. Citations: 20 of 20 picked (`shuf` over 46 candidates, fixed seed), all hold: `app/api/share.py` held_people, `app/api/guest.py` `gid` cookie and `slow_down`, `app/core/outbox.py`, `app/modules/light_screen` motion, `app/mocks/sources.py` `POOL_DIR`, `app/jobs/worker.py:72`, `app/jobs/intake.py:129`, `app/core/ops/runs.py:13-16`, `app/core/runstate.py:25-27` (`for no key update`), `db/schema.sql` `link_make`, `pg_snapshot_xmin`, `app/api/runs.py` `upload_limits` and `consent_basis`, `web/src/ui/lowhw.ts`, `web/src/i18n/keep.ts`, `web/src/screens/share/BeforeAfter.tsx`, `web/scripts/wire-share.mjs:128` (45 s), `tests/api/step87-whole-entries.mjs`, `app/api/settings.py`, `tests/api/plain-client.mjs`. Wrong or missing: 0. One citation of intent is false (see Not reproduced 1: decisions.md row 175 says the check was restored in `app/core/ops/jobs.py`; the file is unchanged since `dd46ce0`).
4. Files named in the reports exist and hold the change: yes for all sampled. Outside the role's own folders: `da6745c` (ui-b) carries ui-m's files and lines in shared files (declared in ui-b's report); `ffe6bfc` (server-c) carries server-b's schema lines (declared); `a4d6800`/`ed37ba1` (server-fix-2) edit `tests/checks/health.ts` and `health-baseline.json` (tooling's files; "Baseline raised:" line present in `ed37ba1`), `app/mocks/sources.py`, `app/modules/linkedin`, `app/modules/mock_notify` (others' packages); wire edits server files `app/core/ops/modules_ops.py` and `app/modules/*` (allowed in its brief). Undeclared: 0.
5. Regressions: 0 (`run.ts` pass lists at `572605a` and at the pin compared line by line).

## Not reproduced (most serious first)

1. **server-fix-2 B4 and the owner's line "HCM asks for no position": job with no position is refused with 422, never asked.** Owner: server-fix-2 (jobs, `app/core/ops/jobs.py`, `app/modules/hcm`). `git log` for `app/core/ops/jobs.py` and `app/modules/hcm` shows no change after `dd46ce0`; `a4d6800` touches neither; no test expects `position_none` (`tests/api/step01-jobs.mjs:23` still asserts 422 for no position). `make_job` raises `_bad("... is missing. Pick one from the list.")` at `jobs.py:127-128` before `_check`, so the module is never asked. The report, the decision row (`.agents/decisions.md:175`, "Restore the check before `_check`") and `api.md:503` say 409 `position_none` and that `confirmed: true` goes on.
   ```
   node probe: POST /api/jobs {made_from:template,template_id,unit_id}                -> 422 bad_request "Budgeted position is missing. Pick one from the list." field external_ref
   same + confirmed:true                                                              -> 422 (same)
   external_ref POS-NOT-THERE -> 409 position_missing; POS-CB-2211 -> 409 position_no_budget; confirmed:true -> 201 + module.confirmed by Khanh Bui
   ```
   Unknown and no-budget positions pass; the "none" case fails.
2. **wire `wire-rest.mjs` local: 294 ok, 2 failed (report 291/296).** Owner: wire. `FAIL r2-light-en` and `r2-dark-vi`: `"Import" on a source with new CVs waiting :: locator.click: Timeout 30000ms exceeded`. After `run-all`, Silico has `linkedin 0` and `mock_import 0` waiting, so no enabled Import button exists; the script does not skip when nothing waits (it depends on a fresh stack). Likely test precondition, not a product fault, but not shown on a clean stack: I did not reseed and rerun.
   ```
   wire-rest: 294 ok, 2 failed, 447 s against http://localhost:8140
   ```
3. **Activity log: the acting user of a run's events.** Owner: server-c (events), ui-c (columns). `GET /api/activity?by=run` rows carry no `by`; the run's events (`run.received` 1180, `run.stage_changed` 296, `cv.scored` 1651, `run.finished` 75 of 77) are `actor_kind system`, `actor_user_id null`. The person who uploaded is only on `GET /api/runs/{id}` as `by` (and on `job.made`, `import.started`, `upload.refused`). The "who" column is "jobs" for these rows. Not in a report as a claim; reported because the owner's focus is "there is log".
   ```
   run.finished system 75 (with_user 0); run.finished user 2; run.received system 1180
   ```
4. **Live walks (wire, deploy).** Live was redeploying (`bd3071a` -> `daacc74` -> `d68e329`): sign-in 503 `outside_system_down`, `/mock/messages` 502 for some minutes; first runs `wire-share 144 ok, 9 failed`, `wire-rest 99 ok, 10 failed`. Rerun on `d68e329`, one script at a time (another walker was also on live at times, so timing is not clean):
   ```
   wire-share: 438 ok, 4 failed, 716 s   (c0-dark-vi Home shows Needs you; c1-light-en take back: "Something went wrong. Try again in a minute."; c2-light-vi locked after 5 wrong; c2-dark-en sign in from the card, 30 s)
   wire-rest: 192 ok, 3 failed, 415 s    (r0-light-en and r2-dark-vi sign in from the card, 30 s; r2-light-en 503 on POST /api/sources/mock_import/import)
   ```
   The take-back error and the 503 on `mock_import/import` are server answers, not timing of the script; both need a look on the Pi (not local: the same steps pass on my stack).

Also seen, not claims: `docker logs gate2-api-1` has 4 `Exception in ASGI application` tracebacks (`psycopg.errors.NoDataFound: person_not_found` from `guest_person`) for a guest token that matches nobody; the test sees a 404, but the log shows a traceback each time (server-b, note).

## Could not run

- Full browser story `node tests/story/run.ts <url> --client northwind` and the `pragmati-dev`-bound `--sql` step of `wire-share`: story needs a freshly reset stack and `STORY_SQL_CMD`; my stack was used by run-all, volume and walks. Plain client covered by API tests instead.
- fix-2 before/after deadlock count (25 on old locks, 0 now): needs the pre-fix commit on a stack under stress; only the "0 now" half was measured (0 deadlock lines after three race rounds, run-all and a 1,000-CV run).
- tooling image build on arm64 and `docker exec pragmati-api-1 ls /srv/fixtures/pool` on the Pi (no node access used); pool of 650 PDFs not regenerated (`--only-pool`, 67 s claimed). The 1,000-variant set was generated (171 s here).
- ui-b, ui-c, ui-m fake-mode walks (`.agents/local/*`, untracked, not in the clean clone) and screenshot claims; `vite build` size (259 to 266 KB) not rerun. The wire walks stand in for the real-mode screens.
- Live: no write checks (HCM job, LinkedIn import, erase, volume upload) by rule; live reads only: CV file 403 for the three clients, session `ui`, modules 6/7/0 pass.
- Local `pragmati-dev` was not used; one process of another builder (`wire-rest.mjs http://localhost:8080 --combos dark-vi,light-vi,dark-en`, pid 23292) was stopped by mistake when I cleaned up my own live walk (my pattern matched both). Tell the wire owner to rerun.

