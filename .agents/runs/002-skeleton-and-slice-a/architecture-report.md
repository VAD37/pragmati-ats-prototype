# Report: architecture, round 002, fix step

Fix step, no plan. The security owner's 38 rows, the orchestrator's ruling on conflict 2 and the product owner's four gaps, closed in the six files of `.agents/docs/architecture/`. Nothing was run: no code is mine. Builders: the four change lists below are all you need.

Rows fixed: 1 to 24 (three with a part left open: 9, 10, 24), and 25, 31, 32, 33, 34, 36, 37. Rows accepted for the demo, in whole or in part: 26, 27, 28, 29, 30, 35, 38. They are in `security-design.md` section 7, "Known and accepted".

## Row, fix, file and section changed

| Row | Fix | File and section |
|---|---|---|
| 1 | New functions `link_make`, `link_take_back`, `link_confirm`. `link_make` and the three guest functions refuse a level not in `link_levels_offered`, and `original` always. The preview route refuses the same, with `level_not_offered` | `tables.md` 4. `api.md` slice B, 4. `security-design.md` Q5 |
| 2 | `job_texts` filter is JOB for users, client for `r_jobs` and `r_ai`. Test: row count per seeded user on every table of both schemas | `tables.md` 3 "Jobs". `security-design.md` Q1 test |
| 3 | `access.blocked` is read by an admin only. No counter is kept for it. `hidden_match` writes the event itself and returns nothing | `tables.md` `events`, 4. `events.md` 1, 3. `api.md` `/api/ops`. `security-design.md` Q1 |
| 4 | `api` makes the code and password and posts the two messages itself, in the transaction that makes the link. `link_send` is gone as a work kind and a run kind. Box down: the transaction rolls back and no link is made | `system-map.md` 2, 4. `mocks.md`. `events.md` `message.sent`. `tables.md` `runs`, `work`. `api.md` slice B |
| 5 | A job text is cleaned before it is stored: pay and contact lines dropped, layer 1, the client's and units' names and listed employers replaced | `security-design.md` Q3 "Job text". `tables.md` "Jobs". `api.md` `POST /api/jobs` |
| 6 | `POST /api/runs/{id}/stop` and `run_stop`. `work_claim` takes turns between runs. A run closes 30 minutes after it opens | `api.md` slice A, "Runs". `tables.md` 4. `system-map.md` 4. `events.md` `run.stopped`. `security-design.md` Q6 |
| 7 | 1.5 GB of stored CV files per client, checked by `unpack`; refusal `storage_full` | `security-design.md` Q6. `system-map.md` 4. `api.md` 4. `tables.md` settings |
| 8 | Guest routes name a person by a token worked out from a per-link random key, never by position | `tables.md` `links`, 4. `api.md` slice B. `security-design.md` Q5 |
| 9 | `jobs` runs the instruction patterns in the mask step and marks lines `held_back`; the `r_ai` row filter hides them. Evidence on an instruction line is dropped. Four AI-written fields are cut and checked. `short_line` is never on a guest page. Left open: a line no pattern matches | `tables.md` `cv_masked_lines`, card. `security-design.md` Q7, 7. `events.md` |
| 10 | The capitalised-run rule on every line quoted at the anonymous level and on titles. A quote that fails the scan shows its place only. `mask_spans` readable by users, so `api` can build the view. Left open: uncapitalised misses | `security-design.md` Q3, 7. `tables.md` `mask_spans` |
| 11 | `r_ai` row filter on `cv_masked_lines`: that CV's `scan_ok` is true | `tables.md` "CVs" |
| 12 | No name found: `scan_ok` false, no call, `no_name_found`. The recruiter types the name (`PUT /api/persons/{id}/name`) and the mask runs again | `security-design.md` Q3. `api.md` slice A. `events.md`. `system-map.md` 4 |
| 13 | The ruling: one message box per browser session, named by a `box` cookie | `mocks.md`. `api.md` 1, slice B. `security-design.md` 1, Q5 |
| 14 | The visitor address is `CF-Connecting-IP`, passed on by the proxy only from the tunnel | `security-design.md` Q5. `api.md` 1. `system-map.md` 2 |
| 15 | `keep.eval_results` gets `client_id` and `person_id` with delete-cascade; on the walk | `tables.md` "Kept". `security-design.md` 3 row 13 |
| 16 | `run_uploads.file_name`, emptied by `unpack`. Never in `work.payload` | `tables.md` "Runs and work". `security-design.md` 3 row 15 |
| 17 | The erase sweeps `notes.body`, `decisions.reason`, `link_answers.comment`, `overrules.reason`, `tags.name` on other rows of the client | `security-design.md` Q2, 3 row 3 |
| 18 | Proxy and services log the path without the query. `db` runs with four log settings so it prints no row and no statement. A walk row for container logs | `api.md` 1. `system-map.md` 2. `security-design.md` Q8, 3 row 23 |
| 19 | The erase deletes the person's work first. A late reply is refused by the foreign key. A waiting ZIP is not searched; the receipt counts `uploads_waiting` | `security-design.md` Q2, 3 rows 2, 21, 22 |
| 20 | `unit_id` on `notes` and `tag_links`, filtered by the user's units | `tables.md` "Notes and tags". `api.md` slice C |
| 21 | `events` filter: `unit_id` in the user's units where it is set | `tables.md` `events`. `events.md` 1, 2 |
| 22 | One rule for every function: it refuses unless each id is in the caller's client and visible to the caller. `fence_person`: `r_module` only | `tables.md` 4 |
| 23 | Users read money and counts from `keep`, by column grant: no band, verdict, person id or event key. No user read on `keep.eval_results` | `tables.md` "Kept" |
| 24 | `jobs_login`, which can become `r_jobs` only. The child gets bytes in and lines out, an empty environment. `sort` and `group_by` are fixed lists. Left open: `r_jobs` reads both clients | `tables.md` 2. `system-map.md` 2, 9. `api.md` 1. `security-design.md` Q1, Q6 |
| 25 | A timed request carries `X-Background: 1` and does not renew the session | `api.md` 1. `tables.md` 4 `session_get` |
| 26 | One budget change a minute, 10 erases an hour, `slow_down`. The rest accepted | `security-design.md` Q6, 7. `api.md` |
| 27 | Job text 20,000 characters, 30 drafts an hour. The daily cap is accepted as off | `security-design.md` Q6, 7. `api.md` |
| 28 | The line on the upload screen. The nightly reset is accepted as not built | `security-design.md` Q6, 7 |
| 29 | Accepted | `security-design.md` 7 |
| 30 | The cost panel lists only runs the caller can see, plus one `other_runs` line. Operations counters by the caller's client code. One budget total for both clients is accepted | `api.md` `Cost`, `/api/ops`. `system-map.md` 6. `security-design.md` 7 |
| 31 | A module gets a `core` object of named calls, never a session | `system-map.md` 5. `security-design.md` Q9 |
| 32 | 256 MB per child. A part inside a Word file is read at most 20 MB | `security-design.md` Q6. `system-map.md` 2 |
| 33 | The download name is made by the server. `nosniff` | `api.md` "Quick look, text, file" |
| 34 | Each part's environment lists only its own names. `init` refuses equal or default passwords when `AI_MODE=real` | `system-map.md` 9 |
| 35 | Accepted | `security-design.md` Q2, 3 row 27, 7 |
| 36 | An event with no client is read by an admin | `tables.md` `events`. `events.md` 1 |
| 37 | `link_result` checks the state again under a row lock and refuses a right password on a link that is not live | `tables.md` 4. `security-design.md` Q5 |
| 38 | The erase dialog shows the CV count and sources first. The merge rule is accepted | `security-design.md` 7 |
| Walk: vacuum | No service runs a vacuum. Person tables get two autovacuum settings. Deleted rows on disk are listed as out of reach | `tables.md` 1. `security-design.md` Q2, 3 row 28 |
| Walk: all stores | The walk now has 29 rows and names every table of both schemas | `security-design.md` 3 |
| Product gap 1 | `pages_found` = `pages_read` + `pages_image` + `pages_unreadable`. "Flagged" means the last two | `events.md` `cv.read`. `api.md` "Runs" |
| Product gap 2 | `cv.failed` is written at steps 2, 4 and P4: one per failed run item | `events.md` |
| Product gap 3 | `job_file_too_large` (10 MB). `file_too_large` is the 95 MB upload only | `api.md` 4 |
| Product gap 4 | `already_answered` (409) and `level_not_offered` (403) | `api.md` 4, slice B |

