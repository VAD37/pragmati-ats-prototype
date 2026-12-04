# Gate 3: production review, server side

Reviewer: cold, 4 Dec. Read at `origin/main` commit `1347b03` in a clean worktree. The server files are the same at `bf3daf4` (the later commits touch `web/` and status files only) and the same as the live commit `8009833`.

Scope: `db/`, `app/`, `deploy/`, `compose.yml`, `Dockerfile`, `.github/`, `tests/api/`, `db/tests/`, `tests/checks/health.ts`. Screens are out.

Classes used here: **fix now** (blocks the next commit of that role), **fix this week** (goes on `issues.md`, the gate's "fix soon"), **accept** (with the reason; the gate's "note"). Effort: S is under an hour, M is half a day, L is more than a day.

## What I did not run

- The SQL tests (`sh db/tests/run.sh`). They need a throwaway database. I read all six files and counted 268 check lines. The pass count of 234 is the core report's, not mine.
- The API tests (`tests/api/`). They write data, and I was allowed to read the live site only. I read every file.
- A failed `init` on the node, and a real AI call. Both are read from code.
- Live, read only: `/api/health` answers `ok`, commit `8009833`, schema built. `/api/events` without a session answers 401. `/mock/switch` and `/metrics` give the front page, not the real route. `/api/openapi.json` answers 404.

## Part A: by command

`node tests/checks/health.ts` in the worktree: **PASS, 14 rows**, exit 0. The raw tools give the same numbers.

| # | Check | Number today | Ceiling | Against zero | Class |
|---|---|---|---|---|---|
| 1 | Types, web (`cd web && npx tsc --noEmit`) | 0 errors | 0 | met | pass |
| 1 | Types, scripts and tests (`npx tsc -p tsconfig.json --noEmit`) | 988 errors: tests/api 87, tests/ux 101, scripts 31, db/tools 89, fixtures 496, evals 18, web/scripts 166 | 115, 101, 31, 95, 496, 18, 166 | not met | fix this week, M: start with `tests/api` (87), the tests that guard the server |
| 1 | Types, Python (pyright 1.1.414, basic) | 54 errors: app 29, evals 25 | 29, 25 | not met | fix this week, M. 10 of the 29 are "may be None" in `app/init/run.py:146-220` and `app/core/db.py:66`; 6 are real type slips in `app/api/screening.py:123,128,348,397,483` |
| 1 | `any` 0, `as` casts 50, suppression comments 24 | 0, 54, 24 | casts and suppressions not met | accept: the ceiling stops growth |
| 2 | `uvx ruff@0.15.15 check app evals` | 10 errors (7 E741, 2 F401, 1 E731) | 10 | not met | fix this week, S: 2 fix themselves with `--fix` |
| 2 | `uvx ruff@0.15.15 format --check app evals` | 48 of 57 files would change | 48 | not met | fix this week, S: one commit that only formats, when no other role has `app/` open |
| 2 | ESLint with strict TypeScript rules | not installed (0 mentions in `package.json`, `web/package.json`) | none | not met | fix this week, M (tooling). The gate asks for it |
| 3 | Tests exist and can fail | Python unit tests: 0 files. API tests that can pass with nothing proved: 4 (see B6). API tests are not in CI | none | not met | fix this week |
| 4 | Dependencies locked | pin problems 0. `uv.lock` installed with hashes (`Dockerfile`). Images pinned by tag, not by digest | 0 | met | accept: tags are enough for a prototype |
| 5 | One source for every shape | 49 routes, 0 with a response model, 0 request models; `body: dict` 15 in `app/api` (27 in all of `app/`); `openapi_url=None` (`app/api/server.py:25`); 33 shapes typed by hand in `web/src/api/types.ts`, again in `api.md`, again in `tests/api/` | 27 | not met | fix this week, M (see B4) |
| 6 (row 6 of health) | SQL built from strings 19; silent `except` 5 | 19, 5 | not met | see B3, B5 |
| 12, 13 | Client names in core 0; pilot words: schema 0, app 11, web 24; shared share 98.5% (77 of 5,218 lines in `app/modules`) | 0; 36, 38, 30; floor 80 | names met | see B1 |

Part A verdict: the command passes because every number sits at its ceiling. Against the gate's own pass line (errors 0) rows 1, 2, 3 and 5 are not met. None is new today, so none is "fix now"; the ceilings hold them.

## Part B: by reading

### B1. General core (gate row 6)

Pilot names in the core: 0. Pilot rules in the schema: 0 found. The third-client SQL test exists and CI requires it (`.github/workflows/ci.yml:54`).

