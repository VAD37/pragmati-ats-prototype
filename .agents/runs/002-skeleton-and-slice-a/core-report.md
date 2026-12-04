# Report: core owner (data and backend), round 002

The one schema push that makes the core general. Brief: `core-brief.md`. Commit: `8009833` (code, schema, seed, tests, contracts). This report and the feedback rows are a second, markdown-only commit.

All 12 build items are in. The four gate items the coordinator folded in (backend gate 1, items 1, 2, 4, 13) are in. Nothing was dropped.

## Check results

Every command was run from the repo root on 4 Dec, after the last schema edit. Local stack: `pragmati-dev` on port 8080, `AI_MODE=mock`.

### 1. SQL tests: 0 fail, third-client file included

```
$ sh db/tests/run.sh pragmati-core-test
INFO: clients=3 criteria=105 event_keys=133 jobs=14 job_texts=14 module_data=8 pay_bands=6 reviewers=80 settings=47 skill_tags=307 sources=13 tags=13 units=80 users=13 user_units=94
== 234 pass, 0 fail
```

29 of the 234 lines start with `third client:`. The last twelve:

```
PASS: third client: a unit cannot sit under a unit below it (no loop)
PASS: third client: a user given the hospital has its 2 departments too (3 units)
PASS: third client: that user sees the Cardiology job through the tree
PASS: third client: a rank 1 user sees 0 consultant jobs
PASS: third client: a rank 2 user sees it (sanity)
PASS: third client: review route rows for a department
PASS: third client: its user reads the route in order
PASS: third client: a pilot user reads none of its routes
PASS: third client: its user reads no pilot routes
PASS: third client: a person kept to Cardiology is hidden from the Emergency user
PASS: third client: the Cardiology user still sees that person
PASS: third client: on the sign-in page once it names its user, with its own unit words
```

`db/tests/50_third_client.sql` runs no DDL: it only inserts rows. Before this pass the file failed where the schema named pilot words.

### 2. Fresh stack, seed script, API tests

```
$ docker compose -p pragmati-dev run --rm init reset
... init INFO reset done: spool files removed 0, mocks cleared, stored AI replies kept 64
$ docker compose -p pragmati-dev up --build -d
 Container pragmati-dev-proxy-1 Started
$ curl -s http://localhost:8080/api/health
{"ok":true,"commit":"ea15f860bbfa13301dc604bf5bd22c55dd02c8bb","db":"up","schema":"built"}

$ node scripts/seed-demo.mjs
Carbon Bank sign in        ok as Khanh Bui (recruiter): 6 main branches, 42 branches, 8 departments
Carbon Bank job refs       Budgeted position (required): 6 to pick from
Carbon Bank job            cb_ops: 9 criteria (4 must), confirmed, pay band cb_band_specialist
Carbon Bank job            cb_branch_mgr: 8 criteria (1 must), confirmed, pay band cb_band_manager
Carbon Bank upload         20 CVs into run 52f93b6e, slowest accept 16 ms
Carbon Bank run            done in 10 s: total 20, screened 20, skipped 0, failed 0, 0 AI calls, $0.0000
Carbon Bank screened       20 on the list: strong 2, good 6, partial 0, low 12
Silico      sign in        ok as Huy Tran (recruiter): 18 client pods
Silico      job refs       none kept by this client
Silico      job            si_frontend_react: 9 criteria (5 must), confirmed
Silico      job            si_devops: 10 criteria (7 must), confirmed
Silico      upload         20 CVs into run 9e87be66, slowest accept 11 ms
Silico      run            done in 16 s: total 20, screened 20, skipped 0, failed 0, 0 AI calls, $0.0000
Silico      screened       20 on the list: strong 1, good 4, partial 0, low 15
seed-demo: ok against http://localhost:8080 in 37 s
exit 0

$ node tests/api/run-all.mjs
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
exit 0
```

"0 AI calls" above is right: the reset keeps stored AI replies, so the run reused them. With the stored replies cleared (`init reset --all`) the same script printed `40 AI calls` and `20 AI calls`.

`tests/api/third-client.mjs` signs in as `u_nw_recruiter` (client Northwind, module `none`) and walks steps 1, 2, 5 and 9 on the mock AI. That client is rows in `db/seed/070_third_client.sql` only. No file under `app/` outside `app/modules/` knows it.