Where my fix is not the report's, and why:

- Row 4: no "not sent" link. The request rolls back, so there is no half-made link and no new state.
- Row 8: the token is worked out, not stored. A stored token needs a new table with `person_id`.
- Row 13: a cookie, not `?box=` and a `Session` field. The box id is then in no address, no log and no script, and it survives a change of user.
- Row 23: column grants, not a PERSON filter. Users need only money and counts.
- Row 5: a contact line is dropped whole, so the contact's name goes with the phone.
- Walk, vacuum: PostgreSQL does not allow a vacuum inside a function. Autovacuum settings do the job.
- Row 27: no $2 daily cap. It could stop the 1,000-CV run.

## Change list for data (`db/schema.sql`, `db/keep.sql`, seed, tests)

`db/schema.sql`:

1. Login: add `jobs_login` (login, no inherit). `GRANT r_jobs TO jobs_login`. `REVOKE r_jobs FROM app_login`: it keeps `r_gate`, `r_user`, `r_guest`, `r_module`.
2. `job_texts` policy: `r_user`: client and `job_visible(job_id)`. `r_jobs`, `r_ai`: client only.
3. `cv_masked_lines`: add `held_back boolean not null default false`. Policy for `r_ai`: client, and `held_back` is false, and that CV's `cv_masked.scan_ok` is true.
4. `mask_spans`: `GRANT SELECT` to `r_user`, policy `person_visible(person_id)`.
5. `notes`, `tag_links`: add `unit_id uuid not null` (to `units`). `r_user` policy: as now, and `unit_id = ANY (ctx_units())`. Insert check: it equals the job's `unit_id` when `job_id` or `application_id` is set.
6. `links`: add `people_key bytea not null`. `r_user` has no column grant on `people_key`, `pw_salt`, `code_hash`, `pw_hash`.
7. `runs.kind`: drop `link_send` from the check.
8. `run_uploads`: add `file_name text null`.
9. `events` policy for `r_user`: (client, and `job_id` null or visible, and `unit_id` null or in `ctx_units()`, and `name <> 'access.blocked'` or `ctx_role() = 'admin'`) or (`client_id` is null and `ctx_role() = 'admin'`).
10. Every table with `person_id`: `autovacuum_vacuum_threshold = 1`, `autovacuum_vacuum_scale_factor = 0`.
11. Every function: `SET search_path`; refuses unless each id it is given is a row of `ctx_client()` that `job_visible` or `person_visible` would show; executable only by the roles listed in `tables.md` section 4.
12. New `link_make(job_id, reviewer_id, level, code_hash, pw_hash, pw_salt)`, `r_user` recruiter or admin: checks the job, the reviewer and the level (`link_levels_offered`; never `original`), makes `people_key`, sets `sent_at` and `ends_at`, writes `link.made`.
13. New `link_take_back(link_id)` and `link_confirm(link_id)`, `r_user` recruiter or admin, job visible.
14. `guest_person(token text)`, `guest_answer(token text, value, comment)` replace the `int` forms. Token: first 16 hex characters of `sha256(people_key || application_id::text)`. `guest_shortlist()` returns it. All three refuse when the link's level is not in `link_levels_offered` or is `original`. A second answer on a person raises `already_answered`.
15. `link_result`: `SELECT ... FOR UPDATE` on the link, check the state again, refuse when not live or ended even if `ok`.
16. `session_get(token_hash, renew boolean)`: moves `last_seen_at` only when `renew`.
17. `work_claim`: order ready rows by the count of `running` rows of the same `run_id`, then `id`. `work_add` as `r_user`: only kinds `unpack`, `job_file`, `ai_draft`, `mask`, `score`, for a run, job or person the caller can see.
18. New `run_stop(run_id)`, `r_user` recruiter or admin: `status = stopped`, `closed_at`, delete the run's `ready` work, unfinished items `failed` with `run_stopped`, spooled uploads `refused`, `file_name` null, writes `run.stopped` (`dropped`).
19. `fence_person`: revoke from `r_user`. `r_module` only; person and unit of the module's client.
20. `hidden_match`: writes `access.blocked` itself, returns void.
21. `split_person`: recruiter or admin, CV visible.
22. `erase_person`: admin, person of the caller's client. Order: count; count `uploads_waiting`; delete the person's `work`; replace matches with `[erased]` in `notes.body`, `decisions.reason`, `link_answers.comment`, `overrules.reason`, `tags.name` on the client's other rows (rule: `security-design.md` question 2); set `run_uploads.file_name` null on the person's runs; delete the person; receipt; event. No vacuum.