| Finding | Where | Why it matters | Smallest fix | Effort | Class |
|---|---|---|---|---|---|
| The two kept aliases are in the core as said | `app/core/ops/jobs.py:111-112`, `app/api/jobs.py:57`, `app/api/jobs.py:139-142` | Old names stay alive as long as nobody removes them | Remove both when the screens use `external_ref` (commit `bf3daf4` says they now do) | S | fix this week |
| They are not the only pilot shape left: phone and id patterns know one country | `app/core/patterns.py:38-39` (`+84`, 9 or 12 digits), `:53` (employer words in one language) | A client hiring in another country gets identity through the mask (see B3, fix-now 1) | Patterns per locale as a setting, with a wide default | M | fix now for the phone part, this week for the rest |
| Words left in comments and the mock | `app/core/ops/__init__.py:6`, `app/core/modules.py:58`, `app/mocks/server.py:119-127` | Harmless; the mock stands for an outside system | None | - | accept |
| A job belongs to exactly one unit | `db/schema.sql:201` | A post shared by two units cannot be seen by both | A `job_units` table, or accept until a client asks | M | accept: no source asks for it |
| No place for a client's own job fields | `db/schema.sql:873-885` (`module_data` is keyed by person only); the job shape is fixed in `app/api/jobs.py:30-68` | The first client with one extra job field forces a core change | Let `module_data` take a `job_id`; pass `module` fields through the job shape | M | fix this week |
| A module cannot write to an outside system | `app/core/modules.py:62-82`: GET only, and only when the connector base is `"mock"` | "Outside systems" in the interface means one mock read today; the name promises more | Say so in `module_api.py`, or add `outside_send` that writes an outbox row | S to say, M to build | fix this week (say), accept (build) |
| Module handlers run only for three events | `app/core/ops/jobs.py:158,265`, `app/core/ops/people.py:49` are the only `modules.emit` calls | A module that lists any other event in `EVENTS` is never called and nothing says so | At load, refuse a module that names an event the core never emits | S | fix this week |
| The Silico rule can never run | `app/modules/silico/__init__.py:18` reads `accepted_person_ids`; the event `review.confirmed` is written inside SQL (`db/schema.sql:1637`) where no handler runs, and its allowed keys cannot carry a list of people | One of the two client modules is dead code that reads as a working rule | Emit `review.confirmed` from an operation when the link routes are built, and pass ids outside `details` | M | fix this week (before slice B ships) |
| One AI budget for every client | `db/keep.sql:57-65`, `db/schema.sql:1880-1892` | See B3, fix-now 4 | - | - | - |
| Fixed lists a new client may not fit: criteria kinds, application stages, source kinds, link levels, four bands | `db/schema.sql:240,477,165,190,604` | Each is product vocabulary, not a pilot's; a client with other words needs labels only | None now. The allow-list check from the schema review (its check 2) is still not built | S | accept |
| Refusal texts are English in code | `app/core/ops/*.py`, `app/api/*.py` | The screens are in two languages; the server's refusals are in one | Send the code and field; let the screens word it (they already hold `en.ts`, `vi.ts`) | M | accept for now |

**A fourth client, walked: a public university that hires through search committees.**

- Units: faculties over departments. Fits: `units.parent_id` and the `unit_kinds` setting. A post shared by two departments does not fit (one unit per job).
- Vocabulary: unit and reviewer words fit as settings. Criteria such as "publications" or "teaching record" must be typed as `skill`. Four bands and pass, hold, reject are fixed.
- Who sees what: the unit wall and one rank ladder fit a dean and a department head. A committee member from another department has no way in as a user; they must be a guest on a link.
- Who reviews: `review_routes` gives an ordered route per unit. A committee of five voting side by side, with a quorum, has no rule; the module could count answers, but it is never called for the event (see above).
- Outside systems: reading open posts from the HR system fits `core.outside`. Sending the hire back does not (GET only, mock only).
- Job fields: "grant code" or "tenure track" has no column and no module store keyed by job.

Result: rows and settings cover units, words, routes and ranks. Four things need core work: job fields for a module, a write to an outside system, module handlers for events written in SQL, and a job in two units.

**The module interface.** Small: 7 calls, 4 hooks, none named for a client (`app/core/module_api.py:35-65`). Stable so far. Not fully honest in three places: `outside` (above), `on_event` (above), and `restrict_person`, which only one module uses and which is never reached. One more: `app/core/modules.py:133-150` sets the role back to `r_user` by name after a module runs, so a module called from the jobs or AI part would leave the transaction in the wrong role. Fix: remember and restore the role. S, fix this week.

### B2. Boundaries (gate row 7)

Modules beside the core: holds. Both module files import only `app.core.module_api`. Storage only the core touches: holds at the database (row filters and roles). The input gate does not hold in code.

Writes that go around `app/core/ops/` (insert, update, delete or event statements, by file): `app/jobs/intake.py` 25, `app/ai/work.py` 18, `app/ai/scoring.py` 3, `app/api/screening.py` 3, `app/jobs/worker.py` 2, `app/ai/budget.py` 1. Total 52.

| Finding | Where | Why it matters | Smallest fix | Effort | Class |
|---|---|---|---|---|---|
| Intake writes tables directly | `app/jobs/intake.py:99-214` (`unpack`), `:234-281` (`read`) | Half of the write path has no named operation, so a rule added in `ops/` does not cover uploads | Move the two bodies into `app/core/ops/intake.py`; the handlers keep file reading only | M | fix this week |
| The AI part writes facts, roles, reads, criteria and job texts directly | `app/ai/work.py:244-269, 328, 358-367, 426-433` | The same; and the AI role's writes are checked only by the row filters | Operations `store_read`, `store_draft`, `store_judgement` in `ops/`, called by the AI part | M | fix this week |
| The budget change is written by a route | `app/api/screening.py:478-500` | The one money control has no operation and its event is written after the fact by the caller | `ops.set_budget`; write the event inside `budget_set_limit` | S | fix now (part of 4) |
| Two read routes write events | `app/api/screening.py:174-176` (`list.filtered`), `:303-317` (`cv.original_opened`) | A GET that writes is fine as a record of reading, but it is outside the gate | Two small operations, or accept and list them in `system-map.md` | S | accept |
| The worker's sweep updates `run_items` | `app/jobs/worker.py:55-77` | Same | Move into `runstate` | S | fix this week |
| The core imports the AI part | `app/core/ops/work.py:163` imports `app.ai.scoring` | The core depends on a part that depends on the core | Move `scoring.py`, `dates.py`, `tags.py` (pure code) into `app/core/` | S | fix this week |
| An outside call inside an open write transaction | `app/core/modules.py:72` (`httpx.get`, 8 s) called from `ops/jobs.py:118` and `:258` with the job row locked | Four slow answers from the HR system hold all four pool connections (`app/core/db.py:31-36`) and the API stops for everyone | Call the module's check before the transaction opens; pass the answer in | M | fix this week |
| Other outside calls | `app/api/session.py:37` (sign-in mock), `app/ai/client.py:73` (AI provider or mock), `app/init/run.py:214` (mock reset) | None leaves as an event. The AI call is the designed exception; the other two are mocks | Record in `vision.md` that these three are the allowed exits | S | accept |
| A module that fails to load or crashes is skipped, and the action goes on | `app/core/modules.py:33-45`, `:153-170` | If the bank's module breaks, jobs with no budgeted position are accepted, with one log line | When the client's settings say a check is required (`job_ref.required`), refuse instead | S | fix this week |