### 3. Pilot-word scan and module interface (review section 7, checks 1, 2, 4, 5, 6)

```
$ sh .agents/local/core/pilot-scan.sh        (the regex of core-schema-review.md section 7, check 1)
                              before   after
db/schema.sql                   26       0
db/keep.sql                      0       0
app (no app/modules)            31       5
web/src (no web/src/fake)       26      20
```

The 5 left in `app/` are all the old field name `hr_position`, kept on purpose: the alias on `POST /api/jobs` and in the job shape (3 hits), and the mock HR system's own route (2 hits in `app/mocks/server.py`). They go when the screens stop sending the old name. The web number moved because of the UI owner's commits, not mine.

| Check | Before | After |
|---|---|---|
| 2. Value lists in the schema naming a client's words | 3 of 44 | 0 of 42 |
| 4. Calls on `Core` named for a pilot or used by one module only | 3 of 7 (`fence_person`, `hr_position`, `pay_band_codes`) | 0 of 7 (`setting`, `job`, `restrict_person`, `data_get`, `data_put`, `outside`, `levels`) |
| 5. Imports under `app/modules/` other than `app.core.module_api` | 0 | 0 (`grep -rhn "^from\|^import" app/modules`: two lines, both `from app.core.module_api import Core`) |
| 6. Shared share of `app/` | 98.8% | 98.5% (77 of 5218 lines in `app/modules/`) |

The code-health command agrees: `node tests/checks/health.ts` printed `PASS` on all 14 rows on my tree, with `core.client-names 0; core.pilot-words.schema 0 (ceiling 36)`.

### 4. Counts from the running database

```
$ docker compose -p pragmati-dev exec -T db psql -U ats -d ats -c "<units per client by kind, with parents>"
  client   |    kind     | units | with_parent | parent_kind
-----------+-------------+-------+-------------+-------------
 carbon    | branch      |    42 |          42 | main_branch
 carbon    | department  |     8 |           0 |
 carbon    | main_branch |     6 |           0 |
 northwind | region      |     2 |           0 |
 northwind | store       |     4 |           4 | region
 silico    | pod         |    18 |           0 |

  client   | units | units_with_route | route_steps | min_steps | max_steps | reviewers
-----------+-------+------------------+-------------+-----------+-----------+-----------
 carbon    |    56 |               56 |          98 |         1 |         2 |        56
 northwind |     6 |                6 |          10 |         1 |         2 |         6
 silico    |    18 |               18 |          18 |         1 |         1 |        18

$ ... -c "select client_code, code, name, unit_count, client_unit_count, pay_top, pay_max from session_users();"
 client_code |      code      |   name    | unit_count | client_unit_count |  pay_top  |  pay_max
-------------+----------------+-----------+------------+-------------------+-----------+-----------
 carbon      | u_cb_recruiter | Khanh Bui |         56 |                56 | Executive | Executive
 silico      | u_si_recruiter | Huy Tran  |         18 |                18 |           |
```

Every unit has a route. The sign-in list is one user per client. The Carbon recruiter is given the 14 top units and has all 56 through the tree.

### 5. A run that cannot end (item 11)

```
$ node .agents/local/core/stuck-proof.mjs
AI mock switched to: malformed
run 324ea67e: status done, stage done, total 3, failed 3, after 14 s
  item 1: outcome failed, code ai_reply_malformed, message "The AI answer could not be used. The CV can be screened again later."
  item 2: outcome failed, code ai_reply_malformed, message "The AI answer could not be used. The CV can be screened again later."
  item 3: outcome failed, code ai_reply_malformed, message "The AI answer could not be used. The CV can be screened again later."
  cv.failed events: 3 (ai_reply_malformed)
  run.finished: {"ok":0,"total":3,"failed":3,"seconds":12.2,"skipped":0,"ai_calls":0,"cost_usd":0}
AI mock switched back to: none
jobs-1  | ... jobs INFO sweep: 3 run items ended as failed
```

The script is scratch (`.agents/local/`, not in git). It turns the AI mock to `malformed`, uploads three CVs and prints what the run did.

### 6. Event fields (gate item 3)

With the stored replies cleared, then `node scripts/seed-demo.mjs`:

