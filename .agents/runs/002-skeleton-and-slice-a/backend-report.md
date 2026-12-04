# Report: backend, round 002

Slice A (steps 1 to 9 and 11) on the mock AI, built by the backend owner. Commits `a4c32b3`, `88639ff` and `268d570` on `main`.

## Check results

### Done-when lines

**1. Seed script locally, after a reset, for both clients: exit 0.**

The stack was reset and rebuilt with these commands. The shell sets `POSTGRES_PASSWORD`: the local `.env` holds a different owner password from the one the dev database volume was made with, so `init` cannot log in without it (see "Needs from other roles"). `up --build` was run for the back-end parts only, because the `proxy` image (the web build) fails on the UI agent's uncommitted `web/src` files. The `proxy` keeps its last image; it only passes `/api` to `api`.

```
export AI_MODE=mock POSTGRES_PASSWORD=local-only-db-pass
docker compose -p pragmati-dev run --rm init reset
docker compose -p pragmati-dev up --build -d api jobs ai mocks
node scripts/seed-demo.mjs
```

```
Carbon Bank sign in        ok as Carbon Bank demo lead (admin), 6 teams
Carbon Bank hr positions   6 budgeted
Carbon Bank job            cb_ops: 9 criteria (4 must), confirmed, pay band cb_band_specialist
Carbon Bank job            cb_branch_mgr: 8 criteria (1 must), confirmed, pay band cb_band_manager
Carbon Bank upload         20 CVs into run 9efc5b77, slowest accept 15 ms
Carbon Bank run            done in 8 s: total 20, screened 20, skipped 0, failed 0, 0 AI calls, $0.0000
Carbon Bank screened       20 on the list: strong 2, good 6, partial 0, low 12
Silico      sign in        ok as Silico demo lead (admin), 4 teams
Silico      hr positions   0 budgeted
Silico      job            si_frontend_react: 9 criteria (5 must), confirmed
Silico      job            si_devops: 10 criteria (7 must), confirmed
Silico      upload         20 CVs into run ba74a242, slowest accept 24 ms
Silico      run            done in 12 s: total 20, screened 20, skipped 0, failed 0, 0 AI calls, $0.0000
Silico      screened       20 on the list: strong 1, good 4, partial 0, low 15
seed-demo: ok against http://localhost:8080 in 30 s
exit 0
```

"0 AI calls" locally: `init reset` keeps the stored AI replies (`keep.ai_calls`, 102 kept), so every read and draft is reused at $0 and is not counted as a call. On a database that has never seen these CVs the same run makes calls (live, below: 40 and 20).

**2. Seed script against the live site after the last push: exit 0.**

The live site showed commit `168c0ca` (`/api/health`), which holds all three backend commits.

```
node scripts/seed-demo.mjs https://pragmati-demo.vad37.com
Carbon Bank sign in        ok as Carbon Bank demo lead (admin), 6 teams
Carbon Bank hr positions   6 budgeted
Carbon Bank job            cb_ops: 9 criteria (4 must), confirmed, pay band cb_band_specialist
Carbon Bank job            cb_branch_mgr: 8 criteria (1 must), confirmed, pay band cb_band_manager
Carbon Bank upload         20 CVs into run 5e1ccef7, slowest accept 53 ms
Carbon Bank run            done in 20 s: total 20, screened 20, skipped 0, failed 0, 0 AI calls, $0.0000
Carbon Bank screened       20 on the list: strong 2, good 6, partial 0, low 12
Silico      sign in        ok as Silico demo lead (admin), 4 teams
Silico      hr positions   0 budgeted
Silico      job            si_frontend_react: 9 criteria (5 must), confirmed
Silico      job            si_devops: 10 criteria (7 must), confirmed
Silico      upload         20 CVs into run 3c7442d1, slowest accept 153 ms
Silico      run            done in 27 s: total 20, screened 20, skipped 0, failed 0, 0 AI calls, $0.0000
Silico      screened       20 on the list: strong 1, good 4, partial 0, low 15
seed-demo: ok against https://pragmati-demo.vad37.com in 69 s
exit 0
```