`vision.md` is out of date on all of this (see B9).

### B3. Security as built

Every signed-in user of a client can now erase a person they can see, stop a run they can see, take back a link, and change the AI budget. The row filters still hold the client wall, the unit wall and the rank ceiling for the first three (SQL tests `40_erase.sql`, `30_functions.sql` cover other client, above rank, signed out). Each action writes an event. No event says which user did it.

| # | Finding | Where | Why it matters | Smallest fix | Effort | Class |
|---|---|---|---|---|---|---|
| 1 | The mask lets most phone numbers through. I ran `mask_cv` on five lines: `+65 9123 4567`, `+44 20 7946 0958` and `(028) 3822 1234` came out unchanged with `scan_ok` true. Of 14 formats tried, 2 were masked | `app/core/patterns.py:38` (same line in `app/ai/patterns.py`); `app/core/ops/work.py:107` gives the mask the person's names but not their stored email and phone | "Identity is hidden before any AI call" is the product's main promise, and the last scan uses the same pattern, so nothing catches it. Intake already finds these numbers with a wider pattern | Use intake's wide pattern for `PHONE`; pass the person's stored email and phone to `mask_cv` and to `scan` as exact values | S | **fix now** (backend) |
| 3 | No event and no receipt names the user who acted | `db/schema.sql:834-850` (`actor_kind`, `actor_role` only), `:863-870` (`by_role`), `:2056` (erase), `:1829` (stop), `:1606` (take back), `:2114` (restrict) | The role guards are gone by the owner's choice; the record is the control that is left, and a role label shared by 20 people is not a record | Add `actor_user uuid` to `events` and `by_user` to `erasure_receipts`, filled from `ctx_user()` in `_event_write`; show it in `GET /api/events` | S | **fix now** (data) |
| 4 | Any user of any client can set the one AI budget, for every client; the event lands only in the caller's client | `db/schema.sql:1880-1892`, `app/api/screening.py:478-500`, `db/keep.sql:57-65` | A user of one client can set the limit to 0 and stop screening for the other; the other client sees nothing in its events. This is the one action that crosses the client wall | Write `budget.changed` inside the function, once per client, with the actor; name who may change it in a setting (`budget_roles`), not in code. A budget per client is the full fix (M) | S | **fix now** (data, backend) |
| 5 | Sign-in has no password and the site is public | `app/api/session.py:156-181`, `db/schema.sql:1431-1443` | Anyone on the internet can do everything above | None for the demo: decision note 008 leaves real sign-in out, and the data is test data | - | accept: say it on the sign-in page; must change before a real row exists |
| 6 | Erase replaces the person's name inside other rows with no word edge | `db/schema.sql:2018-2033` | A person stored as "Lan" changes "plan" and "balance" in other people's notes and reasons; two tags that become the same text break the unique rule and the erase fails | Add `\m` and `\M` around the pattern; skip `tags.name` or handle the clash | S | fix this week |
| 7 | A database refusal for a missing grant becomes a user message with no log line | `app/api/server.py:72-75` | A wrong grant after a schema change looks like "ask an admin" and nobody is told; there is no admin role any more | Log it at error level with the route; reword the text | S | fix this week |
| 8 | Events with a subject but no job or unit are readable by every user of the client | `db/schema.sql:1276-1279`; route `app/api/screening.py:353-382` | A user sees that a person above their rank was erased or split. Names are still filtered by the join, so it is existence only | Add `subject_visible` to the policy for events with a subject | M | fix this week |
| 9 | The functions that step over the row filters run as a superuser | about 40 `SECURITY DEFINER` functions, owner `ats` (`db/schema.sql:1340-2162`) | Works here. On a managed database the owner is not a superuser and FORCE row security would apply to it: untested | A CI job that builds with a non-superuser owner holding BYPASSRLS | M | accept until hosting changes |
| 10 | Module rows are fenced by client only | `db/schema.sql:1283` | A module can read another unit's rows of its own client | Add the unit to the policy when a module stores per-unit data | S | accept |
| 11 | SQL built from strings: 19 places | for example `app/core/ops/jobs.py:199`, `app/core/ops/work.py:69`, `app/core/ops/people.py:46,169`, `app/api/runs.py` | In the ones I read, the joined part comes from a fixed list in code, never from the request. The risk is the next edit | `psycopg.sql.Identifier` for names; the ceiling stays | M | fix this week |
| 12 | An AI reply's value can reach the log | `app/ai/calls.py:119` builds the fault text with the value; `app/ai/work.py:130` logs it | A reply that quotes a CV line puts that line in the log | Log the path and the kind of fault only | S | fix this week |
| 13 | Password fall-backs still chain secrets | `compose.yml:74-76, 95, 122, 142`; `app/init/run.py:236-245` refuses only when `AI_MODE=real` | If `DB_PASS_APP` is unset, the database password is the session secret | Drop the fall-backs; `init` refuses when any of the three is unset on the node | S | fix this week |

