Agent draft.

# Gates on the core report, round 002

Cold validator, 4 Dec. Report: `core-report.md`. Brief: `core-brief.md`. Review: `core-schema-review.md`, sections 5 to 7. I changed no product file. Scratch is in `.agents/local/gate-core/` (not in git).

Stack: clean worktree of `1347b03` (code and schema equal `8009833`: only `.agents/` and `web/src` changed after it), a throwaway `pgvector/pgvector:pg15` container `pragmati-gate-core` (removed), and the live site `https://pragmati-demo.vad37.com` (health says commit `8009833`). The worktrees are removed.

Live runs left a few jobs named "(gate core)" on the live site, plus one 80-character title "yyyy...". They are test data.

## Gate 2: validator

### 1. SQL tests

```
$ sh db/tests/run.sh pragmati-gate-core        (clean worktree)
INFO: clients=3 criteria=105 event_keys=133 jobs=14 job_texts=14 module_data=8 pay_bands=6 reviewers=80 settings=47 skill_tags=307 sources=13 tags=13 units=80 users=13 user_units=94
== 234 pass, 0 fail
$ grep -c '^PASS: third client' sql.txt            -> 29
$ grep -ciE '\b(create|alter|drop)\b' db/tests/50_third_client.sql   -> 0
```

- Claim "234 pass, 0 fail, 29 third-client lines": got the same. PASS.
- Claim "50_third_client.sql has no DDL": 0 hits. PASS.
- Claim "no edit under `app/` outside `app/modules/` for the third client": `app/modules/__init__.py` holds `BY_NAME = {carbon_bank, silico}`; `app/core/modules.py:41` does `BY_NAME.get(name)` and a client with module `none` gets no module. So the module is chosen by data and needs no code. But `git diff 8009833~1 8009833 -- app/mocks/server.py` shows an edit made so the third client's users can sign in: the mock sign-in now reads every `fixtures/seed/*.json`. The report lists it under "What changed" and logged it in `decisions.md`. It is not core code and it is generic, but it was needed for the third client. FAIL (item G2-A, minor).

### 2. Live site

```
$ curl -s https://pragmati-demo.vad37.com/api/health
{"ok":true,"commit":"8009833dc70f027211d824bda59fec06d428cdd4","db":"up","schema":"built"}
$ node tests/api/run-all.mjs https://pragmati-demo.vad37.com   -> 13 lines PASS, "all 13 passed", exit 0
$ node scripts/seed-demo.mjs https://pragmati-demo.vad37.com    -> "seed-demo: ok ... in 30 s", exit 0
```

No 502 seen. The second seed run says "skipped 20" for Silico: the files were already held, so no new run work. Same as the report's remark on stored replies. PASS (13 of 13, exit 0 both).

### 3. Live API (script `.agents/local/gate-core/probe.mjs`, `probe2.mjs`, `probe10.mjs`)

| Claim | Got | Result |
|---|---|---|
| `GET /api/session/users`: exactly one user per client, no third client | 2 users: `u_cb_recruiter` (carbon), `u_si_recruiter` (silico), both `primary: true`. No Northwind | PASS |
| No "team" and no "demo" in name, title or `can` | Case-insensitive scan of the whole list: both false. Same scan of `/api/session`, `/api/units`, `/api/job-refs` for three users: false | PASS |
| Units carry `kind`, `kind_label`, `kind_label_plural`, `parent_id` | 56 Carbon units and 18 Silico units: 0 missing a field | PASS |
| Carbon: 6 main branches, 42 branches under them, 8 departments | `{"branch":42,"main_branch":6,"department":8}`; 42 with a parent, all 42 under a main branch. Sign-in `can`: "Sees all 6 main branches, all 42 branches and all 8 departments, at every pay band." | PASS |
| Silico: 18 client pods | `{"pod":18}`, 0 with a parent. `can`: "Sees all 18 client pods." | PASS |
| `GET /api/units/{id}/review-route`, named reviewers in order, three units per client | Carbon (Bac Ninh, Hoi An, Vung Tau branches): step 1 the branch manager, step 2 the main-branch director, level `masked`. Silico (AU Field Data, KR Streaming, US Retail Commerce): one step each, the client manager, level `anonymous`. All with names, role, role_label and unit | PASS |
| `client.job_ref` set for Carbon, null for Silico | `{"label":"Budgeted position","required":true,"lookup":true}` and `null` | PASS |
| `GET /api/job-refs`: Carbon lists positions, Silico empty | Carbon 200, total 6. Silico 200, total 0 | PASS |
| A job with `external_ref` is made | 201, `external_ref: POS-CB-1041` | PASS |
| A job with the old `hr_position_id` still works | 201, `external_ref: POS-CB-2210` | PASS (the alias exists, see G1-B) |
| 81-character title refused with `field: "title"` | 422 `bad_request`, "Title is over 80 characters. Shorten it.", `field: "title"`. An 80-character title: 201 | PASS |
| Missing reference refusal carries `field: "external_ref"` | 422 `bad_request`, "Budgeted position is missing. Pick one from the list.", `field: "external_ref"`. Unknown position: same field | PASS |
| Data limits | Silico reads a Carbon job: 404. Carbon reads a Silico job: 404. Carbon reads a Silico unit's route: 404. Carbon job into a Silico unit: 422 `field: "unit_id"` | PASS |

