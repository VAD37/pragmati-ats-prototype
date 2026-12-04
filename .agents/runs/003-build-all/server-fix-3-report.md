# server-fix-3 report (round 003)

Builder `server-fix-3`. Own stack `sfix3` (port 8096). Commits: 93f34fb, 7c87750, d57fc5f (mask), 5621b4a (jobs), 8526acb (numbers, spend), aaf77c4, d51864f (seed), 81458b4 (schema, scoring, erase test), 23e8b86 (api memory). The schema changed (`job_nice_half`): after the deploy, `node scripts/seed-demo.mjs https://pragmati-demo.vad37.com` until it exits 0.

| Row | Item | Result | Test | Commit |
|---|---|---|---|---|
| 31 | employer leak | fixed | `tests/unit/test_mask.py` (employers after a dash, after "at", on a dated line, repeated; job titles with Software or Solutions stay) | 93f34fb, 7c87750, d57fc5f |
| 36 | erase | erase was right; the rows left were Northwind's copies of the same fixture people | `db/tests/86_fix3.sql` (a namesake of another client stays, own rows 0), `db/tests/40_erase.sql` (every table 0) | aaf77c4, d51864f, 81458b4 |
| 35 | third client job | fixed | `tests/api/plain-client.mjs` (no band: lowest rank of its ladder; bad code still 422) | 5621b4a |
| 33, 38 | api memory | fixed, not re-proven live | `tests/unit/test_memory_reading.py`; stress below | 23e8b86 |
| 28 | AI check page | LEFT | | |
| 30 | seed fence | fixed in seed; step 11 still fails on a test bound | `scripts/seed-demo.mjs` fence line; `step11-access.mjs` | aaf77c4 |
| 34 | screening time | fixed | `tests/api/step18-ops-numbers.mjs` (recount from the run's events) | 8526acb |
| 37 | Operations and cost page | fixed (names), story compares other fields | `tests/api/step65-ai-telemetry.mjs` | 8526acb |
| - | `job_nice_half` for the AI role | fixed | `db/tests/86_fix3.sql` | 81458b4 |

## Choices made

- Mask: an employer is found by where it stands. After a dash behind a job title, only in a dated entry (this line or one next to it holds a date range). After "at" or "@". First on a line that carries a year. The name is then hidden on every other line of that CV (`mask.v3`). A job title with an employer word ("Senior Software Engineer", "AWS Certified Solutions Architect") is no longer taken for an employer (was the "[EMPLOYER]" inside titles on the library cards). All 281 CVs of the local stack: 0 of the 18 fixture employers left; 0 false names except the Vietnamese bank names the old list already took.
- Row 35: the lowest rank of the client's own ladder when nothing names a band (no module, no form field, no saved job). The same rule the saved-job route already used. The form has no field to choose a band: screens.
- Row 36: no code of the erase operation was wrong. Cause: seed-demo gave Northwind (Silico's fixture files) the same 20 people as Silico. Northwind now takes other people (end of the list, never the `data` role the API tests upload as new). Story step 17's scan is database wide (all clients): a Northwind run of the same fixture files on the same site brings the rows back.
- Row 30: seed-demo keeps Rachel Whitfield to `pod_us_core` through `PUT /api/persons/{id}/units` after the shortlist story, and leaves her out of that story (the placed-person module would move her to the job's pod). Local: EU recruiter finds 0 rows. `step11-access.mjs` already covers every route (name, CV id, person id, reopen): no route leaked.
- Memory: cause was two things. (a) The real memory of the two workers grows: glibc keeps an arena per thread and the thread pool had 40 threads. Now 2 arenas, trim and mmap threshold 128 KiB, 8 threads (`API_THREADS`), a worker starts again after 20,000 requests (`API_MAX_REQUESTS`). (b) The Operations reading was `memory.current`, which counts file cache (the upload spool): now minus `inactive_file`, as `docker stats` does. Measured on `sfix3`, 12 clients at once, CV pages, lists, home, ops: before 212 -> 284 MB anon after 2,100 requests and rising (workers 109 and 147 MB); after 166 -> 204 MB and level at 5,000 requests (workers 88 and 94 MB). After the load of item 4 (50 pool CVs, 60 CV pages x 3 routes) `docker stats` read 207 MiB before the change. No limit raised.
- Spend: `own_usd` and `outside_product_usd` come from one function (`app/core/ops/budget.py spend`) for `/api/ops` `ai` and `/api/cost`. `/api/ops` `ai.cost_usd` stays (same value as `own_usd`).

## Left, with what blocks

- Row 28 (AI check page): nothing in the product writes `keep.golden_pairs` or a client's round (no route, only `evals/run.py --store` with no client, and `keep.eval_runs` has no `client_id`). Needs: a work kind in the AI part that stores the pairs and a round in mock mode, a route to start it, a `client_id` and row filter on `keep.eval_runs`. Not started.
- Operations "Read" shows `last_run.ok` (run items that ended ok). I did not reproduce the 0 seen live; the story compares it with the `cv.read` events.
- `/api/ai/calls` totals 116 against `/api/ops` 673: cause found and fixed. The list shows only runs of units the caller is in; Operations counted every call of the client. Operations call counts now use the same visibility (`budget.spend`); money stays the client's whole spend (the limit is held against it). `step65-ai-telemetry.mjs` line `ops calls ... are the ... calls made in the list` failed before, passes now. Numbers "0.0 days for a 4-second run": the screen picks the unit (stored value stays). Not done.

## Story lines that compare the wrong thing (not edited)

- `tests/story/sp2.ts`: `ok('AI cost on the operations page equals the cost page', Math.abs(ops.ai.cost_usd - cost.spent_usd) < 1e-6 ...)`. `cost.spent_usd` is the whole site's spend against the one budget; `ops.ai.cost_usd` is this client's own. Compare `ops.ai.own_usd` with `cost.own_usd`.
- `tests/story/s11.ts`: `ok('each blocked search left one blocked-access event', added >= 2 && added <= searches ...)`. Each blocked search is made twice (the page and the step's own `c.api` call), so 2 blocked searches leave 4 events; the bound is 3.
- `tests/story/s17.ts` `scan`: counts every client's rows (see row 36).

## Differences for the screens

- `/api/cost` and `/api/ops` `ai` now carry `own_usd` and `outside_product_usd`: show the same two lines on both pages.
- A job made with no band takes the lowest rank: the job form may offer the ladder (`client.job_pay_bands` is not in the session yet; `GET /api/session` has the client's ranks only through `user.pay_top`).
- Numbers panel: pick the unit by size (seconds for a run of a few seconds).

## Proof

- `sh db/tests/run.sh sfix3-dbtest`: `== 396 pass, 0 fail`.
- `uv run pytest -p no:warnings`: all pass (13 files plus `test_memory_reading.py`).
- `node tests/checks/health.ts`: no FAIL row on the tree at 23e8b86.
- `node tests/api/run-all.mjs http://localhost:8096` after clean reset and seed: 34 of 37 passed; the 3 that failed (plain-client, step04-identity, step65) were fixed after that run (seed keeps the `data` role free, test names mask.v3, ops call counts by visibility) and each passes alone on the same stack: `PASS plain client`, `PASS step 4 identity hidden`, `PASS step 65 AI telemetry`. A second full run is not done.
- Live: healthy on 499b626 (`/api/health` ok, schema built); `node scripts/seed-demo.mjs https://pragmati-demo.vad37.com` exit 0 (`seed-demo: ok ... in 39 s`). A later push by another role that changes the schema wipes live again: reseed.
- Story steps on `sfix3` (not a pass): steps 12, 17, P2 fail with "no story job: run step 1 first" and P3 with "set STORY_SQL_CMD": a single step needs the steps before it in the same run, so a clean pass needs the whole story run (not done: time). Step 8 still fails on the AI check page (row 28, left). Northwind step 2 failed on the LinkedIn import row timeout, step 4 follows from it (not looked at).