Not found: a secret in git (health row 11: 0), a route that returns another client's rows, a public mock route that changes state (`deploy/Caddyfile:44-50` opens `GET /mock/messages` only).

### B4. Shapes and contracts (gate row 5)

Shapes are written by hand in four places: the route code (`app/api/*.py`, dicts built inline), `web/src/api/types.ts` (33 exports), `.agents/docs/architecture/api.md` (347 lines), and `tests/api/*.mjs`. Request bodies are `dict` in 15 routes of `app/api` (screening 10, jobs 3, runs 1, session 1). No Pydantic model exists. `GET /api/job-refs` passes a module's own fields straight through (`app/api/jobs.py:135`).

Smallest step to one source: (1) request models for six write routes first, because bad input there writes rows: `POST /api/jobs`, `PUT /api/jobs/{id}/criteria`, `POST /api/applications/{id}/decisions`, `POST /api/runs`, `PUT /api/budget`, `POST /api/notes`; (2) response models for `Job`, `Run`, `ApplicationRow`, `Session`; (3) write `openapi.json` at build time (keep the public URL off) and generate `web/src/api/types.ts` from it with `openapi-typescript`; (4) a health row that fails when the generated file differs. Effort M. Class: fix this week.

### B5. Error handling and failure (gate row 8)

| # | Finding | Where | Why it matters | Smallest fix | Effort | Class |
|---|---|---|---|---|---|---|
| 2 | One upload can stop the worker for good. A ZIP is unpacked into a list in memory, up to 1 GB, in a container limited to 512 MB. When the worker is killed, the row's lease runs out and the row is claimed again, with no limit on tries | `app/jobs/intake.py:27, 56-82`; `compose.yml` (`jobs` `mem_limit: 512m`); `db/schema.sql:1784-1794` (a `running` row past its lease is always claimable; `attempts` is counted but never checked) | Every later upload of every client waits behind a row that kills the worker each two minutes | In `work_claim`: a row past its lease with `attempts >= 3` is set to `failed` with code `worker_died`, not claimed. In `zip_members`: yield one member at a time and lower `ZIP_UNPACKED_MAX` to 200 MB | S | **fix now** (data, backend) |
| 14 | The lease equals the real AI timeout | `app/core/queue.py:18` (120 s), `app/ai/client.py:66` (120.0 s) | A slow real call is claimed by a second worker while the first still waits: two calls, two charges | Lease 300 s (the SQL default) or timeout 60 s; a health row compares the two | S | fix this week |
| 15 | Failed AI work can never be run again | `db/schema.sql:712` (`UNIQUE (kind, key)`), `:1769-1773`; keys in `app/core/ops/work.py:186`, `app/jobs/intake.py:157-170`; budget stop is "no retry" at `app/ai/work.py:104` | After the budget is raised or the provider is back, the stopped CVs stay stopped; the only way is a full re-screen of the job | A route `POST /api/runs/{id}/retry` that sets `failed` rows of that run back to `ready` and resets `attempts` | M | fix this week |
| 16 | Retries cover about 30 seconds | `db/schema.sql:1802-1812` (3 tries, 10 s and 20 s apart) | A two-minute outage of the AI or the HR system fails every item in flight | Waits of 30 s, 2 min, 10 min for codes marked as outage | S | fix this week |
| 17 | A run can stay "running" for ever | `db/schema.sql:2148-2162` (`work_stuck` sees only items with a failed row); `app/jobs/worker.py:94-103` (the sweep runs only when the queue is idle) | An item whose work row is lost, or a busy queue, leaves a run open with no end and no message | Run the sweep on a timer; end items with no live work row after 15 minutes | M | fix this week |
| 18 | The worker does not stop cleanly | `app/jobs/worker.py:127-138` (no SIGTERM handling) | Every deploy cuts the item in hand; it waits out its lease (2 min) and costs one of its 3 tries | Catch SIGTERM, finish the item, exit | S | fix this week |
| 19 | Silent failures: 5 | `app/jobs/worker.py:44-45` (a missing handler module is skipped, so its kinds are never claimed), `:121-122`, `app/ai/service.py:55`, `app/api/session.py:202`, `app/mocks/server.py:193` | The first one hides a broken import as "nothing to do" | Log each; make the worker exit when a handler it must have is missing | S | fix this week |
| 20 | The upload file is moved before the transaction commits | `app/api/runs.py:75-109` | A failed commit leaves a file in the spool with no row; nothing clears it | Clear spool files older than a day with no `run_uploads` row in the sweep | S | fix this week |
| 21 | Two uploads to one run can take the same number | `app/core/ops/runs.py:60-64` (`max(seq) + 1`, run row not locked) | The second gets a database error, shown as a crash | `_run(cur, run_id, lock=True)` | S | fix this week |
| 22 | Two workers can make the same person twice | `app/core/ops/work.py:52-77` | Two CVs of one new person in the same second are not merged | Take an advisory lock on the key hash | S | accept: the recruiter can merge by upload order; rare |
| 23 | Real mode with no key falls back to the mock | `app/ai/service.py:87-89` | The site would show mock results as real | Refuse to start | S | fix this week |
| 24 | The page limit cuts a CV with no flag; `hidden_dropped` is always 0 | `app/jobs/extract.py:17, 38`; `app/jobs/intake.py:277` | Gate 1 item 5, still open | Flag the item `pages_cut`; count or remove the field | S | fix this week |

