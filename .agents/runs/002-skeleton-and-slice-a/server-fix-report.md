# Report: server owner (data and backend), round 002, fix pass after gate 3

Brief: `server-fix-brief.md`. Stopped early on the orchestrator's word (round 003 builders start in this tree). Items 1 to 8, 10, 11 and the coordinator's additions are done. Item 9 is half done. What is left is at the end, one line each.

## Items and commits

| Item | State | Commit | The test that fails without the fix |
|---|---|---|---|
| 1 The mask: any country's phone, the person's own email and phone, one pattern list | done | `9e1c337` | `tests/unit/test_mask.py` (103 tests; on the old code 64 failed, 39 passed) |
| 2 The worker: a work row is claimed 3 times at most, then `worker_died`; ZIP limits at upload | done | `5163ca4` | `db/tests/60_fix_now.sql` queue block; `tests/unit/test_zip_members.py`; `tests/api/step02-upload.mjs` |
| 3 The actor: events name the user | done | `5163ca4` | `db/tests/60_fix_now.sql` actor block; `tests/api/step06-cost.mjs`, `step03-duplicates.mjs` |
| 4 The budget: the AI limit is per client | done | `5163ca4` | `db/tests/60_fix_now.sql` budget block; `tests/api/step06-cost.mjs` |
| 5 Tests that cannot fail: steps 3, 4, 11 with exact counts and the masked text read back; the two missing refusals | done | `2bb2985` | the tests themselves: `step03`, `step04`, `step11`, `step01` (run on an unconfirmed job), `step06` (budget at 0) |
| 6 Five first unit tests; health rows 15 and 23 | done | `2bb2985` | `tests/unit/` (179 tests in 6 files); `node tests/checks/health.ts` rows 15, 23 |
| 7 CI runs the API tests before `live` moves; the SQL step requires every line | done | `2bb2985` | `.github/workflows/ci.yml` job `api`; health row 23 fails if `live` does not need it |
| 8 Old names out: `hr_position_id`, `GET /api/hr-positions` | done | `2bb2985` | `tests/api/step01-jobs.mjs` (404; the old field is no longer read) |
| 9 `init` refuses to drop rows the seed did not make; a dump command | half | `2bb2985` | the dump command is one line in `deploy/CLAUDE.md` (not run on the node). The refusal is not built, see "Left" |
| 10 Timing: no outside call inside a write transaction; lease 180 s | done | `2bb2985` | `tests/unit/test_outside_tx.py` (8 tests); health row 18 |
| 11 CV file route: inline, no-store | done | `2bb2985` | `tests/api/step05-list.mjs` |
| (b) Job description on `PATCH` and `GET` | done | `2bb2985` | `tests/api/step01-jobs.mjs` |
| (c) `employer`, `place`, `arrived_at` on rows; seed tags | done | `2bb2985` | `tests/api/step05-list.mjs`; `scripts/seed-demo.mjs` fails if the tag filter shows no row |
| UI needs: `actor_role_label` on events, `detail` on job-refs items | done | `2bb2985` | `detail`: `tests/api/step01-jobs.mjs`. `actor_role_label` has no test line yet |

## Check results

Items 1 to 4, before and after (worktree at `6f74208` for "before"):

```
$ uv run pytest tests/unit/test_mask.py          (old code)   64 failed, 39 passed
$ uv run pytest tests/unit/test_mask.py          (new code)   103 passed
$ sh db/tests/run.sh pragmati-fix-test           (old schema) == 238 pass, 15 fail
$ sh db/tests/run.sh pragmati-fix-test           (after 5163ca4) == 283 pass, 0 fail
```

A worker killed three times on one file (local stack, script kept outside git):

```
run done total 1 failed 1
item 1 refused worker_died "This file could not be finished. It can be uploaded again."
event upload.refused system {"reason":"worker_died","file_kind":"other","bytes_size":26505}
unpack|failed|3|worker_died
```

At the last commit:

