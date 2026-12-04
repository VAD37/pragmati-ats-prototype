# Report: data, round 002

Outside-question steps skipped: speed mode (owner, 4 Dec; brief says no outside questions this round).

## Check results

`sh db/tests/run.sh` on a throwaway `pgvector/pgvector:pg15` container (`pragmati-data-test`, port 55432, removed after). 174 pass, 0 fail. Built to the round-002 revision of `tables.md` (the change list for data in `architecture-report.md`, items 1 to 35) and the orchestrator's overrule of security row 29.

```
PASS: seed runs a second time with no error
PASS: build twice from nothing gives the same schema, seed counts and seed rows
PASS: seed twice on the same schema gives the same rows
INFO: clients=2 criteria=105 event_keys=132 jobs=14 job_texts=14 module_data=8 pay_bands=4 reviewers=2 settings=22 skill_tags=197 sources=11 tags=12 units=10 users=11 user_units=39
PASS: client: u_cb_recruiter_khanh sees no silico rows in any table with client_id
PASS: client: u_cb_admin_hoang sees no silico rows in any table with client_id
PASS: client: u_si_recruiter_us sees no carbon rows in any table with client_id
PASS: client: u_si_admin_jason sees no carbon rows in any table with client_id
PASS: client: Carbon admin sees own persons (sanity, 3)
PASS: client: Silico admin sees own persons (sanity, 2)
PASS: client: a user sees only its own client row
PASS: no client set: every role sees 0 rows in every table
PASS: catalog: tables with client_id and no forced row filter = 0
PASS: catalog: tables with a personal column and no person_id = 0 (except persons, users, reviewers, notes on a job, criteria, run_uploads)
PASS: pod: EU recruiter sees 0 rows of a person fenced to US core, in every person table
PASS: pod: EU recruiter search by name or email for the fenced person: 0 rows
PASS: pod: hidden_match on that search writes one access.blocked event, reason fence
PASS: pod: hidden_match on the person id writes the event too (returns nothing)
PASS: pod: EU recruiter sees 0 jobs of the US core pod
PASS: pod: US recruiter sees the fenced person (sanity)
PASS: pod: EU recruiter sees an unfenced person (one person record serves all pods)
PASS: pod: EU recruiter cannot change the fenced person
PASS: pay: branch manager sees 0 jobs in the manager or executive band
PASS: pay: branch manager sees 0 rows under the executive job, in every job table
PASS: pay: branch manager sees 0 rows of the executive-band candidate, in every person table
PASS: pay: search "executive pay" and the executive job id: one access.blocked pay_band event each
PASS: pay: branch manager sees the staff-band job in his unit (sanity)
PASS: pay: branch manager sees the candidate on that job (sanity)
PASS: unit: branch manager sees 0 jobs outside his unit
PASS: pay: recruiter (top band manager) sees 0 executive jobs
PASS: pay: HR director sees both executive jobs (sanity)
PASS: pay: branch manager cannot save a job above his band
PASS: pay: a Carbon Bank job with no pay band is refused
PASS: module: Carbon module sees 0 Silico module rows
PASS: module: Carbon module sees its own module rows (sanity: 8 positions + 1)
PASS: module: Carbon module sees only Carbon persons
PASS: module: Silico module sees 0 Carbon jobs
PASS: module: module cannot read names
PASS: module: refused on CV text, CVs, notes, applications, events
PASS: module: Carbon module cannot fence a Silico person
PASS: module: Silico module fences its own person
PASS: module: fence_person as a user (even an admin) is refused
PASS: ai: refused on persons, CVs, files, raw text, notes, tags, jobs (pay band), sources and 9 more
PASS: ai: Carbon AI work sees 0 Silico masked lines
PASS: ai: Carbon AI work sees Carbon masked lines (sanity)
PASS: ai: a CV whose last scan failed: 0 masked lines readable
PASS: ai: 0 masked lines for a CV with scan_ok false
PASS: ai: no held_back line is readable (1 exists)
PASS: ai: the other lines of that CV are readable (2)
PASS: ai: Silico AI work sees 0 Carbon stored replies
PASS: ai: reuse look-up with a Carbon key under Silico: no row
PASS: ai: reads job text (pay lines dropped upstream)
PASS: guest and gate: refused on every table tried
PASS: guest: the Silico link lists only its own shortlist (1)
PASS: guest: an ended link is refused
PASS: jobs: refused on notes, tags, links, answers, sessions, users
PASS: jobs: Carbon background work sees 0 Silico CV text
PASS: jobs: Carbon background work cannot write a Silico row
PASS: jobs: a Carbon row cannot point at a Silico person
PASS: login: app_login has no rights of its own
PASS: login: ai_login has no rights of its own
PASS: login: ai_login may become r_ai only
PASS: login: jobs_login has no rights of its own
PASS: login: jobs_login may become r_jobs only (asking for r_user is refused)
PASS: login: app_login may become r_gate, r_guest, r_module, r_user; not r_jobs
PASS: login: no r_ role can log in
PASS: pay: bank recruiter below the top rank gets 0 rows for a person only on an executive job
PASS: pay: HR director (top rank) sees that person (sanity)
PASS: pay: the recruiter sees a person on his own band's job and a person on no job (sanity, 2)
PASS: unit: US pod recruiter reads 0 notes of the EU pod (on an open person)
PASS: unit: US pod recruiter reads 0 tag links of the EU pod
PASS: unit: US pod recruiter reads 0 events of the EU pod
PASS: unit: EU pod recruiter reads its own note, tag link and event (sanity, 3)
PASS: unit: EU recruiter reads 0 mask spans of the person fenced to US core
PASS: unit: US recruiter reads them (sanity)
PASS: events: a branch manager reads 0 access.blocked events
PASS: events: a recruiter reads 0 access.blocked events
PASS: events: the admin reads them (sanity)
PASS: events: a recruiter reads 0 events with no client
PASS: events: an admin reads the events with no client (sanity)
PASS: unit: a note in a unit not the user's is refused
PASS: unit: a note on a job must carry the job's unit
PASS: unit: a user with one unit need not name it
PASS: keep: a user cannot read golden pair bands or verdicts
PASS: keep: a user reads golden pair model and cost (sanity, 1)
PASS: keep: a user cannot read eval results
PASS: keep: a user cannot read ai_usage subject_key or call_key
PASS: keep: a user reads ai_usage cost (sanity)
PASS: events: no role can update, delete or insert directly
PASS: events: even the owner cannot update
PASS: events: even the owner cannot delete
PASS: usage: AI usage rows cannot be changed
PASS: decisions: add only, no update
PASS: decisions: a user cannot delete
PASS: event_add: a listed name with listed keys is stored
PASS: event_add: actor and client come from the caller, not the request
PASS: event_add: a key not listed for the name is refused
PASS: event_add: a value with @ is refused
PASS: event_add: a value with a space is refused
PASS: event_add: a count sent as text is refused
PASS: event_add: a name not on the list is refused
PASS: event_add: a job of another client is refused
PASS: event_add: the AI role writes as system/ai
PASS: events: planted names, emails and phones found in events = 0
PASS: session: start returns client, role, units and pay rank
PASS: session: get returns the same facts
PASS: session: a poll (renew false) does not move last_seen_at
PASS: session: idle past the client limit (15 min) ends it
PASS: session: a signed-in user cannot call the sign-in functions
PASS: link: gate finds a live link by its code hash
PASS: link: right password opens it and makes a guest session
PASS: link: the guest session names the link
PASS: link: 50 wrong passwords: locked, wrong_tries is 5
PASS: link: the right password on a locked link is refused
PASS: link: a link.refused event, reason locked, for each refused try (47)
PASS: link: an ended link is refused
PASS: link: a taken-back link is refused
PASS: link: refusal events for locked, ended, taken back (3 of 3)
PASS: guest: answer by token stored
PASS: guest: a second answer for the same person raises already_answered
PASS: guest: an unknown token is refused
PASS: guest: review.answered event with the reviewer role
PASS: work: a user cannot add a kind outside unpack, job_file, ai_draft, mask, score
PASS: work: a user cannot add work for a job of another pod
PASS: work: a user cannot add work for a fenced person
PASS: work: a user's work must name a run, job or person
PASS: work: the same kind and key twice is one row
PASS: work: claim takes the row and names its client
PASS: work: a claimed row is not claimed twice
PASS: work: runs take turns (the run with fewer running rows goes first)
PASS: budget: a hold past the $10 limit is refused
PASS: budget: hold then settle moves the cost to spent and stores one usage row
PASS: split: the CV and every row with its cv_id move to a new person
PASS: split: the first CV stays with the old person
PASS: split: a person with one CV is not split
PASS: split: a manager cannot split
PASS: split: a CV of another client is refused
PASS: link: a user cannot insert a link directly
PASS: link: a user cannot read people_key, code_hash, pw_hash or pw_salt
PASS: link: Silico cannot make a masked link (level not offered)
PASS: link: nobody can make an original link
PASS: link: a job of another client is refused
PASS: link: a job above the user's pay rank is refused
PASS: link: a reviewer of another client is refused
PASS: link: a manager cannot make a link
PASS: link: a recruiter makes a masked link: people_key set, ends in 72 hours, link.made written
PASS: guest: after a new person joins the shortlist ahead, the old token answers the same person
PASS: guest: a link whose level is no longer offered is refused
PASS: link: a manager cannot confirm
PASS: link: confirm moves the yes on: status, one decision, one event
PASS: link: another client cannot take the link back
PASS: link: take back ends the link and its guest sessions
PASS: run: a manager cannot stop a run
PASS: run: another client cannot stop it
PASS: run: stop drops waiting work, fails open items, refuses spooled uploads, empties file names, writes run.stopped
PASS: erase: before, p1 has rows in all 25 tables of the walk
PASS: erase: a recruiter is refused
PASS: erase: another client's admin is refused
PASS: erase: the admin erases and gets a receipt id
PASS: erase: 0 rows with the person id in every table
PASS: erase: 0 rows with the CV id in every table
PASS: erase: planted name, email, phone and CV id found as text in any table = 0
PASS: erase: the event keys point at nothing
PASS: erase: run items are kept with the CV link emptied
PASS: erase: AI usage (money, no person) is kept
PASS: erase: the note on the job has the name and email blanked
PASS: erase: the planted name is replaced in another person's note, a decision reason and an answer comment
PASS: erase: keep.eval_results has 0 rows for the person
PASS: erase: the other client's eval result is kept (sanity, 1)
PASS: erase: one receipt
PASS: erase: the receipt holds counts only (no name, email, phone, id)
PASS: erase: one person.erased event with the receipt id
PASS: erase: the open link lists 0 people for that job now
PASS: erase: queue rows for the CV removed
PASS: erase: other people are untouched
== 174 pass, 0 fail
```