```
select details->>'reused', details->>'judge_calls', count(*), sum(input_tokens), sum(output_tokens) from events where name='cv.scored' ...
false|0|20|156449|21040
false|1|20|241635|22697
cv.scored:    {"band": "low", "model": "mock", "reused": false, "cost_usd": 0.0, "judge_calls": 0, "input_tokens": 6693, "rule_version": "score.v1", "output_tokens": 1005}
run.finished: {"ok": 20, "total": 20, "failed": 0, "seconds": 27.7, "skipped": 0, "ai_calls": 20, "cost_usd": 0.0}
```

Run again with the replies stored: all 64 `cv.scored` events say `"reused": true` with 0 tokens. Cost is 0 because the mock model is free.

### 7. The checks command, against the baseline

```
$ node tests/checks/run.ts
before (this morning): Totals: 147 checks, 10 pass, 134 fail, 3 parked    Must steps passing: 0 of 23
after:                 Totals: 147 checks, 13 pass, 132 fail, 2 parked    Must steps passing: 0 of 23
```

Not worse: 3 more pass, 1 fewer parked.

### 8. Push, CI and the live site

```
$ git push
   ea15f86..8009833  main -> main
$ gh run list --limit 3
completed  success  Core: one general schema with client modules (round 002 core pass)  ci  main  push  47300123847  1m1s
$ gh run view 47300123847 --json jobs --jq '.jobs[] | "\(.name) \(.conclusion)"'
health success
sql success
image success
live success
```

The CI SQL job printed `SQL: 230 pass, 0 other fails` with 0 third-client fails. It counts 230 where the local run counts 234 because four `PASS` lines carry a file prefix in the CI log; the 234 lines are the same.

Then the live site, `https://pragmati-demo.vad37.com`:

```
PS> node scripts/deploy-check.ts --path /api/health
   1s  live: 4e09e2a
 260s  live: HTTP 502
 291s  live: 8009833
      / -> 200
      /api/health -> 200
LIVE 8009833 after 297s
exit 0

$ curl -s https://pragmati-demo.vad37.com/api/health
{"ok":true,"commit":"8009833dc70f027211d824bda59fec06d428cdd4","db":"up","schema":"built"}

$ node scripts/seed-demo.mjs https://pragmati-demo.vad37.com
Carbon Bank sign in        ok as Khanh Bui (recruiter): 6 main branches, 42 branches, 8 departments
Carbon Bank job refs       Budgeted position (required): 6 to pick from
Carbon Bank job            cb_ops: 9 criteria (4 must), confirmed, pay band cb_band_specialist
Carbon Bank job            cb_branch_mgr: 8 criteria (1 must), confirmed, pay band cb_band_manager
Carbon Bank upload         20 CVs into run 6b793b66, slowest accept 135 ms
Carbon Bank run            done in 14 s: total 20, screened 20, skipped 0, failed 0, 0 AI calls, $0.0000
Carbon Bank screened       20 on the list: strong 2, good 6, partial 0, low 12
Silico      sign in        ok as Huy Tran (recruiter): 18 client pods
Silico      job refs       none kept by this client
Silico      job            si_frontend_react: 9 criteria (5 must), confirmed
Silico      job            si_devops: 10 criteria (7 must), confirmed
Silico      upload         20 CVs into run 1fb057e7, slowest accept 214 ms
Silico      run            done in 9 s: total 20, screened 20, skipped 0, failed 0, 0 AI calls, $0.0000
Silico      screened       20 on the list: strong 1, good 4, partial 0, low 15
seed-demo: ok against https://pragmati-demo.vad37.com in 49 s
exit 0

$ node tests/api/run-all.mjs https://pragmati-demo.vad37.com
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
exit 0
```

The 502 at 260 s is the node swapping containers; it lasted under 31 s. "0 AI calls" on live is the stored replies again: the live database was rebuilt by `init` (the schema changed) and the kept replies were reused.

### One line per check

| Done-when line | Result |
|---|---|
| `sh db/tests/run.sh`: 0 fail with the third-client file | pass (234 pass, 0 fail) |
| Seed script exits 0 on a fresh local stack | pass |
| `node tests/api/run-all.mjs` passes all, third client among them | pass (13 of 13) |
| Pilot-word scan at or under before; 0 in `db/schema.sql` | pass (26 to 0, 31 to 5, 26 to 20) |
| Module interface: no pilot-named call, modules import only `module_api` | pass |
| Counts: 42 branches under main branches plus departments, 18 client pods, a route per unit, 1 sign-in user per client | pass |
| A run with failed AI work ends | pass |
| Checks command not worse than the baseline | pass |
| Fresh local stack with `.env` as it stands (item 12) | pass, see "What changed", `app/init/run.py` |
| Live: health, seed script, API tests | pass (commit `8009833` live after 297 s; seed script exit 0; 13 of 13) |

