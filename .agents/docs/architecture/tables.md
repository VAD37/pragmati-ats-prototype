Agent draft.

# Table layout

Round 001, 4 Dec. Written by the architecture owner for the data, backend and AI builders. The data owner turns this into one schema file, `db/schema.sql`. There are no migration files: the tables are built from nothing (`docs/guide.md`).

Fitted to `.agents/docs/ai/ai-contract.md` (sections 3 and 8) and to `d995f05:.agents/DONE.md` lines 47 to 52. Nothing here is measured. Nothing has run.

Changed in round 002 after the security owner's paper attack. Every change is listed, with the exact column, filter, function or grant, in `d995f05:.agents/runs/002-skeleton-and-slice-a/architecture-report.md`.

## 1. Rules for every table

| Rule | What it means in the schema |
|---|---|
| Keys | `id uuid` primary key, made by the database, unless the row says otherwise. Every table has `created_at` |
| Client | Every table that holds client data has `client_id` and a forced row filter. No client set: no rows |
| Person | Every table that holds anything about a candidate has its own `person_id`, a foreign key to `persons` with delete-cascade. No table reaches the person only through another table |
| CV | Every table with `person_id` whose rows come from one CV also has `cv_id`. Splitting a wrong merge moves rows by `cv_id` |
| Two schemas | `public`: rebuilt freely, emptied by the reset. `keep`: what was paid for (AI spend, stored AI replies, the golden set). It has its own file, `db/keep.sql`, and is rebuilt only when that file changes |
| Lists of values | Written as `a \| b \| c`. Built as a text column with a check |
| No free text in events | See [events.md](events.md) |
| Space after an erase | Every table with `person_id` is built with `autovacuum_vacuum_threshold = 1` and `autovacuum_vacuum_scale_factor = 0`, so PostgreSQL's own cleaner visits it within minutes of an erase. No service runs a vacuum: in PostgreSQL 15 only a table's owner may, and a function cannot |

## 2. Database roles

Four logins. A login has no rights of its own. Each transaction takes one role and sets its facts through one core function (`app/core/db.py`).

| Login | Used by | Password | May become |
|---|---|---|---|
| `ats` | The `init` step only: build, seed, reset | `POSTGRES_PASSWORD` | Owner. Never held by a running service |
| `app_login` | `api` | `DB_PASS_APP` | `r_gate`, `r_user`, `r_guest`, `r_module` |
| `jobs_login` | `jobs` | `DB_PASS_JOBS` | `r_jobs` only. `jobs` is the part that opens uploaded files, so it can become no user, guest or module |
| `ai_login` | `ai` | `DB_PASS_AI` | `r_ai` only |

| Role | Who | Facts set per transaction | Sees |
|---|---|---|---|
| `r_gate` | `api`, before anyone is known | none | No table. May call the sign-in and link functions only |
| `r_user` | A signed-in user | client, user, role, units, top pay rank | Tables marked U below, through the row filters |
| `r_guest` | A reviewer on a link | link | No table. May call the three guest functions only |
| `r_jobs` | Background work | client (from the work row) | Tables marked J |
| `r_ai` | The AI service | client (from the work row) | Tables marked A. Never raw text, identity, files, notes, pay band |
| `r_module` | A client module, run inside `api` | the module's own client | Tables marked M |

Facts are transaction settings: `app.client_id`, `app.user_id`, `app.role`, `app.unit_ids`, `app.pay_rank`, `app.link_id`. Helper functions read them: `ctx_client()`, `ctx_units()`, `ctx_pay()`, `ctx_role()`.

Row filters, by name:

| Filter | Rule |
|---|---|
| C | `client_id = ctx_client()` |
| JOB | C, and for `r_user`: the job's `unit_id` is in `ctx_units()` and its `pay_rank <= ctx_pay()`. On other tables: `job_visible(job_id)`, which asks the `jobs` table under the same filter |
| PERSON | C, and for `r_user`: the person has no `person_scopes` rows, or one of them names a unit in `ctx_units()`; and, for a user below the client's top pay rank, the person is on a job that user can see or on no job yet. The user's role plays no part. On other tables: `person_visible(person_id)` |
| BOTH | JOB and PERSON |
| UNIT | For `r_user`: the row's `unit_id` is in `ctx_units()` |
| NONE | No role has rights. Reached only through a function |

## 3. Tables

Access: U user, J jobs, A ai, M module. r read, w write. A blank means no rights.

### Who (seeded)