Also checked by hand over real connections: `jobs_login` asking for `r_user` gets "permission denied to set role"; `app_login` asking for `r_jobs` gets the same. A database built by the round-1 `schema.sql` (where `app_login` held `r_jobs`) rebuilds cleanly and loses that grant; the three `keep` foreign keys come back.

| Check | Result |
|---|---|
| 1. Builds from nothing, twice the same | pass |
| 2. Access rules in the database | pass |
| 3. Every API answer from the database | waits for the API |
| 4. Main queries in 85 ms or less | waits for the API and the 1,000-CV seed |
| 5. Every change keeps who, when, old value | waits for the API (tables are in place: `decisions`, `overrules`, `criteria.ai_draft`, events) |

## Checks I shifted

- Check 1 "build with one command" became "build by running the files in order, twice the same, seed twice the same", because `init` (platform) owns the command; the data role owns the files.
- Check 2 grew from three cases to the brief's list (module, AI role, events, erase), because the security design (questions 1, 2, 4, 8, 9) names those tests.
- Checks 3 to 5 now say "waits for the API". "Starting point is the sandbox schema" removed: `tables.md` is the contract now.

## What changed

- `db/schema.sql`: 47 tables in `public`, 6 roles and 3 logins, forced row filters on every table, 47 functions (21 internal, helpers or triggers), the 132 event keys of `events.md` (round-002 revision).
- Round-002 revision, items 1 to 35 of the architecture change list, all built: `jobs_login` (r_jobs only; `r_jobs` revoked from `app_login`); JOB filter on `job_texts`; `cv_masked_lines.held_back` and the `r_ai` filter (scan_ok and not held back); `mask_spans` for users through PERSON; `unit_id` on `notes` and `tag_links` with the UNIT filter and an insert check; `links.people_key` with no user grant on it or the hashes; `link_send` dropped from `runs.kind`; `run_uploads.file_name`; the new `events` filter; autovacuum settings on every table with `person_id` (both schemas); new `link_make`, `link_take_back`, `link_confirm`, `run_stop`; token guest functions with the level check; `link_result` with a row lock; `session_get(token, renew)`; `work_claim` turns and the `work_add` limits for users; `fence_person` for `r_module` only; `hidden_match` writes the event and returns nothing; `split_person` recruiter or admin; the new erase order; 4 new event keys; 4 new upload limits; admins hold every unit and the top rank; `keep.eval_results.person_id` with cascade; user column grants in `keep`.
- Security row 29 overruled (orchestrator): the PERSON filter hides a person from any user below the client's top pay rank unless the person is on a job the user can see, or on no job yet. Everything under the person follows (CV, text, spans, profile, facts, notes, tags).
- `db/keep.sql`: 7 tables in `keep`, its filters and rights, the budget row ($10, warn $8), the tie to `public.persons` (3 foreign keys).
- `db/seed/010..090_*.sql`: both clients, 10 units, 4 bank pay bands, 11 users, 2 reviewers, 22 settings, 11 sources, 12 tags, 197 skill tags, 8 templates and 6 half-finished jobs with 105 criteria, 8 HR positions.
- `db/tools/make-seed.mjs`: writes the seed from `fixtures/seed/` and `evals/spike/tags.json`.
- `db/tests/00..99_*.sql`, `db/tests/run.sh`: the checks above. Sections 9 to 11 of `10_isolation.sql` and the last two blocks of `30_functions.sql` test the round-002 filters and functions.
- `db/CLAUDE.md`: index. `.agents/checks/data.md`: brought up to date.