Seed:

23. `event_keys`: `run.stopped` (`dropped`), `person.name_typed` (no keys), `cv.identity_hidden` + `held_back`, `cv.instruction_flagged` + `by`.
24. `upload_limits`: add `stored_bytes_max` 1610612736, `job_text_chars_max` 20000, `drafts_per_hour` 30, `run_open_minutes` 30.
25. Each admin has every unit of its client in `user_units` and the client's top pay rank. Step P1 needs it now that events are filtered by unit.

`db/keep.sql`:

26. `keep.eval_results`: `client_id`; `person_id uuid null` to `persons` with delete-cascade; `golden_pair_id` with delete-cascade. Revoke `SELECT` from `r_user`.
27. `keep.golden_pairs`: revoke table `SELECT` from `r_user`; grant `SELECT (client_id, model, cost_usd, stored_at)`.
28. `keep.ai_usage`: revoke table `SELECT` from `r_user`; grant `SELECT` on every column but `subject_key` and `call_key`.
29. Reset: also set `person_id` to null on `keep.eval_results`. After a rebuild of `public`, add the foreign keys from `keep` to `persons` again.

Tests:

30. As each seeded user: row count of every table of both schemas against an expected count.
31. Each function with another client's id, a hidden job's id, a fenced person's id: refused. `fence_person` as `r_user`: refused. `jobs_login` asking for `r_user`: refused.
32. `link_make` as Silico with `masked`, and with `original` for anyone: refused. 50 wrong passwords at once: `wrong_tries` is 5. A guest answer after the shortlist changed lands on the same person.
33. `r_ai` on `cv_masked_lines`: 0 rows for a CV with `scan_ok` false; no `held_back` line.
34. A manager cannot read `access.blocked`. A user of one pod cannot read another pod's note, tag or unit event.
35. Erase: the planted name in another person's note, reason and comment is gone; `keep.eval_results` has 0 rows for the person.