| Table | Columns | Filter | Access |
|---|---|---|---|
| `clients` | `code` (`carbon` \| `silico`), `name`, `module`, `key_salt` | own row | U r, J r, A r (id, code), M r |
| `units` | `client_id`, `code`, `name`, `kind` (a word of the client's setting `unit_kinds`, checked on save), `parent_id` null (the unit this one sits under; no loops) | C | U r, J r, M r |
| `pay_bands` | `client_id`, `code`, `rank int` | C | U r, M r |
| `users` | `client_id`, `code`, `name`, `role` (a label only: no right hangs on it), `title`, `pay_top_rank` | C | U r |
| `user_units` | `user_id`, `unit_id`. A user's units at sign-in are these and every unit below them (`user_unit_ids`) | C | U r |
| `sessions` | `user_id`, `client_id`, `token_hash`, `last_seen_at`, `expires_at` | NONE | sign-in functions |
| `settings` | `client_id`, `key`, `value jsonb` | C | U r, J r, M r |
| `sources` | `client_id`, `name`, `kind` (`job_board` \| `referral` \| `other`) | C | U r, J r |
| `reviewers` | `client_id`, `unit_id` null (the unit this person signs for), `label`, `role` (a word of the client's setting `reviewer_roles`, checked on save), `mock_address` | C | U r |
| `review_routes` | `client_id`, `unit_id`, `step int` (the same step means together), `reviewer_id`, `level` (`anonymous` \| `masked`). Who checks a unit's shortlists, in what order, and what each sees (`DONE@d995f05` default 67) | C | U r |

Seeded settings keys: `session_idle_minutes` (bank 15, Silico 30), `link_levels_offered`, `link_default_level`, `link_hours` (72), `link_max_wrong` (5), `level_hides`, `next_stage_label`, `nice_half`, `tag_list_version`, `upload_limits`, `daily_ai_cap_usd`. The keys of `upload_limits` and their values are the limits in the security design, question 6; round 002 added `stored_bytes_max`, `job_text_chars_max`, `drafts_per_hour` and `run_open_minutes`.

`users` and `reviewers` are made-up demo people, not candidates. They are not on the erase walk.

### People

| Table | Columns | Filter | Access |
|---|---|---|---|
| `persons` | `client_id`, `event_key uuid`, `name`, `email`, `phone`, `provisional bool` | PERSON | U rw, J rw |
| `person_scopes` | `person_id`, `unit_id`, `client_id`, `reason` (a code), `set_by` (`user` \| `module`). No rows: every user of the client may see the person (under the rank rule). Rows: only users with one of these units. Written by `restrict_person` only | C and PERSON | U r |
| `person_keys` | `client_id`, `person_id`, `kind` (`email` \| `phone`), `key_hash`, `no_merge bool` | C | J rw |
| `person_sources` | `client_id`, `person_id`, `cv_id`, `source_id`, `run_id`, `consent_at` | PERSON | U r, J rw |

Identity fields live in `persons` only. `key_hash` is sha256 of the tidied value with the client's `key_salt`. Same hash, same client, `no_merge` false: one person.

### CVs

| Table | Columns | Filter | Access |
|---|---|---|---|
| `cvs` | `client_id`, `person_id`, `event_key uuid`, `file_hash` (unique per client), `file_name`, `file_kind` (`pdf` \| `docx` \| `text`), `bytes_size`, `pages_total`, `pages_read`, `source_id`, `consent_at`, `run_id`, `state` (`received` \| `read` \| `identity_hidden` \| `profiled` \| `failed`), `fail_code` | PERSON | U r, J rw |
| `cv_files` | `cv_id` (key), `client_id`, `person_id`, `bytes bytea` | PERSON | U r, J rw |
| `cv_pages` | `cv_id`, `page`, `client_id`, `person_id`, `status` (`text` \| `image` \| `unreadable_font`), `lines int`, `hidden_dropped int` | PERSON | U r, J rw, A r |
| `cv_text` | `cv_id`, `page`, `line`, `client_id`, `person_id`, `text`. Key: (`cv_id`, `page`, `line`) | PERSON | U r, J rw |
| `mask_spans` | `cv_id`, `page`, `line`, `start`, `len`, `client_id`, `person_id`, `kind` (`name` \| `email` \| `phone` \| `id_number` \| `link` \| `address` \| `birth_date` \| `pay` \| `employer`), `found_by`, `employer_kind` null, `masking_version` | C (U: PERSON) | U r, J rw |
| `cv_masked` | `cv_id` (key), `client_id`, `person_id`, `masking_version`, `text_hash`, `scan_ok bool`, `counts jsonb` | C. For `r_user`: also `person_visible(person_id)` | J rw, A r (only where `scan_ok`), U r |
| `cv_masked_lines` | `cv_id`, `page`, `line`, `client_id`, `person_id`, `line_id` (`p3.05`), `text`, `held_back bool` (default false) | C. For `r_ai` also: that CV's `cv_masked.scan_ok` is true and `held_back` is false. For `r_user`: also `person_visible(person_id)` | J rw, A r, U r |

The original file is kept as uploaded, with no conversion (`DONE@d995f05` line 51). Lists and the quick look never read `cv_files`.

`cv_masked_lines` is the AI contract's `lines`: what the AI sees and what line ids point at. Identity is replaced by markers such as `[NAME]`. Line ids are the same in `cv_text` and `cv_masked_lines`, so a quote can be shown at any level. `held_back` is set by `jobs` in the mask step on a line that matches an instruction pattern (security design, question 7). The row filter keeps such a line, and every line of a CV whose scan failed, from the AI role: the database enforces both, not code in `ai`.

### Jobs

| Table | Columns | Filter | Access |
|---|---|---|---|
| `jobs` | `client_id`, `unit_id`, `external_ref text` null (this job's id in the client's own system; setting `job_ref = {label, required}`), `title` (80 characters at most), `title`, `level`, `place`, `pay_band`, `pay_rank`, `made_from` (`template` \| `text` \| `file`), `template_id` null, `is_template bool`, `status` (`draft` \| `confirmed` \| `closed`), `nice_half`, `confirmed_by`, `confirmed_role`, `confirmed_at`, `made_by` | JOB | U rw, J r, M r |
| `job_texts` | `job_id` (key), `client_id`, `source_text`, `source_text_hash`, `criteria_state` (`none` \| `drafting` \| `drafted` \| `failed`) | JOB (J, A: C) | U rw, J rw, A r, and w on `criteria_state` |
| `criteria` | `client_id`, `job_id`, `position`, `must bool`, `kind` (`skill` \| `years` \| `certificate` \| `language` \| `field`), `tag`, `any_of text[]`, `level text`, `text` (90 max), `drafted_by` (`ai` \| `person`), `edited bool`, `ai_draft jsonb` | JOB (A: C) | U rw, J r, A rw |

`unit_id` is the AI contract's `pod_id`: a pod or a branch. Every job has one. `external_ref` is an outside reference: the core checks only that it is there when the client's setting `job_ref.required` is true; what it must be is the client module's check. `job_texts` holds the tidied text with pay and contact lines dropped and the client's name replaced (security design, question 3), apart from `jobs`, so the AI role never has rights on a pay band. Every job has one row, and the AI service marks the draft's state there. `ai_draft` keeps the AI's line as drafted, beside the person's edit.

### The link between one CV and one job

| Table | Columns | Filter | Access |
|---|---|---|---|
| `applications` | `client_id`, `job_id`, `cv_id`, `person_id`, `status` (`new` \| `screened` \| `in_review` \| `moved_on` \| `rejected` \| `withdrawn`), `band` (`strong` \| `good` \| `partial` \| `low` \| null), `order_key numeric[]`, `missing_musts int`, `not_checked int`, `rule_version`, `scored_at`, `person_band` null, `decision` (`pass` \| `hold` \| `reject` \| null), `shortlisted bool`, `shortlisted_at`. Unique: (`job_id`, `cv_id`) | BOTH | U rw, J rw |
| `verdicts` | `application_id`, `criterion_id`, `client_id`, `job_id`, `cv_id`, `person_id`, `result` (`met` \| `partly` \| `not_found` \| `not_checked`), `lines text[]`, `reason`, `fact_ids uuid[]`, `rule_version`. Key: (`application_id`, `criterion_id`) | BOTH | U r, J rw |
| `decisions` | `client_id`, `application_id`, `job_id`, `cv_id`, `person_id`, `field` (`band` \| `decision` \| `status`), `old`, `new`, `reason`, `by_kind` (`user` \| `guest`), `by_role`, `by_user` null. Add only: no update, no delete | BOTH | U r, insert |

`band` and `verdicts` are worked out in code from stored facts (AI contract 3.4). They can be worked out again at any time. `person_band` and `decision` are the person's values, kept beside the AI band. `moved_on` is the next stage; its name on screen comes from the setting `next_stage_label` ("Interview", "Ready for HR").

A status change, a band move, a decision or a shortlist change updates one `applications` row, adds one `decisions` row where a reason is needed, and adds one event. Nothing else.

### Notes and tags

| Table | Columns | Filter | Access |
|---|---|---|---|
| `notes` | `client_id`, `unit_id`, `target_kind` (`person` \| `cv` \| `job` \| `application`), `person_id` null, `cv_id` null, `job_id` null, `application_id` null, `body`, `by_user`, `by_role` | BOTH where the id is set, and UNIT | U rw |
| `tags` | `client_id`, `name` | C | U rw |
| `tag_links` | `client_id`, `unit_id`, `tag_id`, `target_kind`, `person_id` null, `cv_id` null, `job_id` null, `application_id` null, `by_user` | BOTH where the id is set, and UNIT | U rw |

`tags` are the recruiter's labels. `skill_tags` below are the AI's list. Two tables, two names in code. A note on a job has no `person_id`; the erase walk covers it another way (security design, question 2).

`unit_id` is never null: a note or a tag belongs to one pod or branch (`DONE@d995f05` default 6). On a job or an application it is the job's `unit_id`. On a person or a CV it is the unit named in the request, which must be in `ctx_units()`; a user with one unit need not name it. A check on insert refuses any other value.

### Sharing

| Table | Columns | Filter | Access |
|---|---|---|---|
| `links` | `client_id`, `job_id`, `level` (`anonymous` \| `masked` \| `original`), `reviewer_id`, `reviewer_role` (the reviewer's role when the link was made), `code_hash` (unique), `pw_hash`, `pw_salt`, `wrong_tries`, `people_key bytea`, `state` (`live` \| `locked` \| `taken_back`), `sent_at`, `ends_at`, `first_opened_at`, `taken_back_at`, `confirmed_at`, `made_by` | JOB | U r (not the hash columns, `pw_salt` or `people_key`); written by link functions |
| `guest_sessions` | `link_id`, `client_id`, `token_hash`, `last_seen_at`, `expires_at` | NONE | link functions |
| `shared_views` | `application_id`, `level`, `client_id`, `job_id`, `cv_id`, `person_id`, `label`, `card jsonb`, `body jsonb`, `results jsonb`, `counts jsonb`, `masking_version`. Key: (`application_id`, `level`) | BOTH | U rw; guest functions |
| `guest_pages` (round 004) | `application_id`, `level`, `page`, `client_id`, `cv_id`, `person_id`, `view_at` (the view's `created_at`), `pages_key`, `state` (`ready` \| `withheld`), `reason`, `png bytea` (only when ready). Key: (`application_id`, `level`, `page`). Goes with the view, the CV or the person | NONE | no role; written by `guest_pages_start`, `guest_page_put` (J), read by `guest_pages`, `guest_page` (G) |
| `link_answers` | `link_id`, `application_id`, `client_id`, `job_id`, `cv_id`, `person_id`, `value` (`yes` \| `hold` \| `no`), `comment`, `reviewer_role`, `confirmed_at` null, `confirmed_by` null. Unique: (`link_id`, `application_id`). Insert only | BOTH | U r; guest function inserts |

"Ended" is not stored: a link has ended when `ends_at` is past. `shared_views` holds what a guest may see of one person at one level, ready-made. A guest never reads `applications`, `cv_text` or `cv_files`. `shared_views` never holds the card's `short_line`.

`people_key` is 16 random bytes made by `link_make`. A guest names a person by a token, never by a position in the list: the first 16 hex characters of `sha256(people_key || application_id)`. It is worked out, not stored, and stays the same for the link's life whatever happens to the shortlist.

### Runs and work

| Table | Columns | Filter | Access |
|---|---|---|---|
| `runs` | `client_id`, `kind` (`upload` \| `rescreen` \| `reapply` \| `golden` \| `eval`), `job_id` null, `unit_id` null, `source_id` null, `consent_at` null, `stage` (`receiving` \| `received` \| `read` \| `identity_hidden` \| `screened` \| `done`), `status` (`running` \| `done` \| `failed` \| `stopped`), `total int`, `closed_at`, `received_at`, `read_at`, `hidden_at`, `screened_at`, `done_at`, `made_by`, `by_role` | JOB where `job_id` is set, else C | U rw, J rw, A r |
| `run_uploads` | `run_id`, `client_id`, `seq`, `spool_name`, `file_name` null, `bytes_size`, `accept_ms`, `state` (`spooled` \| `unpacked` \| `refused`), `refuse_code` | as `runs` | U r, insert; J rw |
| `run_items` | `run_id`, `client_id`, `no int`, `upload_id`, `cv_id` null (set to null when the CV is deleted), `stage` (as `runs`), `outcome` (`ok` \| `skipped_duplicate` \| `already_held` \| `failed` \| `refused` \| null), `fail_code`, `file_kind`, `bytes_size`, `pages` | as `runs` | U r, J rw, A rw (`stage`, `outcome`, `fail_code`) |
| `work` | `id bigserial`, `client_id`, `kind`, `key` (unique with `kind`), `payload jsonb` (ids only: never a file name, a link code or a password), `run_id` null, `state` (`ready` \| `running` \| `done` \| `failed`), `attempts` (claims so far), `run_after`, `locked_by`, `locked_until`, `last_error_code`. A row is claimed at most N times: the client's setting `work_claims_max`, a whole number 1 to 20, default 3. Then it is `failed`; `last_error_code` is `worker_died` when the worker died on every claim | NONE | queue functions |
| `recent_views` | `client_id`, `user_id`, `target_kind` (`cv` \| `job`), `cv_id` null, `person_id` null, `job_id` null, `at`. One row per user and target | own user | U rw |

`runs` is the runs page of `DONE@d995f05` line 52 and the run inbox of step 2: one row per background job, kept as history until the reset. Done-of-total per stage is counted from `run_items`; cost is summed from `keep.ai_usage` by `run_id`. No copy of either is stored.

`run_items` hold a number, a stage and an outcome code. They hold no file name. A file that was stored has a `cvs` row, and its name lives there, tied to the person. A file refused before it was stored keeps only its number, kind, size and reason.

`run_uploads.file_name` holds the name from the upload request only until `unpack` has run. `unpack` copies it to `cvs.file_name` for a single file and then sets it to null; it also sets it to null for a ZIP, a refused upload and a stopped run. So after `unpack` no file name is left outside `cvs`, and none is ever in `work.payload`.

### AI results (fitted to the AI contract; closed)

| Table | Columns | Filter | Access |
|---|---|---|---|
| `skill_tags` | `client_id`, `list_version int`, `tag_id text`, `kind`, `names text[]`, `implies text[]`. Key: (`client_id`, `list_version`, `tag_id`) | C | U r, J r, A r |
| `cv_reads` | `cv_id` (key), `client_id`, `person_id`, `model`, `prompt_version`, `tag_list_version`, `masking_version`, `read_at`, `usage_id`, `call_id`, `instruction_lines text[]`, `card jsonb` | C (U: PERSON) | U r, J r, A rw |
| `cv_roles` | `client_id`, `person_id`, `cv_id`, `title`, `employer_kind`, `start`, `end`, `tags text[]`, `lines text[]`, `source` (`read` \| `judge`) | C (U: PERSON) | U r, J r, A rw |
| `facts` | `client_id`, `person_id`, `cv_id`, `kind` (`skill` \| `certificate` \| `language` \| `field`), `tag`, `status` (`found` \| `not_found`), `judged` (`met` \| `partly` \| `not_found` \| null), `level`, `lines text[]`, `source` (`read` \| `judge`), `asked_at_tag_list_version`, `call_id`, `prompt_version`, `model`, `tag_list_version`, `masking_version`, `flagged bool` | C (U: PERSON) | U r, J r, A rw |
| `overrules` | `client_id`, `person_id` null, `cv_id` null, `target_table`, `target_id`, `field`, `ai_value jsonb`, `person_value jsonb`, `reason`, `by_user`, `by_role`. Add only | PERSON where set | U r, insert; J r |

`card` holds what a list shows with no file load (`DONE@d995f05` lines 47 and 48): `title` (the latest role's), `short_line` (one line written by the read call from masked text, 90 characters at most, checked as in the security design, question 7), `work_months`, `counted_to` (a date) and `present bool`. Years of work on screen is `work_months`, plus the months since `counted_to` when `present` is true. The short CV is `cv_roles` plus `facts`, with quotes copied by code from the lines. No quote text is stored a second time.

A person's overrule of a fact, a role span or a masked detail is one `overrules` row, and the scoring code uses the person's value. The screen for it is built only for the criteria (`criteria.ai_draft`) and the band (`applications.person_band`, `decision`).

### Kept across a reset (schema `keep`)

| Table | Columns | Filter | Access |
|---|---|---|---|
| `keep.ai_calls` | `client_id`, `call_key` (unique per client), `purpose` (`read_cv` \| `draft_criteria` \| `judge`), `person_id` null (delete-cascade), `cv_id` null, `job_id` null, `request_text` null, `reply jsonb`, `prompt_version`, `model`, `tag_list_version`, `masking_version`, `usage_id` | C | A rw; U r (admin, for the scan) |
| `keep.ai_usage` | `at`, `client_id` null, `run_id` null (no foreign key), `subject_key` null, `purpose`, `call_key`, `model`, `prompt_version`, `input_tokens`, `output_tokens`, `cache_read_tokens`, `cache_write_tokens`, `cost_usd`, `ms`, `status` (`ok` \| `reused` \| `refused` \| `failed`), `origin` (`product` \| `evals_ledger` \| `mock`), `ledger_key` (unique, null). Add only | C, or null client for admin | U r (every column but `subject_key` and `call_key`), A insert |
| `keep.budget` | one row, the site's: `limit_usd`, `warn_usd`, `spent_usd`, `held_usd`. `limit_usd` is the hard stop for every client together: 10, set back to 10 by `keep.sql` at every start. No function a screen calls changes it | none | budget functions |
| `keep.client_limits` | `client_id` (key), `limit_usd` (0 or more), `set_by` (user id), `set_at`. One row for a client that set its own AI limit. The limit that applies to a client is the lower of this and the site's. No row: the site's. Emptied when `public` is rebuilt (a reset, a changed schema): every client is back on the site's limit | none | budget functions |
| `keep.budget_holds` | `call_key`, `usd`, `at` | none | budget functions |
| `keep.golden_pairs` | `client_id`, `cv_file_hash`, `job_text_hash`, `criteria_hash`, `person_id` null (delete-cascade), `band` (the expected band), `verdicts jsonb`, `model` (`expected_bands` for a pair set through `golden_pair_set`), `cost_usd`, `stored_at`, `set_by` (the user who set it; no foreign key, kept over a reset). A CV and a job are found again by `cv_file_hash` and `job_text_hash`, so a pair outlives a reset | C | U r (`client_id`, `model`, `cost_usd`, `stored_at` only), A rw |
| `keep.eval_runs` | `client_id` null (null: a round of the site, `evals/run.py --store`, read by every client), `mode` (`mock` \| `real`), `round int`, `at`, `what_changed`, `prompt_version`, `model`, `tag_list_version`, `pairs`, `same_band`, `within_one`, `verdicts_total`, `verdicts_same`, `hidden_total`, `hidden_kept`, `cost_usd` | C, or null client for a user's read | U r, A rw (its own client's, or the site's with no client set) |
| `keep.eval_results` | `client_id`, `eval_run_id`, `golden_pair_id` (delete-cascade), `person_id` null (delete-cascade), `band`, `verdicts jsonb` | C | A rw |

`call_key` is sha256 of the call kind, the request, the prompt version and the model, and every look-up also names the client. A stored reply with that key is reused: 0 calls, one `ai_usage` row with `status = reused` and cost 0.

`keep.ai_usage` is the stored usage event. Every cost on a screen is a sum over it. It holds no person id.

Item classes of round 003 (server-fix-4): `keep.eval_runs.client_id` and `keep.golden_pairs.set_by` are class C (a client's own rows, row filter on `client_id`; `set_by` is a user id and no text). Functions: `golden_pair_set(cv, job, band)` (user; checks the CV and job are the caller's and visible; writes the pair) and `eval_collect()` (AI role; per pair of its client: expected band, the band the product gave, hidden-instruction flag, model). Work kind `ai_eval` is queued by a user (it names no row) and run by the AI part.

A user reads money and counts from `keep`, never a result: no band, no verdict, no person id, no event key of a CV. The AI check page shows rates from `keep.eval_runs` and a count of golden pairs.

What the reset does to this schema: it sets `person_id` and `cv_id` to null and `request_text` to null on `ai_calls`, `golden_pairs` and `eval_results`, and keeps the rest. A rebuild of `public` drops the foreign keys from `keep` to `persons`; `init` adds them again after the rebuild, in the same run. So a repeat demo run finds its replies by `call_key` and costs $0 (`STAGES@d995f05`, pass lines). When the same CV comes back, the row is tied to the new person again. See the security design, question 2, for what this leaves.

### What happened

| Table | Columns | Filter | Access |
|---|---|---|---|
| `events` | `id bigserial`, `at`, `client_id`, `unit_id` null, `job_id` null, `run_id` null, `link_id` null, `item_no` null, `subject_key uuid` null, `name`, `stage` null, `actor_kind` (`user` \| `guest` \| `system` \| `module`), `actor_role`, `actor_user` null (the user who acted: always set when `actor_kind` is `user`, a user of the same client; the name is read from `users` when the event is read), `details jsonb`. Add only | For `r_user`: C, and JOB where `job_id` is set, and UNIT where `unit_id` is set, and role `admin` only where `name` is `access.blocked`. A row with no client: role `admin` only | U r; written by one function |
| `event_keys` | `name`, `key`, `type`. Seeded from [events.md](events.md) | none | the event function |
| `erasure_receipts` | `client_id`, `at`, `by_role`, `by_user` (the user who erased, a user of the same client), `counts jsonb` | C | U r (admin); erase function |

`subject_key` is a CV's or a person's `event_key`. It is a random number that means something only while that row exists. Events never hold `person_id`, `cv_id` or `application_id`.

### Modules

| Table | Columns | Filter | Access |
|---|---|---|---|
| `module_data` | `module`, `client_id`, `key`, `version`, `data jsonb`, `person_id` null | C | M rw |

### One row for the build

| Table | Columns |
|---|---|
| `meta` | `schema_hash`, `keep_hash`, `built_at`, `seed_version` |

## 4. Functions the schema provides

Each runs with the owner's rights and checks its caller. This is the whole list. Any other access goes through the row filters.

Owner's rights skip the row filters, so every function applies them itself. The rule for each one: it reads the caller's facts with `ctx_client()`, `ctx_units()`, `ctx_pay()` and `ctx_role()`, and refuses unless every id it is given names a row of the caller's client that the caller's own filter would show (`job_visible`, `person_visible`). A refusal looks like "not found". Each function has `search_path` set and is granted to the roles in "Called as" only.

| Function | Called as | Does |
|---|---|---|
| `session_start(user_code, token_hash)`, `session_get(token_hash, renew bool)`, `session_end(token_hash)` | `r_gate` | Sign-in rows. `session_get` returns the facts for `r_user` and ends an idle session. It moves `last_seen_at` only when `renew` is true |
| `link_gate(code_hash)` | `r_gate` | Returns the link's id, state, salt and password hash, or nothing |
| `link_result(link_id, ok, token_hash)` | `r_gate` | Takes a row lock on the link and checks its state again. Not live or ended: refuses, even when `ok` is true. Wrong: adds a try, locks at the limit. Right: makes a guest session, sets `first_opened_at`. Writes the event |
| `link_make(job_id, reviewer_id, level, code_hash, pw_hash, pw_salt)` | `r_user`, any signed-in user | Makes the link row with `people_key`, `sent_at` now and `ends_at` from `link_hours`. Refuses unless the job is visible to the caller, the reviewer is the client's, and `level` is in the client's `link_levels_offered`. Refuses `original` always. Writes `link.made` |
| `link_take_back(link_id)` | `r_user`, any signed-in user | Sets `taken_back`, ends the link's guest sessions. The link's job must be visible to the caller. Writes `link.taken_back` |
| `link_confirm(link_id)` | `r_user`, any signed-in user | Marks the link's answers confirmed and moves each accepted person on: one `applications` row, one `decisions` row and one event each. The link's job must be visible to the caller |
| `guest_pages(token)`, `guest_page(token, n)` (round 004) | `r_guest` | The CV's pages of one person on the link, by token, with the checks of `guest_person`: each page of `cv_pages` with its state (`pending` when no page is stored for the view as it is now); one page's PNG only when `ready`. A page the CV does not have: not found |
| `guest_pages_start(app, level, view_at, key)`, `guest_page_put(app, level, view_at, key, n, state, reason, png)` (round 004) | `r_jobs` | The jobs part stores the pages of one view: `stale` when the view was made again, `kept` when the same pages are stored, else `render`. A put for an older view stores nothing; a ready page must be a PNG |
| `guest_shortlist()`, `guest_person(token)`, `guest_answer(token, value, comment)` | `r_guest` | Read `shared_views` for the link's job and level, joined to `applications.shortlisted`. `guest_shortlist` returns each person's token; the other two find the person by token among the people shortlisted now, and refuse a token that matches nobody. Insert one answer; a second answer on the same person is refused. All three refuse when the link is locked, ended or taken back, when its level is no longer in `link_levels_offered`, and when the level is `original` |
| `work_add`, `work_claim(kinds, worker)`, `work_done`, `work_fail` | `r_jobs`, `r_ai`, `r_user` (add) | The queue. Claim takes one ready row with a row lock that skips locked rows. A row whose lock ran out is taken again only while its claims are below the client's `work_claims_max` (default 3); at the limit, claim marks it `failed` with `worker_died` and does not hand it out. `work_fail` uses the same limit. Runs take turns: among ready rows it picks the one whose run has the fewest rows in state `running`, then the lowest `id`. `work_add` as `r_user` takes only the kinds `unpack`, `job_file`, `ai_draft`, `mask`, `score` and a run, job or person the caller can see |
| `run_stop(run_id)` | `r_user`, any signed-in user | The run must be visible to the caller. Sets `status` to `stopped` and `closed_at`, deletes the run's `ready` work rows, marks its unfinished items `failed` with `run_stopped` and its spooled uploads `refused`. Rows already running finish. Writes `run.stopped` |
| `budget_hold(call_key, usd)`, `budget_settle(call_key, usage row)` | `r_ai` | One row update each. Hold refuses when spent + held + this call would pass the limit of the caller's client (the lower of its own and the site's) |
| `budget_get()` | `r_user`, `r_ai` | `limit_usd` (the caller's client's limit), `warn_usd`, `spent_usd`, `held_usd`, `site_limit_usd` |
| `budget_set_limit(usd, max_usd)` | `r_user` | Sets the limit of the caller's client only, from 0 to the lower of `max_usd` and the site's limit. Never changes the site's row. Once a minute per client (`slow_down`). Writes `budget.changed` in that client with the user. Returns the old limit |
| `event_add(name, ...)` | every role | Checks each key in `details` against `event_keys`. Refuses a value that is not a number, a true or false, or a short code |
| `hidden_match(kind, q)` | `r_user` | Says whether a search or an id would match something outside the caller's units or pay rank, inside the same client. It writes the `access.blocked` event itself and returns nothing to the caller, so no route can show its answer |
| `erase_person(person_id)` | `r_user`, any signed-in user (`DONE@d995f05` default 68) | The erase walk (security design, section 3). The person must be one the caller can see |
| `split_person(cv_id)` | `r_user`, any signed-in user | New person for that CV. Moves every row with that `cv_id`. The CV must be visible to the caller |
| `restrict_person(person_id, unit_ids[], reason)` | `r_module`, `r_user` | Sets who may see a person: only users with one of these units; an empty list opens the person to the client again. The person and the units must be of the caller's client; a user may name only units of their own, for a person they can see. Writes `person.restricted` |
| `user_unit_ids(user_id)` | inside `session_start`, `session_get`, `session_users` | The units a user is given and every unit below them |
| `session_users()` | `r_gate` | The sign-in page: for each client whose setting `sign_in_user` names a user, that one user with unit counts in the client's own words. No user type |
| `sees_all()` | `r_user` | True when nothing in the client is hidden from the caller (every unit, the top rank). Only such a user reads `access.blocked` events |
| `work_stuck(limit)` | `r_jobs` | Run items with no outcome whose work failed for good and that nothing else will finish. The `jobs` part ends each as failed, so the run ends |
| `uploads_stuck(limit)` | `r_jobs` | Uploads still `spooled` whose `unpack` work row failed for good, with the code. The `jobs` part refuses each as one run item with that code and removes the spooled file, so the run ends |
| `ai_usage_sum(run_id, cv_id)` | `r_user`, `r_jobs`, `r_ai` | Calls, tokens and cost of one run or one CV inside the caller's client, for the events `cv.scored` and `run.finished` |

## 5. Where each architecture rule is met

| Rule (`DONE@d995f05` section 2) | Where |
|---|---|
| The core is general: a person has CVs, a CV can be on many jobs | `persons`, `cvs.person_id`, `applications` (unique on job and CV). No client column decides behaviour |
| The link holds the status, the band, the decision and the shortlist flag | `applications.status`, `band`, `person_band`, `decision`, `shortlisted` |
| A status change touches the link only, never copies the CV, never runs the duplicate check | Section 3, "The link". The duplicate check is one function called from the upload work only |
| Personal data hangs off one person record | Rule "Person" in section 1. The list of tables is the erase walk in the security design |
| Client behaviour is a module, not a branch | `clients.module`, `module_data`, `settings`. The client's own words (`unit_kinds`, `reviewer_roles`), its job reference (`job_ref`), its outside systems (`connectors`) and its sign-in user (`sign_in_user`) are settings rows; `person_scopes` and `review_routes` are general tables a module or a user fills. No client name or client word is in the schema |
| Nothing is locked in | One schema file, rebuilt from nothing. No migrations |

## 6. Person overrules of AI values (check 5)

| AI-written value | The person's value beside it |
|---|---|
| `criteria` drafted by the AI | The edited columns, with `ai_draft` kept. Built on screen |
| `applications.band` | `person_band`, `decision`, with a `decisions` row. Built on screen |
| `verdicts` | `overrules` row |
| `facts`, `cv_roles`, `cv_reads.card` | `overrules` row |
| `mask_spans` (a detail found or missed) | `overrules` row |

AI-written columns with no person value and no overrule row: 0.