"0 AI calls" live too: the CVs and job texts were seen by earlier live runs this day, so their stored replies were reused.

**3. `tests/api/` holds a run-anywhere test for each of steps 1 to 9 and 11.** Each test takes the base URL as its first argument (default `http://localhost:8080`) and ends with `PASS` or `FAIL <why>`. `node tests/api/run-all.mjs [base URL]` runs them all. They need the data `scripts/seed-demo.mjs` makes (steps 7 and 9 say so when it is missing).

Local, after the seed run above:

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

Live, right after the seed run above, against `168c0ca`:

```
node tests/api/run-all.mjs https://pragmati-demo.vad37.com
cross-client.mjs       PASS cross-client
signin-users.mjs       FAIL sign-in users: GET /api/session/users -> 503 outside_system_down: Sign-in is not answering. Try again.
    FAIL GET /api/session/users -> 503 outside_system_down: Sign-in is not answering. Try again.
    FAIL sign-in users: GET /api/session/users -> 503 outside_system_down: Sign-in is not answering. Try again.
step01-jobs.mjs        FAIL step 1 jobs and criteria: POST /api/session -> 503 outside_system_down: Sign-in is not answering. Try again.
    FAIL POST /api/session -> 503 outside_system_down: Sign-in is not answering. Try again.
    FAIL step 1 jobs and criteria: POST /api/session -> 503 outside_system_down: Sign-in is not answering. Try again.
step02-upload.mjs      FAIL step 2 upload and runs: POST /api/session -> 503 outside_system_down: Sign-in is not answering. Try again.
    FAIL POST /api/session -> 503 outside_system_down: Sign-in is not answering. Try again.
    FAIL step 2 upload and runs: POST /api/session -> 503 outside_system_down: Sign-in is not answering. Try again.
step03-duplicates.mjs  FAIL step 3 duplicates and merge: POST /api/session -> 503 outside_system_down: Sign-in is not answering. Try again.
    FAIL POST /api/session -> 503 outside_system_down: Sign-in is not answering. Try again.
    FAIL step 3 duplicates and merge: POST /api/session -> 503 outside_system_down: Sign-in is not answering. Try again.
step04-identity.mjs    FAIL step 4 identity hidden: POST /api/session -> 503 outside_system_down: Sign-in is not answering. Try again.
    FAIL POST /api/session -> 503 outside_system_down: Sign-in is not answering. Try again.
    FAIL step 4 identity hidden: POST /api/session -> 503 outside_system_down: Sign-in is not answering. Try again.
step05-list.mjs        FAIL step 5 screened list: POST /api/session -> 503 outside_system_down: Sign-in is not answering. Try again.
    FAIL POST /api/session -> 503 outside_system_down: Sign-in is not answering. Try again.
    FAIL step 5 screened list: POST /api/session -> 503 outside_system_down: Sign-in is not answering. Try again.
step06-cost.mjs        FAIL step 6 cost: POST /api/session -> 503 outside_system_down: Sign-in is not answering. Try again.
    FAIL POST /api/session -> 503 outside_system_down: Sign-in is not answering. Try again.
    FAIL step 6 cost: POST /api/session -> 503 outside_system_down: Sign-in is not answering. Try again.
step07-repeat.mjs      FAIL step 7 filters and repeat run: POST /api/session -> 503 outside_system_down: Sign-in is not answering. Try again.
    FAIL POST /api/session -> 503 outside_system_down: Sign-in is not answering. Try again.
    FAIL step 7 filters and repeat run: POST /api/session -> 503 outside_system_down: Sign-in is not answering. Try again.
step08-aicheck.mjs     FAIL step 8 AI check: POST /api/session -> 503 outside_system_down: Sign-in is not answering. Try again.
    FAIL POST /api/session -> 503 outside_system_down: Sign-in is not answering. Try again.
    FAIL step 8 AI check: POST /api/session -> 503 outside_system_down: Sign-in is not answering. Try again.
step09-decisions.mjs   FAIL step 9 decisions: POST /api/session -> 503 outside_system_down: Sign-in is not answering. Try again.
    FAIL POST /api/session -> 503 outside_system_down: Sign-in is not answering. Try again.
    FAIL step 9 decisions: POST /api/session -> 503 outside_system_down: Sign-in is not answering. Try again.
step11-access.mjs      FAIL step 11 access refused: POST /api/session -> 503 outside_system_down: Sign-in is not answering. Try again.
    FAIL POST /api/session -> 503 outside_system_down: Sign-in is not answering. Try again.
    FAIL step 11 access refused: POST /api/session -> 503 outside_system_down: Sign-in is not answering. Try again.
11 of 12 failed
exit 1
```