### 4. One kind of staff user

`db/schema.sql`: `_need_user()` (line 1400) checks only that a user is signed in. The seven functions `link_make`, `link_take_back`, `link_confirm`, `run_stop`, `budget_set_limit`, `erase_person`, `split_person` call it and nothing else by role. `grep` for a staff role name (`recruiter`, `admin`, `hr_director`, `branch_manager`, `pod_recruiter`, `delivery_lead`) in `db/schema.sql` and `db/keep.sql`: 0. The remaining `role` words are database roles (`r_user`) and `ctx_role()` written into events. `app/api/server.py:75` still maps SQLSTATE 42501 to `role_not_allowed` (the report says nothing sends it; only a non-user caller can).

Live, as narrow users:

```
SI eu (u_si_recruiter_eu, 1 pod, role recruiter): make job in own pod, upload 3 CVs, POST /api/runs/{id}/stop -> 200 "stopped"
SI eu: upload si-009 + si-049 (same person), POST /api/persons/{id}/split -> 200 {"person_ids":[a, b]}
CB bao (u_cb_branchmgr_bao, Thu Duc Branch, role manager): POST /api/runs/{id}/stop -> 200 "stopped"
CB bao: split a one-CV person -> 422 "This person has one CV, so there is nothing to split."  (a logic refusal, not a role refusal)
```

The bank's merged persons (cb-005/047, cb-012/048) were already split by the earlier step 3 test, so I could not show a full split by the branch manager on live. The SQL tests ("a branch manager makes links, stops runs; a recruiter erases") cover it and pass.

Data limits:

```
Carbon recruiter makes an executive job (pay_band cb_band_executive), then as Bao:
  GET /api/jobs?q=<title> -> total 0
  GET /api/jobs/{id}      -> 404
Carbon job in Thu Duc at G3 -> Bao reads it: 200
Carbon session reading a Silico id: 404 (above)
```

PASS.

### 5. Pilot-word scan (exact command of `core-schema-review.md` section 7 check 1, with `--exclude-dir=modules` and `--exclude-dir=fake`)

```
$ P='carbon|silico|\bpods?\b|branch|head_office|bank_manager|client_manager|hr_position|fenced?_|fence_person|demo_lead'
db/schema.sql  0      db/keep.sql  0
app (no app/modules)  5
web/src (no web/src/fake)  20
```

Report said 0, 5, 20. PASS. The five hits in `app/`:

```
app/api/jobs.py:57:hr_position          (the alias in the job shape)
app/core/ops/jobs.py:111:hr_position    (alias, POST /api/jobs)
app/core/ops/jobs.py:112:hr_position
app/mocks/server.py:120:hr_position     (the mock HR system's own route)
app/mocks/server.py:126:hr_position
```

The regex does not catch the words "bank" and "HR". A wider look found `app/core/ops/__init__.py:6` (docstring: "the bank module's HR position lookup") and the route `GET /api/hr-positions` (`app/api/jobs.py:139`). They are in the core, named for a pilot, and not counted. Note, no new fail: the report lists the route alias as class C.

### 6. Module interface

- `app/core/module_api.py` public calls of `Core`: `setting`, `job`, `restrict_person`, `data_get`, `data_put`, `outside`, `levels` (seven). None names a client or holds a pilot word. PASS.
- `grep -rn "^from\|^import" app/modules`: two lines, both `from app.core.module_api import Core` (carbon, silico). PASS.
- `/mock/hr` and HR field names in `app/core` and `app/api`: `/mock/hr` 0 hits. `org_unit_id`, `headcount_budget` and `grade` are read only in `app/modules/carbon`. `app/core/modules.py` has "HR system" once, in a docstring example for the connector label. PASS.
- Note (not a fail): the review's check 4 also failed "a call used by exactly one module". Now `job` and `restrict_person` are used by Silico only, `outside` and `levels` by Carbon only, and `setting`, `data_get`, `data_put` by none. So the report's "0 of 7" holds for names and pilot words, not for the strict reading of "used by one module". Two modules cannot do better. I read the report's "0 of 7" as shape, not use.

### 7. Events on live after a run of 3 CVs