```
$ sh db/tests/run.sh pragmati-fix-test | tail -1
== 287 pass, 0 fail
$ uv run pytest | tail -1
179 passed in 1.60s
$ node tests/checks/health.ts | tail -4
15 unit test files run by uv run pytest: py.unit-test-files 6 (floor 5) PASS
18 queue lease minus the longest outside wait: queue.lease-margin-s 60 (lease 180 s, longest outside wait 120 s; must be 30 or more) PASS
23 API test files run by no CI job: tests.api-not-in-ci 0 of 13 (CI job api, needed by live) PASS
PASS 17 rows
$ node tests/checks/run.ts | grep Totals
Totals: 148 checks, 13 pass, 133 fail, 2 parked          (was 147 checks, 13 pass; the new one is API check 7, pass)
```

Local stack (`docker compose -p pragmati-dev build`, `run --rm init reset`, `up -d`):

```
$ node scripts/seed-demo.mjs | tail -3 ; echo exit $?
Silico      screened       20 on the list: strong 1, good 4, partial 0, low 15
Silico      tags           3 tags on 8 screened CVs; the list filtered by "Call first" shows 4
seed-demo: ok against http://localhost:8080 in 40 s
exit 0
$ node tests/api/run-all.mjs | grep -v "^    ok"
cross-client.mjs       PASS cross-client
signin-users.mjs       PASS sign-in users
step01-jobs.mjs        PASS step 1 jobs and criteria
step02-upload.mjs      PASS step 2 upload and runs
step03-duplicates.mjs  PASS step 3 duplicates and merge
step04-identity.mjs    PASS step 4 identity hidden
step05-list.mjs        PASS step 5 screened list
step06-cost.mjs        PASS step 6 cost
step07-repeat.mjs      PASS step 7 filters and repeat run
step08-aicheck.mjs     PASS step 8 AI check
step09-decisions.mjs   PASS step 9 decisions
step11-access.mjs      PASS step 11 access refused
third-client.mjs       PASS third client
all 13 passed
```

Live and CI after the last push:

```
$ git push          d688939..2bb2985 -> main   (committed from a clean worktree, see "Needs from other roles")
$ gh run list --limit 1
completed  success  Server fix items 5 to 8, 10, 11 and the coordinator's additions  ci  main  push  47315465647  4m4s
$ gh run view 47315465647 --json jobs --jq '.jobs[] | "\(.name) \(.conclusion)"'
sql success
image success
api success          <- the new job: the stack with the mock AI, the seed script, run-all
health success
live success
$ node scripts/deploy-check.ts --commit 2bb2985
 250s  live: 2bb2985
$ node scripts/seed-demo.mjs https://pragmati-demo.vad37.com      (the script as committed in 2bb2985)
Carbon Bank screened       20 on the list: strong 2, good 6, partial 0, low 12
Carbon Bank tags           3 tags on 8 screened CVs; the list filtered by "Call first" shows 4
Silico      run            done in 11 s: total 20, screened 20, skipped 0, failed 0, 12 AI calls, $0.0000
Silico      screened       20 on the list: strong 1, good 4, partial 0, low 15
Silico      tags           3 tags on 8 screened CVs; the list filtered by "Call first" shows 4
seed-demo: ok against https://pragmati-demo.vad37.com in 27 s
$ node tests/api/run-all.mjs https://pragmati-demo.vad37.com      (tests/api as committed in 2bb2985)
cross-client.mjs       PASS cross-client
signin-users.mjs       PASS sign-in users
step01-jobs.mjs        PASS step 1 jobs and criteria
step02-upload.mjs      PASS step 2 upload and runs
step03-duplicates.mjs  PASS step 3 duplicates and merge
step04-identity.mjs    PASS step 4 identity hidden
step05-list.mjs        PASS step 5 screened list
step06-cost.mjs        PASS step 6 cost
step07-repeat.mjs      PASS step 7 filters and repeat run
step08-aicheck.mjs     PASS step 8 AI check
step09-decisions.mjs   PASS step 9 decisions
step11-access.mjs      PASS step 11 access refused
third-client.mjs       PASS third client
all 13 passed
$ node .agents/local/ui4/tagsave.mjs https://pragmati-demo.vad37.com
0 pick: list open after pick 0; tags 0 -> 1; save: dialog closed true, error []; PUT 200 {"tag_ids":["9e0c6157-b92b-4da7-8a83-3834228d2e53"],"unit_id":"1a74b70f-05a8-334a-9aaf-b02c01c7a714"}
0 restored: PUT 200 {"tag_ids":[],"unit_id":"1a74b70f-05a8-334a-9aaf-b02c01c7a714"}
1 pick: list open after pick 0; tags 0 -> 1; save: dialog closed true, error []; PUT 200 {"tag_ids":["ce25969c-2012-4ffa-90d3-b49ae944bb94"],"unit_id":"c05296ed-bb9a-6df4-f597-72465e8ba011"}
1 restored: PUT 200 {"tag_ids":[],"unit_id":"c05296ed-bb9a-6df4-f597-72465e8ba011"}
```