## Change list for backend (`app/`)

1. `app/core/config.py`, `db.py`: `jobs` logs in as `jobs_login` with `DB_PASS_JOBS`. `api` never takes `r_jobs`. `app/init/run.py`: set the third password; with `AI_MODE=real` refuse to start when two passwords are equal or a local-only default; add the `keep` foreign keys again after a rebuild.
2. `app/jobs/`: open a file only in a child process: bytes in and lines out through pipes, an empty environment, 256 MB at most, 20 seconds. Read a part inside a Word file to 20 MB at most, counting as it reads. Run no vacuum.
3. Links: `api` makes the code and the password, calls `link_make`, posts the two messages to `mocks` with the caller's `box`, all in one transaction, 8 second wait each. A failed post: roll back, `outside_system_down`. Remove the work kind and run kind `link_send`. Never put a code, a password or a file name in `work.payload`.
4. `box` cookie: set on `POST /api/session` when missing (32 random hex, not readable by scripts, HTTPS only, same-site, path `/`, no end date). Keep it through sign-out. `app/mocks/`: boxes by id; `POST /mock/messages` needs `box`; `GET /mock/messages` reads the cookie and returns that box only; 200 messages a box, 500 boxes.
5. Guest routes take `{token}`, not `{n}`. Map `already_answered` (409) and `level_not_offered` (403). The preview route `GET /api/jobs/{id}/shortlist?level=` refuses a level not offered.
6. A request with `X-Background: 1` calls `session_get` with `renew` false.
7. Logs: method, path without the query, status, time. No query, body, cookie or header.
8. `sort` and `group_by`: fixed lists in code mapped to SQL written in code; anything else `bad_request`. No request text in SQL.
9. Runs: `POST /api/runs/{id}/stop`. The sweep closes a run 30 minutes after it opened. `X-File-Name` goes to `run_uploads.file_name`; `unpack` copies it to `cvs.file_name` and sets it to null. `unpack` refuses a file with `storage_full` when the client's sum of `cvs.bytes_size` would pass `stored_bytes_max`.
10. Job text: one cleaning function in `app/core/`, used by `api` and by `job_file` in `jobs`, before `job_texts.source_text` is written (rule: `security-design.md` question 3). 20,000 characters (`text_too_long`). 30 drafts an hour per client from `job.made` events (`slow_down`). A job file over 10 MB: `job_file_too_large`.
11. Mask step: run the instruction patterns (one list in `app/core/`, shared with the AI mock), set `held_back`, write `cv.instruction_flagged` with `by: pattern`. 0 name spans: `scan_ok` false, `cv.failed` with `no_name_found`. `PUT /api/persons/{id}/name` stores the name and queues `mask` again.
12. Download: `Content-Disposition: attachment; filename="cv-<first 8 of id>.<ext>"` and `X-Content-Type-Options: nosniff`.
13. Rates: one `budget.changed` a minute, 10 `person.erased` an hour per client, else `slow_down` (429).
14. `Cost.runs` holds only runs the caller can see; the rest is `other_runs`. `/api/ops` reads counters for the caller's client code. No counter for `access.blocked`.
15. Notes and tags: write `unit_id` (the job's; or the request's for a person or a CV).
16. Modules: handlers run in `api` only. `core` is an object of named calls with no session and no connection.
17. Wrong link codes are counted by `CF-Connecting-IP`, else the socket address.
18. Slice B, shared view: the capitalised-run rule on every quoted line and title at the anonymous level, then the scan; a quote that fails is stored as its place only. Never copy `short_line` into `shared_views`.