## Checks I shifted

None. I added watch lines to `.agents/checks/data.md` (3) and `.agents/checks/api.md` (3) so the next pass does not bring pilot words, role checks or hand-written unit words back.

## Class of every schema item (review section 7, check 7)

A: general, any client uses it as it is. B: a general mechanism, the pilot only fills rows. C: shaped for a pilot.

| Item | What | Class | Note |
|---|---|---|---|
| `units.kind` | Any lower-case word; must be one of the client's `unit_kinds` when the client has that setting (trigger `units_guard`) | A | The value list `pod, branch, head_office` is gone |
| `units.parent_id`, its two checks, index `units_parent` | The tree. No unit under itself, no loop | A | |
| `users.role` | A label only. Any lower-case word | A | No right hangs on it |
| `users.user_type` | Removed | A | One kind of staff user |
| `reviewers.unit_id` | The unit a reviewer signs for | A | |
| `reviewers.role` | One of the client's `reviewer_roles` when the client has that setting (trigger `reviewers_guard`) | A | The list `bank_manager, client_manager` is gone |
| `review_routes` (table, row filter, grants) | Per unit: step, reviewer, level | A | `level` is `anonymous` or `masked`: the core's own link levels, left as the brief says |
| `jobs.external_ref` (was `hr_position_id`), length 80 at most | The job's id in the client's own system | A | |
| `jobs.title` length check, 80 at most | Owner feedback: a stored title is a title, not the text | A | |
| `persons.fenced_unit_id` | Removed | A | |
| `person_scopes` (table, row filter, grants) | Who may see a person: no rows, everyone in the client; rows, only users with one of those units | A | `set_by` is `user` or `module` |
| `links.reviewer_role` | Value list dropped; holds the reviewer's role when the link was made | A | |
| Event `person.restricted` with keys `units`, `reason`, `by` | Replaces `person.fenced` | A | Numbers and codes only |
| `_vocab`, `_unit_word`, `_unit_order` | Read a client's own words and their order from settings | A | |
| Triggers `units_guard`, `reviewers_guard`, `settings_guard` | Refuse an unknown unit kind or reviewer role, a tree loop, a setting of the wrong shape, or dropping a word still in use | A | Errors `unit_kind_unknown`, `unit_tree_loop`, `reviewer_role_unknown`, `setting_bad_shape`, `setting_word_in_use` |
| `person_visible` | Scopes, units and rank only. The manager clause is gone | A | |
| `sees_all()` | True when nothing in the client is hidden from the caller | A | Replaces "admin" as the reader of `access.blocked` |
| `user_unit_ids(user)` | A user's units and every unit below | A | Used at sign-in |
| `_session_facts`, `session_start`, `session_get` | No `user_type`; units through the tree | A | |
| `session_users()` | One user per client: the one the setting `sign_in_user` names; unit counts in the client's words | A | Not sorted on user type |
| `_need_user()` and the seven functions `link_make`, `link_take_back`, `link_confirm`, `run_stop`, `budget_set_limit`, `erase_person`, `split_person` | Role lists removed. The walls stay: client, unit, rank, link level | A | `erase_person` now also needs the person to be visible to the caller |
| `restrict_person(person, units[], reason)` (was `fence_person`) | For a module, and for a user inside their own units. An empty list opens the person again | A | |
| `_scoped_out`, `_hidden_reason` | Reason codes `unit`, `pay_band`, `person_scope`; search reads `external_ref` | A | |
| `work_stuck(limit)` | Run items whose work failed for good and that nothing else will finish | A | For item 11 |
| `ai_usage_sum(run, cv)` | Calls, tokens and cost of a run or a CV, inside the caller's client | A | For gate item 3 |
| `keep.ai_calls` and `keep.ai_usage` row filters | Admin clauses removed: a stored call is read by a user who can see its person; spend with no client is read by any user | A | |
| Row filters on `events`, `erasure_receipts` | Admin clauses removed; an event with no client is read by no user | A | |
| Settings `unit_kinds`, `reviewer_roles`, `job_ref`, `connectors`, `sign_in_user` | Keys any client may set; shape checked on save | B | The mechanism is general; each client's rows hold its words |
| Seed rows: Carbon's 56 units, Silico's 18, managers, routes, the two recruiters | Rows in general tables | B | |
| Seed rows: the third client (`db/seed/070_third_client.sql`) | Rows in general tables | B | Proof data; not on the sign-in page |
| `db/seed/060_hr_positions.sql` | The bank's positions in the mock HR system's own store | B | Read only by the mock and the bank's module |
| API alias `hr_position_id` and route alias `GET /api/hr-positions` | Old names still answered | C | Reason: the brief asks for them until the screens switch. Not in the schema. Remove with the UI owner's switch |

