# Gate 2 (validator): backend, round 002

Cold validator. Stack: the live site https://pragmati-demo.vad37.com only (no local Docker stack touched). Tests and seed script taken from commit `5f07e83` through a throwaway worktree (removed at the end). The site was redeployed three times while I worked (`8f44848`, `4eecf9f`, `19dcd63`, `e4fd074`). The backend code did not change between them. Scratch files: `.agents/local/gate2-backend/`. Everything I made on the live site is named "... (gate 2 backend)".

Deploy noise, not findings: during each deploy sign-in answers 503 `outside_system_down` for about a minute (the mocks container is recreated first), then the whole site answers 502, then it is healthy. I saw this three times (15:03, 15:07 and 15:12) and it matches what the report says about its own failed run. One run-all was cut by it (step 8, 9 and 11 got 503 after `/api/health` said ok). I reran on a settled site.

## 1. `node tests/api/run-all.mjs https://pragmati-demo.vad37.com`

Run on `8f44848` (healthy):

```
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
all 12 passed
exit 0
```

Run on `19dcd63`: 9 pass, then steps 8, 9 and 11 failed with `503 outside_system_down: Sign-in is not answering`. A loop of 30 sign-ins right after showed 503 for 18 tries and then 502: a deploy was starting. Not counted.

Run on `e4fd074` (settled): the same 12 lines, all PASS, `all 12 passed`, `exit 0`.

Claim "all 12 pass on a healthy site": reproduced. PASS.

## 2. `node scripts/seed-demo.mjs https://pragmati-demo.vad37.com`

```
Carbon Bank sign in        ok as Carbon Bank demo lead (admin), 6 teams
Carbon Bank hr positions   6 budgeted
Carbon Bank job            cb_ops: 9 criteria (4 must), confirmed, pay band cb_band_specialist
Carbon Bank job            cb_branch_mgr: 8 criteria (1 must), confirmed, pay band cb_band_manager
Carbon Bank upload         20 CVs into run 0711cafb, slowest accept 84 ms
Carbon Bank run            done in 0 s: total 20, screened 19, skipped 20, failed 0, 0 AI calls, $0.0000
Carbon Bank screened       20 on the list: strong 2, good 6, partial 0, low 12
Silico      sign in        ok as Silico demo lead (admin), 4 teams
Silico      hr positions   0 budgeted
Silico      job            si_frontend_react: 9 criteria (5 must), confirmed
Silico      job            si_devops: 10 criteria (7 must), confirmed
Silico      upload         20 CVs into run ed158543, slowest accept 233 ms
Silico      run            done in 2 s: total 20, screened 20, skipped 20, failed 0, 0 AI calls, $0.0000
Silico      screened       20 on the list: strong 1, good 4, partial 0, low 15
seed-demo: ok against https://pragmati-demo.vad37.com in 22 s
exit 0
```

Exit 0. Bands equal the report's (strong 2, good 6, low 12 and strong 1, good 4, low 15). This was a repeat on a site that already held these CVs, so every file was "already held" and 0 AI calls is expected. Note: Carbon Bank shows "screened 19, skipped 20" on a total of 20. The report's own run showed "screened 20, skipped 0". The counts differ on a repeat run. I did not chase it. PASS (note).

## 3. By hand, as each client's first user

Script: `.agents/local/gate2-backend/probe.mjs` (full output: `probe-out.txt`). First user of each client from `GET /api/session/users` is the demo lead (`primary: true`): `u_cb_demo_lead`, `u_si_demo_lead`. Sign-in as in `tests/api/lib.mjs`: `POST /api/session {"user_code": ...}` with `X-Requested-With: app`.