Seed scripts. `db/seed/*.sql` run twice gives the same rows (tested, `db/tests/run.sh:27-33`). `scripts/seed-demo.mjs` is not safe to run twice: it has no "already there" check, so each run adds two jobs and a run per client (the CVs are skipped as duplicates). Fix: find the job by title first. S, fix this week.

The AI call order (stored reply, last scan, hold, call, check, settle, store) is sound, and the budget hold is taken before the call. A hold can stay open if the worker dies between hold and settle; it then counts as spent, which is the safe side. Accept.

### B6. Tests (gate row 3)

What each layer proves:

- SQL tests (268 check lines; 234 passing by the core report): the client wall, unit wall and rank ceiling per role on every table; add-only events; sessions and links; queue claim and turn-taking; budget hold and settle; erase over 25 tables; a third client with rows only. This is the strongest layer and CI requires it.
- API tests (13 files): the happy path of steps 1 to 9 and 11 against a running stack with seeded data. They do not run in CI (`.github/workflows/ci.yml` has no job for them), so `live` can move with a broken route.
- Health command: tools at their ceilings, wiring, pins, doc paths, pilot words, shared share. It proves nothing about behaviour.
- Python unit tests: 0.

Backend gate 1, items 5 to 12, checked against the test files, ranked by risk:

| Rank | Item | State | Evidence |
|---|---|---|---|
| 1 | 8, step 4 identity | open, and worse than written | `tests/api/step04-identity.mjs:20` accepts `>= 1` event; line 22 checks the event's text, never the masked CV text. The mask does leak (fix-now 1) and this test passes |
| 2 | 7, step 3 duplicates | open | `step03-duplicates.mjs:25-27` passes on what an earlier run left; line 30 is true whenever the item has no CV |
| 3 | 5, step 2 upload | open | `step02-upload.mjs:8` uses 4 single files, no ZIP, no long CV; the page check at line 20 cannot fail on a short CV |
| 4 | 10, step 6 cost | open | `step06-cost.mjs:9-13` compares two reads of the same table; no test sets the budget to 0 and sees the refusal. The SQL layer does test the hold refusal |
| 5 | 12, step 11 access | open | `step11-access.mjs:23` accepts `>= 1`; the bank case is a job, not a person; the Silico restricted person cannot be tested because the rule never runs (B1) |
| 6 | 6, step 1 jobs | half closed | An unknown outside id is now refused and tested (`step01-jobs.mjs:23-24`). A run on an unconfirmed job is still never tried (no test holds `criteria_not_confirmed`); a job from a file is untested |
| 7 | 9, step 5 list | open | Quotes are compared line for line (good), but no CV in the test has a quote on page 3 or later; AI usage is not compared with the scored count |
| 8 | 11, step 9 decisions | open, low risk | `step09-decisions.mjs:23-24`: 405 or 404 on PUT shows no route, not add-only rows. The database trigger is what holds it |

The five functions that most deserve a unit test, all pure, no database:

1. `app/core/mask.py: mask_cv` (with `find_name`): the product's main promise. Cases: 14 phone formats, names with tone marks, an instruction line.
2. `app/ai/scoring.py: score` and `band_of`: the band a recruiter sees. Cases: a must not found, a must not checked, half of the nice-to-haves.
3. `app/ai/dates.py: months`: overlapping roles, an open end, a role with no start.
4. `app/jobs/intake.py: zip_members`: too many files, a high ratio, a lying header, a path in a name.
5. `app/ai/calls.py: check`: the reply checker that stands between the AI and the tables.

Next two: `app/core/jobtext.py: clean`, `app/modules/carbon/__init__.py: band_of`.

### B7. Deploy and run (gate row 9)

| Finding | Where | Why it matters | Smallest fix | Effort | Class |
|---|---|---|---|---|---|
| A change to `schema.sql`, `keep.sql` or any seed file drops `public` and rebuilds it | `app/init/run.py:108, 139-142, 267-272`; `db/schema.sql:46` | Fine for test data. With one real row, a one-line seed edit pushed to `main` erases every job, CV and decision. Nothing checks | Now: `init` refuses to rebuild when `public` holds rows the seed did not make, unless `ALLOW_REBUILD=1`. Before the first real row: numbered migration files and a `schema_version` table | S now, L later | fix this week (the guard) |
| `keep.sql` never changes a table that exists | `db/keep.sql` (`CREATE TABLE IF NOT EXISTS` only) | A new column in the spend ledger never reaches the node; the code then fails on it | Add `ALTER TABLE ... ADD COLUMN IF NOT EXISTS` lines beside each change; a health row checks | S | fix this week |
| No backup | `compose.yml` (volume `db-data` only) | The spend ledger and every decision live on one Pi | A nightly `pg_dump` to a second volume, 7 kept | S | fix this week |
| CI does not run the API tests before `live` moves | `.github/workflows/ci.yml` (jobs health, sql, image, live) | A route that 500s reaches the demo | A job that starts the stack with the mock AI, seeds, runs `node tests/api/run-all.mjs` | M | fix this week |
| A CI step name says the opposite of what it does | `.github/workflows/ci.yml:46, 52` say "reported, not required"; line 54 requires it | The next reader trusts the name | Rename | S | fix this week |
| Health checks on 2 of 7 services | `compose.yml` (`db`, `api` only) | A dead worker or AI part shows as "up"; uploads wait with no signal | A `/health` check on `jobs`, `ai`, `mocks`; the queue's oldest ready row age in `/api/health` | S | fix this week |
| No rollback command | `deploy/deployer.sh` | Moving `live` back works for code, but an older schema hash drops the data again | Document it; solved by migrations | S | accept until migrations |
| The API answers 502 for about 30 seconds on each deploy | core report | Seen by a tester mid-task | Start the new api before stopping the old, or accept | M | accept for a demo |
| Memory limits | `compose.yml`: 1,856 MB of limits for the app, 2,368 MB with tunnel and deployer | Fits a Pi 5. The one misfit is the ZIP (fix-now 2) | - | - | pass |
| Logs | json-file, 10 MB x 3 per service | Enough. No request id ties an API line to a worker line | Pass the work row id and run id in every log line | S | accept |