Left as they were, by the brief: `pay_*` names, `clients.module` as one name, the single AI budget, the link levels.

## What changed

Database
- `db/schema.sql`: the items in the class table. 26 pilot words to 0.
- `db/keep.sql`: two row filters lose their admin clause.
- `db/tools/make-seed.mjs` (still `.mjs`): units with kind and parent, managers as reviewers, routes, the new settings, `external_ref`, the third client file. Type errors in `db/tools`: 89, under the ceiling of 95, so no ceiling was raised.
- `db/seed/*.sql`: regenerated; `070_third_client.sql` is new. `040_skill_tags.sql` is unchanged after `node evals/tags/make-tags.mjs`.
- `db/tests/*.sql`: role-refusal tests became wall tests; new blocks for the tree, words, routes, scopes, title length, stuck work, usage sums. 232 lines before the last two were added, 234 now.
- `fixtures/seed/pods.json`, `users.json`, new `third_client.json`.

Core and API
- `app/core/module_api.py`, `app/core/modules.py`: the seven calls; `core.outside(name, path)` reads the setting `connectors`; a module may serve `job_refs`.
- `app/modules/carbon/__init__.py`: the HR lookup lives here now. `app/modules/silico/__init__.py`: calls `restrict_person`.
- `app/core/words.py` (new): the client's unit words for labels and refusals.
- `app/core/errors.py`, `app/api/errors.py`, `app/api/server.py`: refusals carry `field`.
- `app/api/session.py`: session and sign-in list send unit words, `client.job_ref`, `client.unit_kinds`; the `can` line is built from counts and words.
- `app/api/jobs.py`, `app/core/ops/jobs.py`: `external_ref`, `GET /api/job-refs`, `GET /api/units/{id}/review-route`, title cap, the core enforces `job_ref.required`.
- `app/core/ops/people.py`, `runs.py`, `app/api/runs.py`, `screening.py`, `common.py`: texts word for word from `messages.md`; unit words from settings.
- `app/core/ops/work.py`, `app/core/runstate.py`: tokens, cost and calls on `cv.scored` and `run.finished`.
- `app/jobs/worker.py`: `sweep()` ends stuck run items when the queue is idle.
- `scripts/seed-demo.mjs`, `tests/api/*.mjs`: run as the two recruiters; new `tests/api/third-client.mjs`. Type errors in `tests/api`: 87, under the ceiling of 115 (I typed the helpers in `tests/api/lib.mjs`).

Outside my listed files, judged part of the backend role
- `app/init/run.py`: when the database refuses the password, `init` stops at once and prints the two commands that fix it (`docker compose -p <project> down -v`, then `up --build -d`). A fresh volume works with `.env` as it stands. I did not read `.env`.
- `app/mocks/server.py`: the sign-in mock reads users from every `fixtures/seed/*.json`, so the third client's users can sign in.
- `.github/workflows/ci.yml`, one line, as the coordinator allowed: the third-client SQL lines now block. The step's name and its notice text still say "reported, not required"; that wording is the tooling owner's to fix.

Contracts and indexes
- `.agents/docs/architecture/tables.md`, `api.md`, `events.md`, `system-map.md`; `.agents/checks/data.md`, `api.md`; `db/CLAUDE.md`, `fixtures/seed/CLAUDE.md`, `app/core/CLAUDE.md`, `app/jobs/CLAUDE.md`; `.agents/owner-feedback.md` rows 1, 3, 4, 5, 8, 9, 10, 12, 14.