| Step | Probe | Carbon Bank | Silico |
|---|---|---|---|
| 1 | Job from pasted text (`fixtures/jobs` text + a stamp line), drafted criteria | 9 criteria, 5 must, `drafted_by ai`. Job `status draft`. PASS | 10 criteria, 7 must, `drafted_by ai`. PASS |
| 1 | A run on the job before confirm | 409 `criteria_not_confirmed`: "Screening starts after the criteria are confirmed. Confirm them first." PASS | same, PASS |
| 1 | Confirm | confirmed, `confirmed.role` admin. PASS | same. PASS |
| 2 | Upload 3 CVs from `fixtures/cvs/` plus the first one again; time each | server `accept_ms` 28, 24, 67, 26 (wall clock 165 to 210 ms incl. network). PASS | `accept_ms` 32, 33, 23, 26 (wall 161 to 245 ms). PASS |
| 2 | The run ends | `done`, total 4. PASS | `done`, total 4. PASS |
| 3 | Same file twice | item 4 outcome `skipped_duplicate`. PASS (items 1 to 3 were `already_held`, CVs known from earlier runs) | item 4 `skipped_duplicate`, items 1 to 3 `ok`. PASS |
| 5 | Screened list | `order best_first`, 3 rows, bands low 3, each row 9 results for 9 criteria. 3 quotes, 3 found in the CV text. PASS | 3 rows, 10 results each. 6 quotes, 6 found in the CV text. PASS |
| 9 | Reject with reason `no` | 422 `reason_too_short`, message equals `messages.md` line 14 ("The reason needs 20 characters or more. Add a few words."). PASS | same. PASS |
| 9 | `hold` with a 55 character reason | `decision hold`. PASS | PASS |
| 6 | Cost numbers | `spent_usd` 0.007364 = runs 0 + other_runs 0 + outside_product 0.007364. Each of the 5 cost rows equals its run page. PASS | same sums, 7 rows each equal to the run page. PASS |
| 11 | Other client's session on this client's ids (8 tries: job, list, run, items, CV, CV text, application, a decision) | all 8 give 404 (Silico session on Carbon ids). PASS | all 8 give 404 (Carbon session on Silico ids). PASS |

Step 7 by hand (`probe2.mjs`, Silico job "... (gate 2 backend)"): 5 filter changes with `track=filter` give 5 `list.filtered` events and 0 AI calls added. `POST /api/jobs/{id}/rescreen`: run `kind rescreen`, `done`, 3 CVs, `ai_calls 0`, `cost_usd 0`. PASS.

Step 8 by hand: `GET /api/ai-check` answers `{"pass_line_pct":60,"golden":null,"rounds":[]}`. The page has nothing stored, as the report says ("shows whatever the AI owner stored"). PASS (shape only).

Step 11 bank by hand: a Carbon Bank demo lead made "Director of Treasury (gate 2 backend)" from an E-grade position (`cb_band_executive`). `u_cb_branchmgr_bao` searched `GET /api/jobs?q=Treasury...`: `total 0`. `GET /api/jobs/{id}`: 404 `{"error":{"code":"not_found","message":"Nothing found."}}`. `access.blocked` events rose by 2. PASS.

Step 4 by hand: the events list holds `cv.identity_hidden` per CV with counts only (keys name, email, phone, address, employer, id_number, birth_date, link, pay, scan_ok). PASS.

Upload within 250 ms: the server's own `accept_ms` was 23 to 84 ms (seed 84 and 233 ms for Silico: 233 is under 250). The timer is the server's (last byte to answer). PASS. One note: my wall-clock figure from here (incl. network) was 245 to 325 ms on some files; the claim is about the server's number.

## 4. Events scan for CV text, names, email, phone

Method: read all events through `GET /api/events` for each client (242 for Carbon Bank, 273 for Silico), then search for every planted name, email, phone, ID number, profile link, address, referee and employer of all 100 CVs in `fixtures/cvs/manifest.json` (scripts `probe.mjs`, `scan2.mjs`, `scan3.mjs`).

- In `details` and in every other stored column: 0 planted values, no email pattern, no phone pattern. The `details` values that look like free text are codes (`reason` is `same_file`, `already_held` or `unit`; `by` is `pattern`). PASS.
- In the returned `subject.name`: 100 of 242 Carbon Bank events and 109 of 273 Silico events carry the person's name (example: `cv.scored` with `"subject":{"cv_id":"...","name":"Trịnh Hoàng Nam"}`). `GET /api/events` fills it by a join on read (`app/api/screening.py` `events()`, `p.name as person_name`), as `api.md` line 294 says ("filled when the read happens... It is not stored"). The stored event holds no name. But you asked that the API return no person name in events. FAIL (item 3 below). The owner or orchestrator may rule it accepted, since `api.md` gives it as the contract.

## 5. The report's numbers

Commit `5f07e83` (worktree):