A failed image build keeps the old version (the deployer builds before it swaps). A failed `init` runs the rebuild in one transaction and leaves the tables as they were (`app/init/run.py:270`); I did not test what the dependent services do then.

Adding staging: the second Pi (rpi4) runs the same `deploy/compose.yml` with `DEPLOY_BRANCH=main` and its own `PUBLIC_HOST` and tunnel. CI then moves `live` only after the API tests pass against staging. Effort M. No code change is needed; the deployer already reads the branch from the environment.

### B8. Growth (gate row 11)

1,000 CVs in a quarter and 100 CVs in two days are small for this design. Nothing breaks at that size. What bends first, in order:

| Finding | Where | Why it matters | Smallest fix | Effort | Class |
|---|---|---|---|---|---|
| List routes run a set of queries per row, and pages poll them | `app/api/jobs.py:30-68, 208` (4 to 5 queries per job), `app/api/screening.py:89` (one quote query per application), `app/api/runs.py:26-42` (9 sub-queries per run) | 200 applications is 200 queries per page load, each through per-row visibility functions, on a pool of 4. **This is the one thing most likely to hurt at ten times the data** | One query with joins per list; quotes fetched with `= ANY(ids)` | M | fix this week |
| The claim query counts running rows per candidate, with no index on `work(run_id)`; done rows are never removed | `db/schema.sql:1784-1788, 714` | Each claim reads more as the table grows | `CREATE INDEX work_run_running ON work (run_id) WHERE state = 'running'`; delete done rows after 7 days | S | fix this week |
| The pool is 4 and one helper takes a second connection while holding one | `app/core/db.py:31-36`; `app/core/errors.py:26-40` (`blocked()`) | Four blocked requests at once wait on each other until the 5 s timeout | Write the blocked event on a savepoint of the caller's connection | S | fix this week |
| Text lines inserted one statement per line | `app/jobs/intake.py:261-264` | A 300-line CV is 300 round trips | `executemany` or `COPY` | S | accept until volume |
| CV bytes are stored in the database | `cv_files.bytes` | 1,000 CVs is about 300 MB: fine. 10,000 makes every backup 3 GB | Move to a file volume with the hash as name when backups hurt | L | accept |
| The limit text is fixed while the limit is a setting | `app/core/ops/runs.py:39-42` | Set `open_runs` to 5 and the refusal still says "Two batches" | Put the number in the text | S | fix this week |

A check that would catch the first: an API test that counts statements per list request (a counter in `db.tx`, read in a test header) and fails above 10.

### B9. Maintainability (gate row 10)

| Finding | Where | Smallest fix | Effort | Class |
|---|---|---|---|---|
| Two files over 400 lines, each mixing concerns | `app/api/screening.py` (545: list, CV text, file, events, notes, tags, cost, budget, home), `app/ai/work.py` (441: call order plus three handlers) | Split `screening.py` into `applications.py`, `cost.py`, `events.py`; split `ai_call` from the handlers | M | fix this week |
| Nine functions over 60 lines | `intake.unpack` 116 (`app/jobs/intake.py:99`), `ops.work.mask_cv` 79, `ai.work.ai_call` 79, `ops.jobs.make_job` 75, `ops.work.score_cv` 74, `scoring.verdict` 72, `rules.read` 72, `screening.applications` 67, `ai.work.handle_draft` 67 | `unpack` first: it reads a file, checks limits, finds duplicates, writes six tables and adds work in one transaction | M | fix this week |
| The same pattern list in two files, kept in step by hand | `app/core/patterns.py:12-48` and `app/ai/patterns.py` | One file in `app/core/`; the AI part imports it. Fix-now 1 must change both until then | S | fix this week |
| The same event helper three times | `app/jobs/intake.py:85-91`, `app/ai/work.py:57-60`, `app/core/runstate.py:16-21` | Keep `runstate.event` | S | fix this week |
| A fact read from the shape of a key | `app/core/ops/work.py:172`: "judged" means the key holds three colons | Put `judged: true` in the payload | S | fix this week |
| A hand list of tables that hold a CV id, while `split_person` reads the catalog | `app/core/ops/work.py:49` | Use the same catalog walk; a new table is then never missed in a merge | S | fix this week |
| Dead code | `app/core/ops/work.py:277-279` (a branch that only passes), `app/modules/silico/__init__.py:13-20` (B1), `"new_calls": 0` as a fixed value in `app/core/ops/jobs.py:281` | Remove or make true | S | fix this week |
| Comments and docs that are no longer true | `app/jobs/intake.py:5-6` (says the mask is not built); `app/CLAUDE.md:12` (says the AI part is a stub); `app/core/CLAUDE.md` (does not list `ops/`, `mask.py`, `patterns.py`, `jobtext.py`, `runstate.py`); `.agents/docs/architecture/vision.md:15, 29, 36` (reviewed against `ecf7334`; says no modules and no handlers exist); `api.md:14, 328` (still gives each route a staff role and keeps `role_not_allowed`); `events.md:33` (lists `bank_manager`, `client_manager` as roles) | One doc pass by the architecture role; the health doc row gains a check for the route role letters | M | fix this week |
| A message that points at nobody | `app/api/server.py:74-75`: "Ask an admin" when no admin role is left | Reword | S | fix this week |