Silico recruiter, job "Events probe (gate core)", CVs si-044, si-045, si-046, run `3dbcb94c`, status done, `ai_calls` 3.

```
cv.scored details: {"band":"low","model":"mock","reused":false,"cost_usd":0,"judge_calls":0,"input_tokens":12848,"rule_version":"score.v1","output_tokens":2675}   (3 events, tokens 12848/12458/14737 in, 2675/1413/2037 out)
run.finished details: {"ok":3,"total":3,"failed":0,"seconds":8.7,"skipped":0,"ai_calls":3,"cost_usd":0}
```

- `cv.scored` carries `input_tokens`, `output_tokens`, `cost_usd`, `reused`. PASS.
- `run.finished` carries `ai_calls` and `cost_usd`. PASS.
- Stored details hold no CV text, name, email or phone: scan of all stored events of both clients (257 Carbon, 358 Silico) for `@`, 9 or more digits, strings over 60 characters: 0 suspect. String-valued keys are codes only (`band`, `model`, `file_kind`, `matched_on`, ...). `GET /api/events` adds `subject.name` at read time by a join on the person (`app/api/screening.py:370`); the table `events` has no name column. This was already accepted in `decisions.md` (backend gate 2). PASS.

### 8. Checks and health, clean worktree

```
$ node tests/checks/run.ts
Totals: 147 checks, 13 pass, 132 fail, 2 parked    Must steps passing: 0 of 23
$ node tests/checks/health.ts
... 14 rows ... PASS 14 rows
```

PASS, after `npm ci` at the root and in `web/`, `fixtures/cvs/`, `tests/ux/` (what `npm run setup` does). With only the root and `web/` installed, health FAILED row 2 (`types.tests/ux 105 > 101`) and the checks said 12 pass, because check Test 9 (health) fails. So "health passes" needs the full setup. Not a fail.

### 9. Class table, five items judged

| Item | Class in report | My view |
|---|---|---|
| `units.kind` (regex only, `unit_kinds` in `units_guard`) | A | A. No word of a client in the column |
| `reviewers.role` with `reviewers_guard` | A | A |
| `jobs.external_ref`, `job_ref` shape `{label, required}` | A | A. The label is the client's row |
| `review_routes.level IN ('anonymous','masked')` (schema line 190) | A | Closer to B. The two words are the two pilots' link levels, from the Week 2 design. Not C, but a third client wanting a third level needs DDL. The report notes it ("left as the brief says") |
| `person_visible` / pay rank ceiling, `pay_*` names | A | B, as the review had it. The mechanism is general; the name "pay" and the "no job yet" clause shape it to the bank's rule. Not C |

None of the five is pilot-shaped (C). PASS. The one real C item is the alias, the report already says so.

### Gate 2 summary (one line per claim)

| Claim | Got | |
|---|---|---|
| SQL 234 pass, 0 fail, 29 third-client | same | pass |
| No DDL in `50_third_client.sql` | 0 | pass |
| No edit under `app/` outside modules for the third client | `app/mocks/server.py` was edited for it | FAIL G2-A |
| Live 13 of 13, seed exit 0 | same | pass |
| Session users, counts, routes, job_ref, job-refs, refusals with `field` | as listed | pass |
| Role guards gone; narrow users stop and split; data limits hold | as listed | pass |
| Pilot-word scan 0, 5, 20 | 0, 5, 20 | pass |
| Seven calls, none named for a client; modules import only `module_api` | same | pass |
| Event fields; no personal data in stored details | same | pass |
| Checks 147/13, health PASS | same after full setup | pass |
| Class table | no C item hidden | pass |

GATE 2 detail: one item fails, G2-A. Owner: core. Fix: either make the sign-in mock read users from the database, or log that the mock is test scaffolding and the pass line allows it.

## Gate 1: source drift check

Sources read: `docs/_old_feedback` and `docs/feedbacks.md` (the second is a single heading line; the text is in `_old_feedback`), `.agents/owner-feedback.md`, `.agents/DONE.md` 59 to 64 and 67 to 71, `platform-core.md`, `case-brief.md`, data room 2.2, 4.2, `.agents/decisions.md`.