Two things about the live seed. The first try ran the working tree's `scripts/seed-demo.mjs`, which a round 003 builder had already changed (not committed): the bank's part ran to the end of my version (jobs, run, list, tags), then stopped at the builder's new step, `GET /api/jobs/{id}/recipients -> 404`, a route that is not live yet. I then ran the committed script for Silico only, from a worktree at `2bb2985`. So live holds one seed of each client. The API tests then added their own test jobs and CVs on live, as they always do.

The live seed after push 1 (`5163ca4`) was not run by me: the UI pass pushed `ff9fc98` on top before the node finished, and the orchestrator's note says the UI agent found live without a screened job. It is seeded now.

```
```

## Checks I shifted

None. One check added: API check 7 (`uv run pytest`), script `tests/checks/scripts/api/7.ts`.

## What changed

Since `5163ca4` (items 1 to 4 are listed in that commit and in `9e1c337`):

- `db/schema.sql`: a user may read `cv_masked` and `cv_masked_lines` of a person they may see (policy `u`, grant). Class B (a rule on existing tables, no new column).
- `db/tests/60_fix_now.sql`: 4 lines for that read.
- `app/api/screening.py`: `GET /api/cvs/{id}/text?view=masked`; `PUT /api/persons/{id}/units`; `Card.employer`, `place`, `arrived_at`; `Event.actor_role_label`; the CV file inline; a name search that is refused now writes its event (`blocked` kind was wrong).
- `app/core/ops/people.py`: `restrict`. `app/core/ops/jobs.py`: `description` on patch, `field` on `job_locked`, old field name gone.
- `app/api/jobs.py`: `description` on one job, old route gone, three routes through `outside_tx`.
- `app/api/common.py`, `app/core/modules.py`, `app/core/module_api.py`: `outside_tx`, `NeedOutside`, `fetch_outside`: the outside system is called between transactions.
- `app/core/queue.py`: lease 180 s. `app/ai/client.py`: `REAL_SECONDS = 120`, the mock wait is never longer.
- `app/modules/carbon/__init__.py`: `detail` on job-refs items.
- `tests/api/`: steps 1, 3, 4, 5, 11 and `lib.mjs`. `tests/unit/`: 4 new files. `scripts/seed-demo.mjs`: 3 tags on 8 screened CVs per client.
- `.github/workflows/ci.yml`: unit tests, job `api`, the SQL step. `tests/checks/health.ts`, `health-baseline.json`: rows 15, 18, 23.
- `.agents/docs/architecture/api.md`, `tables.md`; `deploy/CLAUDE.md` (the dump line, and the "deploy only when green" sentence now names the API job).

Schema items of the whole pass, by class: `events.actor_user`, `erasure_receipts.by_user`, `keep.client_limits`: A. Setting `work_claims_max`, functions `_work_claims_max`, `_budget_limit`, `uploads_stuck`, the changed `work_claim`, `work_fail`, `budget_get`, `budget_set_limit`, `split_person`, `_event_write`, and the user read of the masked tables: B. None in class C.

## Differences for the UI owner