## Change list for AI (the contract and `app/ai/`)

1. Contract 3.1, `source_text`: it is the cleaned text of `security-design.md` question 3 (pay and contact lines dropped; client, unit and employer names replaced). The hash is of the cleaned text.
2. Contract 3.3 and 4.1: the request's lines are `cv_masked_lines` as `r_ai` sees them. Held-back lines are missing, so line ids can have gaps. A CV with `scan_ok` false returns 0 lines: make no call.
3. Contract 3.3, checks before a reply is stored: evidence that cites a line in the reply's `instruction_lines` is dropped and the fact flagged.
4. Contract 3.3: `short_line` 90 characters, `title` 80, `employer_kind` 40, a `new:` tag 40. Each must pass the layer 1 patterns and the instruction patterns, or it is stored empty.
5. Contract 4.5: the instruction patterns live in one list in `app/core/`; the mock and the mask step both use it.
6. `app/ai/`: store a reply together with its `person_id` in one insert. A foreign-key refusal means the person was erased: drop the reply, do not retry.
7. `app/ai/`: the last scan (layer 1 on the whole request) runs on draft and judge calls too.
8. `keep.eval_results` rows carry `client_id` and `person_id`.
9. `cv.instruction_flagged`: `lines` is a count; add `by: ai`.

## Change list for UI (`web/`)

1. Every timed refresh sends `X-Background: 1`: runs page, one run, a job's draft wait, operations page, "Needs you", message box.
2. Upload screen, one line: "Public demo. Everyone sees what you upload. Use made-up CVs."
3. Runs page: a Stop button on a running run. Item codes `storage_full`, `run_stopped`, `no_name_found`; the last one has a field to type the name (`PUT /api/persons/{id}/name`).
4. Message box page: call `GET /mock/messages` with cookies and no box in the address. Empty state: "No messages from this browser yet."
5. Guest page: key each card by its `token`. The number is for show only. Handle `already_answered` and `level_not_offered`.
6. Card: `short_line` can be null. Show every AI-written text as plain text.
7. Pages: three kinds. Read + image + unreadable font = pages in the file.
8. Cost panel: one "other runs" line from `other_runs`.
9. Erase dialog: show the person's CV count and sources before the admin confirms. Handle `slow_down`.
10. A note or tag on a person or a CV: a unit picker when the user has more than one unit.
11. New codes to show: `job_file_too_large`, `text_too_long`, `slow_down`, `already_answered`, `level_not_offered`. Job text field: 20,000 characters.
12. Sending a link: on `outside_system_down` show the message and stay on the form. The Waiting list has no "not sent yet" state. Run kind `link_send` is gone.

## `DONE.md` lines that should change