No finding here is "fix now".

## Earlier findings: closed, open or worse

**`stack-review.md`**

| # | Finding | Now |
|---|---|---|
| 1 | Nothing between an edit and live | **Closed.** Pre-commit hook, health command, CI, `live` moved by CI only. Left over: the API tests are not in CI |
| 2 | The API contract is typed four times; 13 `body: dict`; no models | **Open, slightly worse.** 15 in `app/api` (27 in `app/`), 0 models, 49 routes with no response model |
| 3 | `tsc` is run by nothing | **Closed** for web (0 errors). Scripts and tests: checked, 988 errors held by ceilings |
| 4 | No Python type checker | **Closed as a tool, open as a number:** 29 in app, 25 in evals |
| 5 | No unit tests for scoring, rules, dates, mask | **Open.** 0 Python test files. The mask gap found today is what such a test finds |
| 6 | Python pinned one level deep | **Closed.** `uv.lock`, installed with hashes |
| 7 | Suppression comments for tools that do not run | **Open.** ESLint is still not installed; 24 comments held by a ceiling |
| 8 | Untyped JS tooling | **Half closed.** Typed, at a ceiling |
| 9 | Docs claim controls that do not exist | **Half closed.** 5 missing paths and 2 unbacked claims held by a ceiling; new drift in B9 |
| 10 | Password fall-backs chain secrets | **Open.** `compose.yml:74-76, 95, 122, 142` unchanged |
| 11 | `noUncheckedIndexedAccess` off | **Half closed.** On in the root `tsconfig.json:14`; still off in `web/tsconfig.json` (screens) |
| 12 | SQL joined from strings in 27 places | **Open, better:** 19, held by a ceiling |
| 13 | No migrations | **Open, wider.** A seed change alone now also drops the data; `keep.sql` cannot change a table |
| 14 | Small ones | Copied `md5id` is still copied (`scripts/seed-demo.mjs:16`, `tests/api/lib.mjs`). Blocking file writes in async handlers: not rechecked |

**`core-schema-review.md`**

| Item | Now |
|---|---|
| Class C items 1 to 10, 12, 13 (pilot names, roles and rules in the schema) | **Closed.** Schema pilot words 0; client names in the core 0 |
| Class C 11 (`clients.module`, one module name per client) | **Open by choice.** Fine until a client needs two |
| Class C 14 (pilot words in the screens) | Out of scope here: 24 in `web/`, ceiling 30 |
| Flat units | **Closed.** `units.parent_id`, tested with a tree |
| Reviewers with no unit and no order | **Closed.** `review_routes` |
| Staff role guards in functions | **Closed, and it opened fix-now 3 and 4:** with the guards gone, the record of who acted is the control, and it holds a role only |
| One AI budget for all clients | **Open, worse in effect:** any user of any client can now change it (fix-now 4) |
| Module handlers run only for events the API writes | **Open.** Three emit points; the Silico handler is dead |
| Section 7 check 1 (pilot-word scan) | **Built:** health row 12 |
| Check 2 (allow-list of value lists) | **Not built.** 51 `IN (...)` lists in the schema today |
| Check 3 (third-client tests) | **Built.** SQL part required by CI; the API part exists but is not in CI |
| Check 4 (module interface names) | **Not built.** By hand: 0 pilot words in 7 calls; `restrict_person` has one user |
| Check 5 (module imports) | **Not built.** By hand: both modules import only `module_api` |
| Check 6 (shared share) | **Built:** health row 13, 98.5% |
| Checks 7 and 8 (class on every schema change; schema against `DONE.md`) | **Not built.** The core report lists its decisions; no script reads them |

## (a) The ten to fix first, in order

1. Mask every phone format, and the person's own stored email and phone (fix-now 1). S.
2. Stop one bad upload from stopping the worker: a limit on claims per row, and ZIP members read one at a time (fix-now 2). S.
3. Put the acting user on every event and every erasure receipt (fix-now 3). S.
4. Budget change: an event in every client with the actor, and a setting for who may change it (fix-now 4). S.
5. Run the API tests in CI before `live` moves; rename the step that says "not required". M.
6. Make `init` refuse to drop a database that holds rows the seed did not make; add a nightly dump. S.
7. Repair the tests that cannot fail (steps 3, 4, 11: exact counts, read the masked text) and add the two missing refusals (budget at 0, run on an unconfirmed job). M.
8. The first five Python unit tests (`mask_cv`, `score`, `months`, `zip_members`, `calls.check`), wired into the health command and CI. M.
9. Timing: no outside call inside an open write transaction; a lease longer than the longest outside timeout; retries that outlast a two-minute outage. M.
10. Request models for the six write routes, then the web types generated from the server's schema. M.

Next after these: a retry route for failed AI work, the list-route queries (B8), moving intake and AI writes into `app/core/ops/`, the Silico handler, the password fall-backs, the doc pass.