11 of 12 failed live, all on sign-in: the sign-in mock answered 503 from the second test on. See "Stubbed or not built" for why. An earlier live run of the same tests, against `9c4cc0c` (which holds `88639ff`), passed all 12; the `signin-users` test then had no accent and logo check yet.

**4. A Carbon Bank session gets 404 or an empty list for every Silico id it tries.** `tests/api/cross-client.mjs`: both ways, over jobs, the screened list, runs and their items, events by job and run, notes, CVs (quick look, text, file), persons, applications, and one decision on the other client's application. It passes (above). Each line it prints holds the count of tries, for example `Carbon Bank session: <n> tries on the other client's ids, 0 answered`.

**5. `sh db/tests/run.sh` still passes.** Run in a throwaway container after the schema changes (the `clients.code` check dropped, `session_users()` added):

```
docker run -d --name pragmati-data-test -e POSTGRES_USER=ats -e POSTGRES_PASSWORD=x -e POSTGRES_DB=ats pgvector/pgvector:pg15
sh db/tests/run.sh
== 174 pass, 0 fail
```

### My working checks (`.agents/checks/api.md`)

| # | Result |
|---|---|
| 1 Speed on the largest seed set | parked: no load script yet |
| 2 Upload accepted within 250 ms | pass on 20-CV runs: slowest 15 and 24 ms locally, 94 and 173 ms live; `step02-upload.mjs` asserts it. Not run on the 125-CV and 1,000-CV sets |
| 3 No AI call inside a request | pass by design: routes only add work rows; the AI part claims them. No slowed-mock test yet |
| 4 A passing and a failing test per endpoint | partly: the step tests hold failure cases (no HR position 422, `too_many_musts`, `job_locked`, `reason_too_short`, 404 across clients and units); not every endpoint has one |
| 5 Each mock switched to fail | parked: no test yet. The HR mock down gives 503 `outside_system_down` on `job.make` and `job.confirm` (code path `app/core/modules.py`) |
| 6 Same file, same person, split | pass: `step03-duplicates.mjs` |

## Checks I shifted

None. I added "Watch for" lines to `.agents/checks/api.md`.

## What works, per step and client

The same code serves both clients. What differs is data (settings rows, units, pay bands) and the bank's module.

| Step | Carbon Bank | Silico | Test |
|---|---|---|---|
| 1 Job from a saved job, pasted text or a file; criteria drafted, edited, confirmed | Works. The job needs a budgeted HR position; the bank module takes the pay band from its grade (G1 to G4 staff, G5 to G7 specialist, G8 and G9 manager, E executive). No position: 422 | Works with no HR position. The same text again reuses the draft (0 calls) | step01 |
| 2 Upload into runs, stages, source and consent | Works | Works | step02 |
| 3 Duplicate file skipped, one person from two sources, split | Works | Same code | step03 |
| 4 Identity hidden before the AI, one event per CV with counts | Works | Works | step04 |
| 5 Screened list: bands, results with quotes, best first, missing first | Works | Works | step05 |
| 6 Cost panel | Works | Works | step06 |
| 7 Five filters, then the same job again: 0 new calls | Same code | Works | step07 |
| 8 AI check page | Reads `keep.eval_runs` and `keep.golden_pairs`; shows what the AI owner stored | Same | step08 (shape only) |
| 9 Move up and reject with a reason | Works | Same code | step09 |
| 11 Someone who should not see | Branch manager: an executive job is not found by search or id; `access.blocked` stored | EU pod recruiter: a US pod job is not found; one `access.blocked` | step11 |

Also built for slice A screens: notes and tags (step 10's routes), home, persons, the typed name for `no_name_found`, stop a run, rescreen.

## Core and modules

Owner rule, 4 Dec (`.agents/platform-core.md`).

- Lines of code (Python, not blank, not comment-only): `app/modules/` 57; the rest of `app/` 4,858. Shared share 4,858 / 4,915 = 98.8%. Counted with `cat app/modules/*.py app/modules/*/*.py | grep -cvE '^\s*(#|$)'` and the same over `find app -name '*.py' -not -path 'app/modules/*'`.
- The module mechanism: `app/core/module_api.py` (the `core` object: named calls only, no SQL handed out), `app/core/modules.py` (loader by `clients.module`; `check(name, payload)` and `emit(name, event)` run as `r_module` in a savepoint; a crash writes `module.failed` and the core action still commits; an outside system down stops the action with 503 `outside_system_down`). `app/modules/carbon`: `check("job.make")` and `check("job.confirm")` need a budgeted HR position and set the pay band. `app/modules/silico`: `on_event("review.confirmed")` fences each accepted person to the job's pod; registered, waiting for slice B to write the event.
- Client codes or names outside `app/modules/`, `db/seed/` and fixtures (`grep -rnIiE "carbon|silico|\bbank\b" app --include=*.py`): 0 branches. Hits: a comment in `app/core/ops/__init__.py` ("the bank module's HR position lookup"); the word `Bank` in the employer pattern of `app/core/patterns.py` (masks "X Bank" in any CV); the word `bank` in a keyword rule of `app/ai/rules.py` (the AI owner's mock). `app/modules/__init__.py` maps module names to packages. `clients.code IN ('carbon','silico')` is gone from `db/schema.sql`.
- Writes behind an operation (`app/core/ops/`): jobs (make, attach file, patch, criteria, confirm, rescreen), runs (make, accept upload, close, stop), people (decide, split, type name, note, tag, set tags), work (mask, score, job text). Writes not yet behind one:
  - sign-in and sign-out (`session_start`, `session_end` in `app/api/session.py`);
  - the budget change (`budget_set_limit` and `budget.changed` in `app/api/screening.py`);
  - two read-side events written in read routes: `list.filtered` (the screened list with `track=filter`) and `cv.original_opened` (the file download);
  - `access.blocked` (`hidden_match`, in its own transaction, `app/core/errors.py`);
  - `unpack` and `read` in `app/jobs/intake.py` (the thin slice's kinds, not moved).
- Output gate: no operation calls out, except the bank module's HR position lookup through `core.hr_position`. The `GET /api/hr-positions` list route reads the HR mock directly (a read route, not an operation).

## Stubbed or not built

- Live test run on `168c0ca`: 11 of 12 failed with `503 outside_system_down: Sign-in is not answering`, from `signin-users.mjs` on (only `cross-client.mjs`, the first, passed). Right after, `/api/health` still showed `168c0ca` and `GET /api/session/users` still answered 503. A read-only look at the node (`node scripts/deploy-node.mjs`) showed `pragmati-mocks-1` being recreated ("Container pragmati-mocks-1 Recreate", a new container in state Created): a queued deploy was restarting the mocks. I think the failure is the deploy queue, not the code: the seed run just before passed on the same commit, and the same tests passed live on `9c4cc0c` and locally on the latest code. Not rerun: the orchestrator asked for the output as it is and no further changes.

- `GET /api/home`: `links_waiting` and `answers_waiting` are null (links are slice B).
- Step 8 shows whatever the AI owner stored in `keep.eval_runs` and `keep.golden_pairs`; the test checks the shape and the numbers' range only.
- Step 11 Silico as written in `DONE.md` (a person fenced to the US pod) cannot be set up yet: a fence comes from `review.confirmed` (slice B). The test uses a US pod job instead.
- No sweep for a stuck item: if `ai_read` or `ai_judge` fails for good (for example `ai_budget_reached`), its run item never ends, so the run stays `running`. Stop the run on the runs page (`POST /api/runs/{id}/stop`).
- `Event` has no actor name: events store the role only.
- Not covered by a test: stop a run, typing a name for `no_name_found`, a job made from a file, notes and tags through the routes, the budget change.
- Step 4's pass line "a scan of everything sent to the AI finds 0 planted details" is the AI owner's last scan (`app/ai/`); my tests check the events and their counts only.

## Differences for the UI owner

The shapes are in `.agents/docs/architecture/api.md`, section 3, "Added by backend, round 002". The ones a screen must know:

- `GET /api/session/users`: `title`, `client.accent`, `client.logo`, `primary` (the client's demo lead, first in each client), `can` (one line of the data the person sees). Session: `user.title`, `client.accent`, `client.logo`, `units[].kind`.
- `ApplicationRow.actions` is the same for every user: `move_up, move_down, pass, hold, reject, note, tag, open_original`.
- Decisions also take `{action, reason}`; `move_up` and `move_down` move the person's band by one.
- The screened list's default is `sort=best_first`; `order` echoes the sort used. `sort=problems` is the same as `missing_first`.
- `RunItem.message` is filled from `fail_code`; `RunItem.cv.person_id` is there for `PUT /api/persons/{id}/name`. `outcome=problem` lists failed, refused and skipped.
- `Event.job_title` added; there is no actor name.
- `GET /api/job-templates` items carry `name`, `text` and `criteria`.
- A Carbon Bank job needs `hr_position_id`; the server sets `pay_band` from it. A Silico job sends none.
- I did not change `web/src/api/client.ts` or the fake switch: production builds are real mode, `--mode fake` (`VITE_FAKE_API=1`) is fake mode, as before. `SignIn.tsx` is the UI agent's now.

## What changed

Inside `app/`:

- `app/core/ops/{jobs,runs,people,work}.py`: the input gate: every user write and the mask, score and job text work.
- `app/core/{module_api,modules}.py`, `app/modules/{carbon,silico}/`: the module mechanism and the two modules.
- `app/core/{errors,jobtext,mask,patterns,runstate}.py`: refusals and `blocked`; job text cleaning; identity hiding; the identity patterns (the AI part's last scan's, copied); run stage and end.
- `app/api/{jobs,screening,common}.py` (new), `app/api/{runs,session,server,errors,skeleton}.py`: the slice A routes; built routes removed from the 501 skeleton.
- `app/jobs/screen.py` (new, thin), `app/jobs/{intake,worker}.py`: the work kinds `mask`, `score`, `job_file`; `unpack` checks stored bytes; `read` adds `mask`.

Outside `app/`:

- `db/schema.sql`: dropped `CHECK (code IN ('carbon','silico'))` on `clients.code` (owner rule); added `session_users()` for the sign-in list (`r_gate` only; demo users' code, name, title, units, top pay band, the client's `brand` row).
- `db/tools/make-seed.mjs`: `demo_lead` user type maps to role `admin` (every unit, top pay rank); a `brand` setting per client (accent colour, logo key). `db/seed/020_users.sql` and `030_settings.sql` regenerated by it. `040_skill_tags.sql` was kept byte for byte (the generator rewrites it; I restored the AI owner's file).
- `fixtures/seed/users.json`: two demo leads, `u_cb_demo_lead` and `u_si_demo_lead` (owner feedback 1, coordinator's message).
- `scripts/seed-demo.mjs` (new). `tests/api/*.mjs` (new).
- `.agents/docs/architecture/api.md`: the added shapes. `.agents/checks/api.md`: "Watch for" lines.

## Decisions I made

For the orchestrator to log in `.agents/decisions.md` (my brief keeps that file out of my reach).

- The bank's pay band comes from the HR position's grade, in the carbon module: G1 to G4 staff, G5 to G7 specialist, G8 and G9 manager, E executive. From `fixtures/jobs/jobs.json`, where each job names both. Undo: change `band_of` in `app/modules/carbon/__init__.py`.
- `GET /api/hr-positions` lists budgeted positions whose org unit is one of the caller's units; a client whose units match no position gets an empty list. No client branch. Undo: `app/api/jobs.py`.
- The demo lead is role `admin` with every unit and the top pay rank, through the existing seed rules for admins. Undo: remove the two users from `fixtures/seed/users.json` and rerun the generator.
- Brand colours, agent-set: Carbon Bank `#1F6F5C`, Silico `#3B5BDB`; logo keys `carbon_bank`, `silico`. In the `brand` settings row. Undo: `db/tools/make-seed.mjs` SETTINGS.
- `access.blocked` is written in its own short transaction with the caller's facts, so a 404 keeps it. Undo: `app/core/errors.py: blocked`.
- `move_up` and `move_down` change the person's band by one step; the AI band stays beside it. Undo: `app/api/screening.py: decide`.
- `GET /api/applications` `ai.calls_added` counts calls of this job's runs since its last finished run. Undo: `app/api/screening.py`.
- The seed script makes a drafted must-have with a tag outside the tag list (`new:...`) a nice-to-have before confirming, as the recruiter's check of step 1: no CV fact can ever match it, so every CV fell to low.
- No user-type gate anywhere in routes or operations (DONE default 68). Three database functions still refuse by role name: `split_person` and `run_stop` (recruiter or admin) and `budget_set_limit` (admin). A user of role `manager` gets 403 `role_not_allowed` there. Not redesigned, as told.

## Pushback

None.

## Needs from other roles

- AI owner: the mock draft of `cb_ops` makes "Banking sector experience" a must-have of kind `skill` with tag `new:banking sector experience`. No fact can match it, and the judge answers `not_found` even for CVs with `field:commercial-banking`. Every bank CV was `low` until the seed script moved it to nice-to-have. It blocks nothing of mine now.
- Platform or infra: the local `.env` sets an owner password the dev database volume does not have. `init` fails with "the database did not answer in 60 s" unless the shell sets `POSTGRES_PASSWORD=local-only-db-pass`. Either reset the volume or align `.env`.
- UI agent: `docker compose -p pragmati-dev up --build -d` fails at the `proxy` web build on the uncommitted `web/src` work (rollup error). The back-end parts build.
- Data role: three role-name refusals in database functions (above) under the one-user-kind rule.

## Owner feedback rows

- Row 1 (sign-in): backend part fixed in `a4c32b3`, `88639ff` and `268d570`: two demo leads, `primary`, `can`, the client's accent and logo in `GET /api/session/users`, `scripts/seed-demo.mjs` signs in as them. Proof: `tests/api/signin-users.mjs`. The page itself is the UI agent's.
- Row 7 (templates): backend part fixed in `88639ff`: templates with text and criteria, `POST /api/jobs` returns the job with its id, `GET /api/jobs` newest first. Proof: `tests/api/step01-jobs.mjs`.
- Row 9 (one kind of user): backend part fixed in `88639ff`. Proof: `tests/api/signin-users.mjs` (a branch manager writes, 201).

## For the owner's inbox

None.