I did not touch any file under `web/`. The UI owner made the field renames in `web/src/api/types.ts` and `web/src/fake/` in their own commits.

The stash incident: nothing is lost. After it I compared `git diff --stat` with my notes and reran the SQL tests (232 pass at that point).

## Differences for the UI owner

| Was | Is now |
|---|---|
| Job field `hr_position_id` | `external_ref`. The old name is still sent and still accepted |
| `GET /api/hr-positions` | `GET /api/job-refs`: `{items: [{id, title, unit_id, grade, open}], total}`. The old route still answers. A client with no outside system gets an empty list |
| Hard-coded "HR position" field | Session `client.job_ref`: `{label, required, lookup}` or null. Null: show no field. `lookup` true: there is a list to pick from. `label` is the client's own name for it ("Budgeted position", "Requisition number") |
| Unit kinds `pod`, `branch`, `head_office` | Each unit in the session and in `GET /api/units` carries `kind`, `kind_label`, `kind_label_plural`, `parent_id`. `client.unit_kinds` is the client's `[{kind, word, plural}]` in its own order. Never write "team", "pod" or "branch" in a screen: show `kind_label` |
| Sign-in list of ten, `primary` on two | Exactly one user per client, each `primary: true`: `u_cb_recruiter` (Khanh Bui), `u_si_recruiter` (Huy Tran). Each has `units: [{kind, kind_label, kind_label_plural, count}]`, `unit_count` and `can`. The fold "See it as another role" has nothing to show |
| `can` line with "team" and "demo" | Built from data, for example "Sees all 6 main branches, all 42 branches and all 8 departments, at every pay band." |
| Error body `{code, message}` | `{code, message, field?}`. `field` is the request field to put the text beside: `external_ref`, `title`, `unit_id`, `text`, `template_id`, `made_from`, `pay_band`, `nice_half`, `reason`, `file`, `limit_usd`, `source_id`, `consent_at`, `sort`, `status`, `target_kind`, `user_code` |
| Any title length | A title over 80 characters is refused: 422 `bad_request`, `field: "title"`. A title the back end makes itself from a template or a text is cut to 80 |
| No route for who checks a shortlist | `GET /api/units/{id}/review-route`: `{items: [{step, level, reviewer: {id, label, role, role_label, unit: {id, name}}}], total}`. 404 for a unit that is not the caller's |
| Event `person.fenced`; hidden reason `fence` | Event `person.restricted` with `units`, `reason`, `by`; hidden reason `person_scope` |
| Refusal texts written by the backend | Word for word from `messages.md` where a row exists. Unit refusals use the client's words: "Pick the main branch, branch or department this job belongs to." |
| Run item messages | Two new codes: `work_failed`, `crash` |
| A manager saw a person only through one job | A manager sees every person of their units up to their pay rank (owner feedback 10) |

`web/scripts/make-fake.mjs` reads `fixtures/seed/pods.json` and `users.json`. Their shape changed (units have `kind`, `parent`, `manager`; users have `sign_in`). It is run by hand, not by the build, so nothing broke; it needs a look before its next run.

Earlier today the web image failed to build on the UI owner's uncommitted work and I used `WEB_BUILD=skip`. After their commits `4e09e2a` and `ea15f86` the full build works; the last local proof above ran on the full build.

## Decisions I made

For the orchestrator to log in `.agents/decisions.md`. Each is cheap to undo: the schema is rebuilt from one file.