| Line | Now | Should say |
|---|---|---|
| Step 2, proof | Pages read plus pages flagged "image, not read" equals pages in the file | Pages read plus pages flagged (an image, or an unreadable font) equals pages in the file |
| Step 13, proof | Only hashes of the link code and the password are stored | Add: "Neither is ever in the queue. The two messages go to the sender's own message box" |
| Step 14, proof | Asking for an original CV through an anonymous-level link returns nothing | "...is refused. An answer lands on the same person after the shortlist changes. A second answer on a person is refused" |
| Step 17, proof | Rows left for that person: 0, in every table | Add: "The person's name left in other people's notes, reasons and comments: 0" |
| Default 23 | (no word on the level or on who sends) | Add: "The level is checked in the database when the link is made and on every guest request. The part that makes the link sends the two messages itself" |
| Default 28 | Upload limits come from the security design, question 6 | Add: "A recruiter can stop a run. The reset on the node is the cure for a demo a visitor has emptied" |

## Check results

No check command covers a design. Nothing was run.

## Checks I shifted

None. `.agents/checks/architecture.md`, "Watch for": five lines added from this round.

## What changed

- `.agents/docs/architecture/tables.md`: roles, filters, columns, grants and functions, as in the data list.
- `.agents/docs/architecture/security-design.md`: the nine answers rewritten whole, the walk (29 rows), new section 7 "Known and accepted".
- `.agents/docs/architecture/api.md`: section 1 rules, routes, shapes, 5 new error codes.
- `.agents/docs/architecture/events.md`: 2 new names, 2 new keys, readers, writers, the page sum.
- `.agents/docs/architecture/mocks.md`: one box per browser session.
- `.agents/docs/architecture/system-map.md`: parts, work kinds, modules, environment.
- `.agents/checks/architecture.md`: "Watch for".

## Decisions I made

For the orchestrator to copy into `.agents/decisions.md`.

- The seven departures from the report's fixes listed above. Undo: take the report's fix; each is one function or one route.
- `DB_PASS_JOBS` falls back to `REDIS_PASSWORD` until infra sets it, so `jobs` and `ai` share a password in mock mode only; `init` refuses that with `AI_MODE=real`. Undo: set three lines in the node's `.env`.
- Handlers of client modules run in `api` only, so `jobs_login` needs no module role. Undo: grant `r_module` to `jobs_login`.
- `mask_spans` is readable by users (person filter), so `api` can build the shared view. Not in the report. Undo: revoke, and build the view in `jobs`.
- Agent-set numbers: 1.5 GB stored per client, 30 minute run, 20,000 characters, 30 drafts an hour, one budget change a minute, 10 erases an hour, 256 MB a child, 20 MB a part, 8 second wait for the box, 200 messages by 500 boxes. Undo: change the value in `settings` or in code.
- Row 29 accepted, not fixed: narrowing the person filter mid-build risks steps 2, 3 and 11. Undo: one line in the PERSON filter.

## Pushback

None.

## Needs from other roles

- Infra: the proxy logs the path without the query and no header, passes `CF-Connecting-IP` on only from the tunnel, and passes cookies to `GET /mock/messages`. `db` starts with `log_error_verbosity=terse`, `log_min_error_statement=panic`, `log_statement=none`, `log_min_duration_statement=-1`. `compose.yml`: `jobs` gets `DB_PASS_JOBS` and no `DB_PASS_APP`; `init` gets `DB_PASS_JOBS` and `AI_MODE`. Set `DB_PASS_APP`, `DB_PASS_JOBS`, `DB_PASS_AI` on the node before `AI_MODE=real`. Read the node's disk: two clients at the limit need 3 GB plus 2 GB of spool.
- Product: `.agents/docs/product/messages.md` needs rows for `job_file_too_large`, `text_too_long`, `slow_down`, `already_answered`, `level_not_offered`; `too_many_runs` should say a run can be stopped; `file_too_large` can now name 95 MB. Criteria step 2: the page sum has three terms; its Events line can add `cv.failed`.
- Security: `.agents/checks/security.md` check 2 can test the box per browser, and check 13 the stop route.
- Test data: the report's list stands (a job text with a planted contact, a CV with no name line, a file with a name in its file name, a comment that names another person).

## For the owner's inbox

None.