| Item | Source line | Result |
|---|---|---|
| Sign-in: one user per client, no personas | `_old_feedback` ("single user ... Recruiter"), DONE 60 | pass |
| Names Khanh Bui, Huy Tran | Khanh Bui is data room `2.2_stakeholder_directory.md:32` (Lead Recruitment Ops Coordinator). Huy Tran is made up; the report lists every made-up name, DONE 60 asks for "a real-sounding name" | pass |
| Carbon "42 branches" | Data room `2.1_org_structure_and_raci.md:88`, `2.2_stakeholder_directory.md:16`, `4.2:70`. Seed has 42 units of kind `branch`; the 6 main branches are extra units, not counted in 42 | pass |
| Silico "18 pods" | Data room `4.2_buyer_and_user_personas.md:95` ("18 recruiting pods"); `case-brief.md:285` settles 12 to 18; DONE 62. Seed has 18 | pass |
| 6 main branches, 8 head-office departments | DONE 62 says "a few main branches, plus head-office departments" with no number. 6 and 8 are agent-set and appear in the `decisions.md` row ("Choices of the general-core pass") but with no reason for the two numbers | pass, weak log (note) |
| "client pod", "branch", "department", "main branch" from a setting; no "team" | DONE 62, owner line "why team" | pass (live scan: 0 "team") |
| Review route: unit manager then the manager above; level masked (bank), anonymous (Silico) | DONE 67; levels follow `link_levels_offered`; logged | pass |
| `job_ref` label "Budgeted position", required for the bank | DONE step 1 ("tied to a budgeted position"), DONE 66 | pass |
| `job_ref` label "Requisition number", Northwind | Third client, DONE 70; made up, logged | pass |
| Third client Northwind Retail Group (2 regions, 4 stores), seeded on live, sign-in by code works (`u_nw_recruiter`) | DONE 70 asks for a made-up third client; seeding on live is the agent's choice, logged (decision 16) | pass |
| No staff role split; erase open to all | DONE 68, owner feedback 9 | pass |
| Manager sees every person of their units up to pay rank | DONE 69, owner feedback 10 | pass |
| Core names no pilot | DONE 70, `platform-core.md`. Schema 0, `app/` 5 (aliases and mock) | see G1-B |
| No "demo" or "team" on a screen or in a user title | DONE 71 | pass (live scan: 0) |
| Title cap of 80 | AI contract title cap; owner feedback "title is not the text"; logged | pass |
| Shared share 98.5% (floor 80) | `platform-core.md:35-36`; health row 13 reproduces 98.5, 77 of 5218 lines | pass |
| Scope: later slice while an earlier one fails | The core pass touches no slice B screen; routes for slice B (review route) are read only | pass |

Report claims the code does not back: none found. Every number the report gives for the database (42, 6, 8, 18, 56 routes) I got back from the live API.

Error texts, five spot-checks on live against `.agents/docs/product/messages.md`:

| Code | Live text | Sheet | |
|---|---|---|---|
| `not_signed_in` (401) | Your session ended. Sign in again to continue. | same | pass |
| `job_locked` (409) | This job is confirmed, so its criteria are fixed. Make a new job to change them. | same | pass |
| `too_many_musts` (422, at confirm) | A job can have 8 must-haves at most. Move one to nice-to-have. | same | pass |
| `reason_too_short` (422, `field: reason`) | The reason needs 20 characters or more. Add a few words. | same | pass |
| `budget_capped` (422, `field: limit_usd`) | That limit is above the AI budget. Enter a lower amount. | same | pass |

Also same: `not_found` (Bao, 404), `criteria_not_confirmed` (409). The new bank-module texts are in the report's table for the product owner; they have no sheet row yet, which the report says.

### Failed items

**G1-A. Choices not logged (check 2).** The report's "Decisions I made" has 18 items. The `decisions.md` row of today ("Choices of the general-core pass") covers 1 to 5, 7, 8, 11 to 16 and 18 in words, but not: (6) the fixtures' "all units" gives only the top units and the tree gives the rest at sign-in; (9) an event with no client is read by no user; (10) a stored AI call is read by any user who can see its person, and spend rows with no client are read by any user. Items 9 and 10 change who may read rows; they should be logged with their undo line. Item 4's two display-name changes are also not named. The numbers 6 and 8 have no reason. Owner: orchestrator (logging) with core.

**G1-B. Old names kept in the core with no decision row (checks 2 and 3).** `hr_position_id` (job field and request alias) and `GET /api/hr-positions` stay in `app/api/jobs.py` and `app/core/ops/jobs.py` and answer on live. The report gives the reason "the brief asks for them until the screens switch". The brief is not a source. `decisions.md` today says the UI now reads only the new names (row for `8009833`: "the old-route fallback ... are gone"), so nothing uses the aliases and the reason has ended. They put a pilot word in the core, against DONE 70 and gate 3 check 6. Fix: remove them with the schema's next touch, or log them in `decisions.md` with the date they go. Owner: core.

Not failed, noted: `app/core/ops/__init__.py:6` docstring says "the bank module's HR position lookup"; the pilot-word scan cannot see "bank". Row 5 of the report's `Needs` (`fixtures/cvs/lib/seed.mjs` still writes the old units and would overwrite `pods.json`) is a trap for the test-data owner; not checked here.

## Result

GATE 1: FAIL (2 items)
GATE 2: FAIL (1 item)