1. Words are enforced only when the client has the setting. A client with no `unit_kinds` may use any kind. Undo: make the trigger refuse when the setting is missing.
2. `reviewer_roles` is `[{role, word}]`; `unit_kinds` is `[{kind, word, plural}]`.
3. The sign-in page is driven by the setting `sign_in_user`. A client with none is not on the page; its users still sign in by code. That is how the third client stays off the page.
4. The two recruiters are new codes, `u_cb_recruiter` and `u_si_recruiter`. Nine narrow users keep their old codes for the access tests and are never listed. Two of them got new display names so no two users share a name.
5. The 42 branches are units of kind `branch` under 6 main branches. The main branches are not counted in the 42. Head office is 8 departments with no parent. Source: data room counts; every name is made up.
6. "All units" in the fixtures gives a user only the top units. The tree gives the rest at sign-in.
7. A unit's review route is its own manager, then the manager of the unit above. Level `masked` for the bank, `anonymous` for Silico, as their link levels already were.
8. `access.blocked` events are read only by a user from whom nothing is hidden (`sees_all()`: every unit and the top rank). With no admin, this keeps a refusal from telling the refused user what exists. Undo: one row filter.
9. An event with no client is read by no user.
10. A stored AI call is read by any user who can see its person. Spend rows with no client are read by any user.
11. Any signed-in user may call `restrict_person` for a person they can see, naming only their own units.
12. `core.outside` reaches only the stack's mock (connector base `mock`). A real address needs a new base and a security look.
13. The core itself refuses a job with no reference when `job_ref.required` is true. What the reference must be stays the module's check.
14. `client.job_ref.lookup` was added so a screen knows whether there is a list.
15. The title cap of 80 is in the database and in the API.
16. The third client is seeded on local and on live as rows. It costs nothing and keeps the test honest.
17. Usage is tied to a CV through the read's usage row and the stored calls of that CV, because the AI part does not fill `ai_usage.subject_key`.
18. `role_not_allowed` keeps its text from `messages.md`, though no role gate is left that can send it.

## Pushback

None. Nothing in the brief, the contracts or the findings broke one of my checks.

## Needs from other roles

- AI owner: `keep.ai_usage.subject_key` is never filled (0 of 89 rows on my stack). I worked around it (decision 17). Filling it would make the per-CV sum one plain filter.
- Test data owner: `fixtures/cvs/lib/seed.mjs` (through `fixtures/cvs/generate.mjs`) still writes the old 6 units, 4 pods and 13 users and would overwrite `fixtures/seed/pods.json` and `users.json`. `fixtures/seed/CLAUDE.md` now warns about it. Its lists need bringing in line.
- UI owner: switch to `external_ref`, `/api/job-refs`, `client.job_ref`, `kind_label` and `error.field`; then tell the backend, and the two aliases (class C) go. `web/scripts/make-fake.mjs` needs the new fixture shape.
- Tooling owner: the CI step's name and notice still say the third-client lines are not required. They are now.
- Orchestrator: log the 18 decisions; `DONE.md` defaults 60, 62, 64, 67, 68 and 70 now have schema lines behind them (`tables.md`).

## For the product owner

Codes the API sends that have no row in `.agents/docs/product/messages.md`. I did not edit that file.