## (b) Standing checklist for gate 3 reviewers (paste into `gates.md`)

1. Work in a clean worktree of `origin/main`; run `node tests/checks/health.ts`; paste the 14 rows; report each number against its ceiling and against zero.
2. `grep -rnE "insert into|update [a-z_.]+ set|delete from" app/api app/jobs app/ai | wc -l`: writes outside `app/core/ops/`. Not above the last count (52 on 4 Dec).
3. `grep -rn "httpx\." app --include=*.py`: every outside call. Each is on the allowed list, has a timeout, and is not inside an open write transaction.
4. `grep -n "^import\|^from" app/modules/*/__init__.py`: only `app.core.module_api`. For each module handler, find the `modules.emit` call that reaches it.
5. For every action a user can take that removes or stops something (erase, stop, take back, budget, split): read its event row and check it names the user, not only the role.
6. Run the mask on a line with a phone number, an email and a name from three countries; nothing may come out unchanged with `scan_ok` true.
7. Queue: read `work_claim` and `work_fail`. Ask: what happens to a row whose worker dies every time? Compare the lease in `app/core/queue.py` with the longest timeout in `app/ai/client.py` and `app/core/modules.py`.
8. `git diff <last gate>..HEAD -- db/schema.sql db/keep.sql db/seed`: for each change, say what it does to a database that already holds data.
9. Open each test file touched by the diff: find one way it passes with the feature broken (`>=` where a count is exact, a branch that passes on leftovers, a check of the wrong field).
10. `wc -l app/*/*.py app/*/*/*.py | sort -rn | head`: any file past 400 lines needs a reason; open the three longest functions.
11. Pick one list route in the diff and count its queries per row returned.
12. Read each `CLAUDE.md` and architecture doc beside a changed file: one sentence that is no longer true is a finding.

## (c) Rows to add to `tests/checks/health.ts`

| Row | Counts | Today | Rule |
|---|---|---|---|
| 15 | Python unit test files run by `uv run pytest` | 0 | a floor that only goes up; first floor 5 |
| 16 | Write statements in `app/api`, `app/jobs`, `app/ai` (outside `app/core/ops/`) | 52 | ceiling, only down |
| 17 | Routes with no response model; routes with a `dict` body | 49; 15 | ceiling, only down |
| 18 | Queue lease minus the longest outside timeout, in seconds (`app/core/queue.py`, `app/ai/client.py`, `app/core/modules.py`) | 0 | must be 30 or more |
| 19 | Imports in `app/modules/**` other than `app.core.module_api`; events a module names that no `modules.emit` call sends | 0; 1 | both 0 |
| 20 | Services in `compose.yml` with no `healthcheck` (leaving out `init`) | 5 | ceiling, only down |
| 21 | Tables in `db/keep.sql` whose columns differ from the last commit with no `ADD COLUMN IF NOT EXISTS` line | 0 | 0 |
| 22 | Files in `app/` over 400 lines | 2 | ceiling, only down |
| 23 | API test files not run by any CI job | 13 | 0 |

The mask check (checklist line 6) belongs in the unit tests of row 15, not in a count.

## Verdict by gate row

| # | Check | Result | Class |
|---|---|---|---|
| 1 | Types | web 0; scripts 988; Python 54; all at ceilings | fix this week |
| 2 | Lint and format | ruff 10; 48 files unformatted; no ESLint | fix this week |
| 3 | Tests | 0 Python unit tests; 4 API tests that cannot fail; API tests not in CI | fix this week |
| 4 | Dependencies | 0 unpinned | pass |
| 5 | One source for shapes | 4 hand-written copies; 15 `dict` bodies in `app/api`; 0 models | fix this week |
| 6 | General core | names 0; one country's phone format in the core (`app/core/patterns.py:38`); dead Silico rule; no job fields for a module | 1 fix now (item 1), rest this week |
| 7 | Boundaries | 52 writes outside the operations; 1 outside call inside a write transaction; modules clean | fix this week |
| 8 | Errors handled | worker can be stopped for good (`db/schema.sql:1784-1794`, `app/jobs/intake.py:56-82`); 5 silent excepts; 19 built SQL strings | 1 fix now (item 2), rest this week |
| 9 | Deploy and run | rebuild drops data with no guard; no backup; health on 2 of 7 services; password fall-backs | fix this week |
| 10 | Maintainability | 2 files over 400 lines; 9 functions over 60; 6 stale docs | fix this week |
| 11 | Growth | per-row queries in list routes (`app/api/jobs.py:208`, `app/api/screening.py:89`); check proposed (statements per request) | fix this week |
| - | Security as built | no acting user on events (`db/schema.sql:834-850`); budget crosses the client wall (`db/schema.sql:1880-1892`) | 2 fix now (items 3, 4) |

Fix-now items:

1. The mask lets most phone numbers through to the AI and to masked views. `app/core/patterns.py:38`, `app/core/ops/work.py:107`. Backend. S.
2. One upload can stop the worker for good: a ZIP held in memory past the container's limit, and a queue row with no limit on claims. `app/jobs/intake.py:27, 56-82`; `db/schema.sql:1784-1794`. Backend and data. S.
3. No event and no erasure receipt names the user who acted, while every signed-in user may erase, stop, take back and change the budget. `db/schema.sql:834-850, 863-870`. Data. S.
4. Any user of any client can change the one AI budget for every client, and the other clients get no event. `db/schema.sql:1880-1892`; `app/api/screening.py:478-500`. Data and backend. S.

GATE 3: FAIL (4 fix-now items)