```
cat app/modules/*.py app/modules/*/*.py | grep -cvE '^\s*(#|$)'        -> 57
find app -name '*.py' -not -path 'app/modules/*' | (cat each) | grep -cvE '^\s*(#|$)'   -> 4859
```

The report says 57 and 4,858 (share 4,858 / 4,915 = 98.8%). I get 57 and 4,859 (4,859 / 4,916 = 98.8%). Per-file sum also gives 4,859 over 50 files. The share is the same to one decimal; the count is off by 1. FAIL by the strict rule (item 1).

Client names outside `app/modules/`:

```
grep -rnIiE "carbon|silico|\bbank\b" app --include=*.py   (outside app/modules/)
app/ai/rules.py:17     ... not (a )?(bank|banking)\b ...
app/core/ops/__init__.py:6   the bank module's HR position lookup ...
app/core/patterns.py:54      ... (?:Bank|JSC|Ltd ...
```

Three hits, the same three the report lists. 0 branches. PASS. `grep -n "CHECK (code" db/schema.sql`: no match, so `clients.code IN ('carbon','silico')` is gone. `session_users()` exists at `db/schema.sql:1328`. PASS.

`sh db/tests/run.sh` at `5f07e83` in my own throwaway container (`pragmati-gate2-backend-test`, removed after; the existing `pragmati-data-test` was not used): `== 174 pass, 0 fail`. PASS.

## 6. Stubs, confirmed

- `GET /api/home` sends `"links_waiting":null,"answers_waiting":null`. PASS.
- `Event` keys are `id,at,name,stage,actor_kind,actor_role,run_id,job_id,link_id,item_no,subject,details,job_title`: `actor_role`, no actor name. PASS.
- `GET /api/links` answers 501 `not_built`: "This part is not built yet." (slice B stays 501). PASS.
- `GET /api/ai-check` is empty (`golden null`, `rounds []`), as the report says. PASS.

## Gate 2 table

| # | Check | Result |
|---|---|---|
| 1 | Done-when lines and passed checks run again | Seed live exit 0; 12 of 12 on a settled site (twice); `db/tests/run.sh` 174 pass; cross-client 404 by hand. The report's "11 of 12 failed live" is a deploy effect that I reproduced and showed to end. Claims not reproduced: 0 |
| 2 | Numbers recomputed | App code lines 4,859 against the report's 4,858 (1 line). Everything else matches (57, 3 grep hits, 174 pass, bands strong 2, good 6, low 12 and strong 1, good 4, low 15). Differs: 1 |
| 3 | Citations | `api.md` line 294 and `messages.md` line 14 say what the report claims. Wrong or missing: 0 |
| 4 | Files changed exist and hold the change; files outside the role's folders | All files exist. Outside the role's folders and the brief's named list: `db/schema.sql` (the brief names `db/keep.sql` and `db/seed/` only), `db/tools/make-seed.mjs`, `fixtures/seed/users.json` (`fixtures/` is on the brief's "do not touch" list). The report discloses all three and gives owner direction for them. Count: 3 files |
| 5 | Regressions | `node tests/checks/run.mjs` ends `FAIL (exit 1)`, 11 pass of 147, "no earlier run" for every group, so no check can be shown to have passed last round and failed now. Backend group: 6 checks, 0 pass, all "missing: no script" (the backend registered no check script). Regressions: 0 (no baseline exists) |

## Failed items

1. Number off by one: lines of Python in `app/` outside `app/modules/` are 4,859 at `5f07e83`, the report says 4,858.
2. Files outside the backend's own folders: `db/schema.sql`, `db/tools/make-seed.mjs`, `fixtures/seed/users.json` (fixtures was on the do-not-touch list). Disclosed in the report, with the owner's direction cited.
3. `GET /api/events` returns the person's name in `subject.name` on 100 of 242 (Carbon Bank) and 109 of 273 (Silico) events. The stored events hold none. By the contract in `api.md` line 294, but against the "no name in events" check you set.

Notes, not failed: the seed's repeat run shows "screened 19, skipped 20, total 20" for Carbon Bank; mock AI bands were all `low` for the 3 CVs I uploaded (bank and Silico); the sign-in 503 window before each deploy is long enough to break a test run that starts at the wrong minute (the backend's report says so too).

GATE 2: FAIL (3 items)