| Code | Text sent |
|---|---|
| `text_too_long` | The job text is over 20,000 characters. Shorten it and try again. |
| `slow_down` | Too many new jobs this hour. Wait a few minutes and try again. |
| `slow_down` | The budget was changed a moment ago. Wait a minute and try again. |
| `job_file_too_large` | This job file is over 10 MB. Save a smaller copy and try again. |
| `not_ready` | The database is not ready yet. Try again in a minute. |
| `server_error` | Something went wrong on our side. Try again in a minute. |
| `not_built` | This part is not built yet. |
| `bad_request` (bank module) | Pick the budgeted position this job fills. |
| `bad_request` (bank module) | The HR system does not know this position. Pick another one. |
| `bad_request` (bank module) | This position is not open in the HR system. Pick another one. |
| `bad_request` (core, job reference) | [The client's label] is missing. Pick one from the list. |
| `bad_request` (title) | Title is over 80 characters. Shorten it. |
| `bad_request` (unit) | Pick the [unit words] this job belongs to. |
| `bad_request` (unit) | That [unit words] is not one of yours. Pick one from the list. |
| run item `work_failed` | This file could not be finished. It can be uploaded again. |
| run item `crash` | This file could not be finished. It can be uploaded again. |

Also for the product owner:
- `bad_request` has one template row ("[Field name] is missing or in the wrong form. Fix it and try again."). About 16 texts under that code follow it loosely, for example "Sort is not one of best_first or missing_first." To list them: `grep -rn '"bad_request"' app`.
- `outside_system_down` now reads "[the connector's label] is not answering. Try again in a minute." The label is the client's row ("The HR system").
- `role_not_allowed` has a row but nothing sends it any more.

Checked by script: `not_signed_in`, `not_found`, `too_many_musts`, `reason_too_short`, `criteria_not_confirmed`, `job_locked`, `run_closed`, `file_too_large`, `too_many_runs`, `storage_full`, `budget_capped` are the sheet's text, letter for letter.

## Made-up names in the seed

None of these is a real person. The data room gives counts and roles only.

- Sign-in users: Khanh Bui (Lead Recruitment Operations Coordinator, Carbon Bank), Huy Tran (Senior Technical Recruiter, Silico).
- Access-test users, never listed: Đỗ Minh Trang, Thao Vu, Hoang Le, Lê Quốc Bảo, Nguyễn Hà My, Phan Đức Long, Lê Thanh Vân, Mai Truong, Jason Dang.
- Carbon Bank main branches and their managers: Ho Chi Minh City (Phạm Thu Hà), Hanoi (Trần Ngọc Nam), Da Nang (Đặng Thị Hương), Can Tho (Trần Hải Bình), Hai Phong (Đặng Thanh Hòa), Binh Duong (Trần Thu Tâm).
- Carbon Bank branches and their managers: District 1 (Phạm Thị Chi), Thu Duc (Lê Quốc Bảo), District 3 (Võ Đức Lan), District 7 (Ngô Thanh Phúc), Binh Thanh (Lê Gia Uyên), Tan Binh (Vũ Anh Vy), Go Vap (Hồ Minh Hiếu), Hoan Kiem (Phan Hữu Tâm), Ba Dinh (Đỗ Hải Kiên), Dong Da (Nguyễn Văn Dũng), Cau Giay (Huỳnh Thu Linh), Hai Ba Trung (Bùi Quang Phương), Long Bien (Lý Kim Việt), Ha Dong (Hoàng Xuân An), Hai Chau (Dương Đức Nga), Thanh Khe (Phạm Thanh Thảo), Son Tra (Võ Gia Trang), Lien Chieu (Ngô Anh Giang), Hue (Lê Minh Long), Hoi An (Vũ Ngọc Quân), Quang Ngai (Hồ Hữu Yến), Ninh Kieu (Phan Văn Khoa), Cai Rang (Đỗ Thu Nhung), Long Xuyen (Nguyễn Quang Tuấn), Rach Gia (Huỳnh Kim Tùng), My Tho (Bùi Xuân Hạnh), Vinh Long (Lý Thị Mai), Ca Mau (Hoàng Đức Sơn), Hong Bang (Dương Gia Chi), Le Chan (Phạm Anh Lan), Ha Long (Võ Minh Phúc), Hai Duong (Ngô Ngọc Uyên), Nam Dinh (Lê Hữu Vy), Thai Binh (Vũ Hải Hiếu), Bac Ninh (Hồ Văn Nam), Thu Dau Mot (Phan Quang Kiên), Di An (Đỗ Kim Dũng), Thuan An (Nguyễn Xuân Linh), Bien Hoa (Huỳnh Thị Phương), Vung Tau (Bùi Đức Việt), Tay Ninh (Lý Thanh An), Tan An (Hoàng Gia Hương).
- Carbon Bank departments and their managers: Risk Management Division (Đặng Anh Nga), Payment Operations Centre (Dương Minh Thảo), Treasury Division (Phạm Ngọc Trang), Compliance and AML Department (Võ Hữu Giang), Human Resources Department (Ngô Hải Long), Information Technology Department (Lê Văn Quân), Corporate Banking Department (Vũ Thu Yến), Finance and Accounting Department (Hồ Quang Bình).
- Silico client pods and their client managers: US Core Payments (Daniel Whitford), US Health Platform (Priya Raman), US Retail Commerce (Marcus Oyelaran), US Insurance Claims (Emily Castellano), US Ad Analytics (Jonas Bergstrom), US Learning Platform (Sofia Marchetti), EU Fintech (Hannah Lindgren), EU Mobility (Pieter van Daal), EU Energy Trading (Claire Fontaine), EU Travel Booking (Lukas Reinhardt), EU Open Banking (Wei Ling Tan), EU Game Services (Arjun Mehta), SG Logistics Platform (Kenji Morita), SG Wealth Tools (Min-jun Seo), AU Field Data (Olivia Hartley), AU Telehealth (Thomas Keane), JP Retail Systems (Rachel Abrams), KR Streaming (Haruka Endo).
- Third client: Northwind Retail Group, with 2 regions and 4 stores, its managers and two users, all in `fixtures/seed/third_client.json`.

## For the owner's inbox

Nothing an agent cannot decide.