- `Job.description` (one job, not list rows); `PATCH /api/jobs/{id} {description}` while draft; 409 `job_locked` with `field: "description"` after; 422 `text_too_long` with the same field.
- `Card.employer`, `Card.place` (null when the CV does not say), `Card.arrived_at`, on the screened list, the CV library and the person.
- `Event.actor_user_id`, `actor_name`, `actor_role_label` (the user's title, else the word of `reviewer_roles`; null for system events).
- `GET /api/job-refs` items: `detail` ("Grade G5, 2 open"). `grade` and `open` are still sent.
- Gone: `GET /api/hr-positions` (404), `hr_position_id` on `Job` and on `POST /api/jobs`.
- `GET /api/cvs/{id}/file` is `inline` now, `no-store`. No screen calls it today.
- `GET /api/cvs/{id}/text?view=masked`: what the AI is sent. `PUT /api/persons/{id}/units {unit_ids, reason?}`.
- `Cost.limit_usd` is the client's own limit, `hard_cap_usd` the site's. `PUT /api/budget` may answer 422 `budget_capped` or 429 `slow_down`.
- `PUT /api/runs/{id}/files` may answer 413 `zip_too_large_unpacked` or `zip_too_many_files`. `RunItem.fail_code` may be `worker_died`.
- The seed makes tags "Call first", "Speaks English", "Can start now" on 8 screened CVs of each client.

## Decisions I made

For the orchestrator to log in `.agents/decisions.md`.

- One pattern list (`app/core/patterns.py`), imported by the AI part. Mask version `mask.v2`. A name in Chinese or Korean script stops the CV with `no_name_found`. Undo: revert `9e1c337`.
- The claim limit is a setting per client, `work_claims_max`, default 3. Undo: a constant in `work_claim`.
- The AI budget: `keep.client_limits` per client under the site cap; emptied on a rebuild or reset; the rate limit is per client. Undo: drop the table, `_budget_limit` returns the site row.
- `person.split` and `budget.changed` are written inside the SQL functions, so the actor cannot be left out.
- A ZIP over 200 MB once opened or over 1,500 files is refused at upload with 413.
- A user may read the masked lines of a person they may see. It holds less than the read text they already see. Undo: drop the two policies and the grant.
- New route `PUT /api/persons/{id}/units` for the existing `restrict_person` function; without it step 11 could not test a restricted Silico person in slice A.
- The description is cleaned like a pasted job text and the criteria are not drafted again on a change (default 79 says the screen offers that; the offer is the UI's).
- `employer` and `place` are read from the CV's own text where the mask step marked them; no new column, two queries per page of rows. On the Silico seed run: place on 19 of 20 CVs, employer on 8 of 20 (the mask step marks an employer only where it knows the form of the name).
- Outside calls: the route runs its transaction, the module says what it needs (`NeedOutside`), the route fetches it with no transaction open and runs again. At most 5 fetches a request.
- Lease 180 s against the longest wait 120 s (the AI). Health row 18 holds the margin at 30 s or more.
- The CV file is served inline with `no-store`, `nosniff`, `no-referrer`. `Caddyfile` already sends `X-Frame-Options: DENY`.
- Health rows 15, 18 and 23 only; rows 16, 17, 19 to 22 of gate 3's list are not built.

## Pushback

None.

## Needs from other roles

- Whoever owns the pre-commit hook (test owner): row 2 counts type errors over the whole working tree, not over what is committed. Another builder's uncommitted `fixtures/` edits (`types.fixtures 523 > 496`) refused my commit, which touched no fixture. I committed the same files from a clean worktree at `d688939`, where the hook ran and passed (14 rows, 3 skipped), and pushed that. No hook was skipped. With seven builders in one tree this will hit others.
- Deploy owner: item 9's refusal needs a switch the node can set (`compose.yml` and the deployer are not my files). See "Left".
- AI owner: `app/ai/dates.py` counts a year-only range in one year ("2019" to "2019") as 0 months. `tests/unit/test_months.py` records it as it is.
- Test owner: `tests/checks/scripts/test/CLAUDE.md` says "CI has no API job yet". It has one now (job `api`).
- UI owner: the list above.

## Left

- Item 9, the refusal: `init` still rebuilds when `db/schema.sql` changes, whatever rows are there. Blocked on a decision: the live node holds rows the seed script made through the product, so a refusal fails every schema push unless the node sets a switch. Default I would take: `INIT_REBUILD=yes` in the node's environment, refusal everywhere else, in `app/init/run.py` `build`.
- Item 9, the dump line in `deploy/CLAUDE.md`: written, not run on the node.
- `Event.actor_role_label`: no test line. One line in `tests/api/step06-cost.mjs` beside `actor_name`.
- Health rows 16, 17, 19 to 22 of `gate3-server.md` part (c).
- Not in this pass by the brief: request models and generated web types (`py.body-dict` is at its ceiling, 27), list-route queries, intake writes into `app/core/ops/`.
- `tests/api/step11-access.mjs` leaves one Silico test person kept to one pod. It is a person the test made, so no seed row changes.

## For the owner's inbox

Nothing an agent cannot decide.