## How `init` must call these files

1. As the owner login (`ats`, superuser in the image), one session: `db/schema.sql`, then `db/keep.sql`, then `db/seed/*.sql` sorted by name. Plain SQL, no `\` commands. Stop on the first error.
2. Then set passwords: `ALTER ROLE app_login PASSWORD '<DB_PASS_APP>'`, `ALTER ROLE jobs_login PASSWORD '<DB_PASS_JOBS>'`, `ALTER ROLE ai_login PASSWORD '<DB_PASS_AI>'`. The schema makes the three logins with no password.
3. Then write `meta.schema_hash` and `meta.keep_hash` (the seed writes `meta.seed_version` = `002.1`).
4. Run `keep.sql` on every start, not only when it changes. It never drops data, and it re-attaches its foreign keys to the new `public`.
5. Reset: run `schema.sql` again (it drops and rebuilds `public`), then `keep.sql` and the seed. Do not `TRUNCATE ... CASCADE` the `public` tables: the cascade reaches `keep` through its foreign keys and empties the stored replies. `schema.sql` already does what `tables.md` asks of the reset: it clears `person_id`, `cv_id` and `request_text` on `keep.ai_calls`, and `person_id` on `keep.golden_pairs` and `keep.eval_results`.
6. Loading the evaluation ledger as spent: insert into `keep.ai_usage` with `origin = 'evals_ledger'` and a `ledger_key` (unique), and add the sum to `keep.budget.spent_usd`.

## What the backend builder must know

- Logins: `app_login` (api) may become `r_gate`, `r_user`, `r_guest`, `r_module`. `jobs_login` (jobs) may become `r_jobs` only. `ai_login` may become `r_ai` only. All are `NOINHERIT`: no rights until `SET LOCAL ROLE`.
- One transaction, one role, then the facts with `set_config(name, value, true)`:
  - `app.client_id` uuid, `app.user_id` uuid, `app.role` (`recruiter` | `manager` | `admin`), `app.unit_ids` (uuids, `{a,b}` or `a,b`), `app.pay_rank` (int; empty for Silico), `app.link_id` (guest only).
  - Missing client: every filter returns nothing. Missing pay rank: only jobs with no band are seen.
- Sign-in: as `r_gate`, `session_start(user_code, token_hash)` and `session_get(token_hash, renew)` return `client_id, client_code, user_id, user_code, user_name, role, user_type, unit_ids, pay_rank, idle_minutes, expires_at`. Use them as the facts of `r_user`. `session_get` moves `last_seen_at` only when `renew` is true (pass false for polls); it returns nothing for an idle session (15 min bank, 30 Silico) and deletes it.
- Client, pod and pay band are picked by those facts only. A job carries `unit_id` and `pay_rank`; the pay rank is set from `pay_band` by the database (`cb_band_staff` 1, `cb_band_specialist` 2, `cb_band_manager` 3, `cb_band_executive` 4). A Carbon Bank job with no band is refused. A bank user below rank 4 sees a person only through a job he can see, or when the person is on no job yet.
- Notes and tag links carry `unit_id`. On a job or an application the database fills it with the job's unit; on a person or a CV send one of the user's units (a user with one unit may leave it empty). Errors `unit_required`, `unit_not_yours`, `unit_not_job_unit` (23514).
- `r_jobs` and `r_ai`: `work_claim(kinds, worker)` takes one row (runs take turns) with no client set; then set `app.client_id` from the row. `work_add` / `work_done` / `work_fail(id, code, retry)`. As `r_user`, `work_add` takes only `unpack`, `job_file`, `ai_draft`, `mask`, `score`, and the payload must name a `run_id`, `job_id`, `person_id` or `cv_id` the user can see.
- `run_stop(run_id)` (recruiter or admin) returns the number of waiting work rows dropped.
- Links (recruiter or admin): `link_make(job_id, reviewer_id, level, code_hash, pw_hash, pw_salt)` returns the link id and writes `link.made`; `link_take_back(link_id)`; `link_confirm(link_id)` returns `{accepted, held, declined}`. `r_user` cannot write `links` or `link_answers` itself, nor read `people_key`, `code_hash`, `pw_hash`, `pw_salt`.
- Guest: as `r_gate`, `link_gate(code_hash)`, then `link_result(link_id, ok, token_hash)` returns `opened | wrong | locked | ended | taken_back | unknown` and writes the events. Each request: `guest_session_get(token_hash)` returns `link_id, state`; then `r_guest` with `app.link_id`; `guest_shortlist()` returns `token, label, card, counts, answer`; `guest_person(token)`; `guest_answer(token, value, comment)` returns `ok` or raises `already_answered` | `person_not_found`. A link that is not live, or whose level is no longer offered, raises `link_locked | link_ended | link_taken_back | link_level_refused`.
- Events: only `event_add(name, details, job_id, run_id, link_id, item_no, subject_key, stage, unit_id)`. Actor kind and role come from the database role. A key not listed, a count sent as text, or a code with a space or `@` raises an error. Users read `access.blocked` and no-client events only as admin.
- `hidden_match(kind, q)` (`job` | `person` | `cv` with an id, or `text`) writes the `access.blocked` event itself and returns nothing. Call it when a search or an id found nothing.
- `erase_person(person_id)` (admin), `split_person(cv_id)` (recruiter or admin), `fence_person(person_id, unit_id)` (`r_module` only), `budget_hold`, `budget_settle(call_key, usage_json)`, `budget_get()`, `budget_set_limit(usd, max_usd)` (admin).
- `keep` for users: `ai_calls` (admin) and `eval_runs` whole; `ai_usage` every column but `subject_key`, `call_key`; `golden_pairs` only `client_id, model, cost_usd, stored_at`; no `eval_results`. Name columns: `SELECT *` is refused.
- Seed ids are `md5('<kind>:<name>')::uuid`. Clients `md5('client:carbon')`, `md5('client:silico')`; `clients.module` is `carbon_bank` or `silico`. HR positions for the mock: `module_data` rows, module `carbon_bank`, key `hr_position:<id>`, data `{id, title, unit_code, pay_band, ...}`.
- Errors: refusals are SQLSTATE `42501`; not found `P0002`; bad input `22023`; a missing pay band or a wrong unit `23514`; `already_answered` `23505`. The message is a short code.

## Decisions I made

For the orchestrator to add to `.agents/decisions.md`.

- Seed ids are md5 of a stable name. Why: the seed runs twice, `keep` rows keep their client after a rebuild, other roles can compute ids. Undo: change `id()` in `make-seed.mjs`.
- Fixture user types map to the three roles: recruiter, pod recruiter, delivery lead, HR director → `recruiter`; branch manager → `manager`; admin, presenter → `admin` (security design, question 1, "Admin, presenter"). Pay rank from `pay_bands.json` `who_sees`: recruiter 3, HR director 4, branch manager 2; admins and presenters get every unit and rank 4 (change list 25). Undo: the `ROLE` map in `make-seed.mjs`.
- Fixture skill tags that name a spike tag are mapped to it (`go`→`golang`, `postgres`→`postgresql`, `kyc`→`aml-kyc`, `en`→`english`, `banking`→`commercial-banking`, 13 in all); the rest are added with `-` for `_`. Why: one tag per skill in the AI's list. Undo: the `ALIAS` map.
- Language level 2 in the fixtures → `working`; template levels "junior to mid" → `junior`, "mid to senior" → `senior` (contract 3.1 list). Undo: `LANG_LEVEL`, `LEVEL`.
- Criteria and text for 4 seeded jobs are written by me: the fixture has none. Undo: `SEED_JOB_EXTRA`.
- Each template sits in one unit (Thu Duc, Risk, Payment Ops, Q1; US core, EU fintech x2, SG). Undo: `TEMPLATE_UNIT`.
- Settings `upload_limits` in MB: 10 per file, 30 pages, 95 per request and per ZIP, 1,500 files, 1,024 unpacked, ratio 100, 2 open runs, 2,048 spool; plus `stored_bytes_max` 1,610,612,736, `job_text_chars_max` 20,000, `drafts_per_hour` 30, `run_open_minutes` 30 (security design, question 6). `daily_ai_cap_usd` null (off). `next_stage_label` "Ready for HR" / "Interview".
- Rows point across tables with `(id, client_id)` foreign keys, so a row cannot name another client's person, CV or job. Undo: plain foreign keys.
- `split_person` gives the new person the old name, no email or phone, `provisional = true`; `person_keys` are not moved. Undo: one function.
- Session hard limit 12 hours on top of the idle limit; guest idle limit 60 minutes (data room 5.4, 2.1). Agent-set.
- Queue: 3 tries, then failed; 10 s times the try count before the next; 5-minute lease. Agent-set.

## Pushback

Places where `tables.md` (round-002 revision) could not be built as written, or where I built more. Each is cheap to undo.

1. `cv_roles.start` and `end` are `start_ym` and `end_ym`. `end` is a reserved word.
2. Added columns: `users.user_type`, `users.title` (the sign-in screen shows the fixture's kind and title); `pay_bands.name` (a screen must not show `cb_band_executive`); `user_units.client_id` (the C filter needs it). `users.code` is unique across clients: `session_start(user_code, ...)` takes no client.
3. Added functions not in section 4: `guest_session_get` (nothing else turns a guest cookie into a link), `budget_get` and `budget_set_limit` (`keep.budget` has no rights, yet the cost panel and the step 6 limit test need it).
4. PERSON filter is tighter than written: security row 29 is overruled by the orchestrator (`DONE.md` line 44, no tolerance on pay bands). A user below the client's top pay rank sees a person only through a job he can see, or when the person is on no job yet. Tested: the bank recruiter (rank 3) gets 0 rows in 19 person tables for a person only on an executive job.
5. Also tighter: `runs` for `r_user` need `unit_id` in the user's units when set; `r_user` cannot delete `persons` (only `erase_person`, so every erase has a receipt) or `applications`; `clients.key_salt` is readable by `r_jobs` only.
6. Looser than written: `r_ai` reads `settings` (it needs `daily_ai_cap_usd` and `tag_list_version`).
7. `decisions` and `overrules` are add-only, yet the erase walk must replace a name in `reason`. The add-only trigger allows a change to `reason` alone, to a value holding `[erased]`, only while `erase_person` runs.
8. `erase_person` deletes by `person_id` from every table with that column, in `public` and `keep`, before it deletes the person. Why: it does not rely on the `keep` foreign keys being present.
9. Change list 32 asks for "50 wrong passwords at once". One test session cannot send 50 at once; the test sends 50 in a row and gets `wrong_tries` 5. The row lock in `link_result` is what makes parallel tries safe; a parallel test belongs to the API tests.
10. `unit_id` insert check on `notes` and `tag_links`: for a person or CV target the user names the unit; a user with one unit may leave it empty and gets that unit. `tables.md` names no rule for a user with several units.

The ticket of my first report (pay rule in PERSON) is settled by item 4.

## Needs from other roles

- Platform (`init`): the call order and reset rule above. Blocks nothing of mine; a `TRUNCATE ... CASCADE` reset would empty the stored AI replies.
- Architecture: should templates have no unit, so every recruiter of the client sees them? Now a template is a job and sits in one unit.
- Test data: the tag mapping above changes the tag ids in your template criteria. Check it against `fixtures/expected/`.
- AI: the skill tag list is the spike list plus 18 bank and 15 Silico tags from the templates, version 1. A real list per client (150 to 300 tags) is yours.

## For the owner's inbox

None.
