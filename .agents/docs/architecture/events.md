Agent draft.

# Stored events

Round 001, 4 Dec. Every stored event: its name, its fields, and which must step writes it. Plain-word names come from `.agents/docs/product/criteria.md`. These are the final names. The telemetry owner builds the numbers from them.

Changed in round 002: two new names (`run.stopped`, `person.name_typed`), one new key (`held_back`), who writes `message.sent`, `cv.instruction_flagged` and `module.failed`, the step of `cv.failed`, the page sum, and who may read an event. Listed in `d995f05:.agents/runs/002-skeleton-and-slice-a/architecture-report.md`.

## 1. Rules

| Rule | Detail |
|---|---|
| One writer | The database function `event_add`. No code inserts into `events` directly |
| Add only | No update and no delete, for any role. The reset empties the table |
| Same transaction | An event is stored in the transaction that did the thing. If the thing rolls back, so does the event |
| No personal data | An event never holds a name, an email, a phone, a file name, a note, a reason, a comment or any other text a person typed or a CV held. It never holds `person_id`, `cv_id` or `application_id` |
| How a CV or person is named | `subject_key`: the CV's or the person's event key. It means nothing once that row is deleted |
| Allowed values in `details` | A number, true or false, or a short code: letters, digits and `_ . : + -`, 64 characters at most. No spaces, no `@`. Times are ISO text. Ids of jobs, runs, links, tags and decisions are allowed |
| Allowed keys | Only the keys listed below for that name (table `event_keys`). An unknown name or key is refused, and the action fails in tests |
| Free text lives elsewhere | A decision's reason: `decisions.reason`. A reviewer's comment: `link_answers.comment`. Both are tied to the person and erased with them. The event holds the length only |
| Who may read | A user reads the events of their own client, of jobs they can see, and of their own units where the event has a unit. `access.blocked` is read only by a user from whom nothing in the client is hidden (every unit and the top pay rank: `sees_all()`), so a refusal never tells the refused user what exists. An event with no client (`link.refused` for an unknown code) is read by no user |
| No counter for a refusal of sight | No Prometheus counter is kept for `access.blocked`. Its count is read from `events`, by an admin |

## 2. Columns on every event

| Column | Holds |
|---|---|
| `id`, `at` | Order and time |
| `client_id`, `unit_id` | Whose event it is. The activity log shows only the current client and the user's units. `unit_id` is set on every event about a job (the job's unit), a note or a tag (its unit), and a fence or a merge (the unit of the job or run that caused it) |
| `job_id`, `run_id`, `link_id`, `item_no` | What it belongs to, when it applies |
| `subject_key` | The CV or person, as above |
| `name`, `stage` | The name below. The run stage, when it applies: `received`, `read`, `identity_hidden`, `screened`, `done` |
| `actor_user` | The id of the user who acted. Always set when `actor_kind` is `user`, and always a user of the event's client (the table refuses anything else). Empty for `guest`, `system` and `module`. The name is not stored: it is read from `users` when the log is shown |
| `actor_kind`, `actor_role` | `user`, `guest`, `system` or `module`; and `recruiter`, `manager`, `admin`, `bank_manager`, `client_manager`, `jobs`, `ai`, or the module's name |
| `details` | The fields below |

## 3. The events

| Name | Plain words (criteria) | Step | Written by | Fields in `details` |
|---|---|---|---|---|
| `job.made` | job made | 1 | api | `made_from` |
| `criteria.drafted` | criteria drafted by AI | 1 | ai | `count`, `must_count`, `reused`, `usage_id` |
| `criteria.confirmed` | criteria confirmed | 1 | api | `count`, `must_count`, `edited_count` |
| `run.started` | run started | D | api | `kind` (upload, rescreen, reapply). The user who started it, in the actor columns. One per run, written when the run is made; stage `received` for an upload, none for a repeat |
| `run.received` | batch received | 2, P4 | api | `kind`, `source_id`, `files` |
| `run.stage_changed` | run stage changed | 2, P4 | jobs | `done`, `total` |
| `cv.read` | CV read | 2 | jobs | `file_kind`, `pages_found`, `pages_read`, `pages_image`, `pages_unreadable`, `hidden_dropped`. Always `pages_found` = `pages_read` + `pages_image` + `pages_unreadable` |
| `cv.failed` | CV failed | 2, 4, P4 | jobs, ai | `fail_code`. One per run item that ends `failed`, at any stage; the `stage` column says where. `no_name_found` is the code of step 4 |
| `run.stopped` | (security, question 6) | 2 | api | `dropped` (waiting work rows dropped) |
| `run.finished` | run finished | 2, P4 | jobs | `total`, `ok`, `skipped`, `failed`, `seconds`, `ai_calls`, `cost_usd` |
| `upload.refused` | (security, question 6) | 2 | api, jobs | `reason` (the refusal code, such as `storage_full`, `run_stopped`, `zip_too_large_unpacked`, `zip_too_many_files` or `worker_died`), `file_kind`, `bytes_size` |
| `cv.duplicate_skipped` | duplicate file skipped | 3 | jobs | `reason` |
| `person.merged` | person records merged | 3 | jobs | `matched_on`, `sources` |
| `person.split` | merge split | 3 | database (`split_person`) | none. `subject_key` is the new person |
| `cv.identity_hidden` | identity hidden | 4 | jobs | `name`, `email`, `phone`, `id_number`, `link`, `address`, `birth_date`, `pay`, `employer` (a count each), `held_back` (lines held back as instructions), `masking_version`, `scan_ok` |
| `person.name_typed` | (security, question 3: no name found) | 4 | api | none |
| `ai.call_blocked` | (security, question 3) | 4 | ai | `reason`, `purpose` |
| `cv.scored` | CV scored | 5 | jobs | `band`, `model`, `input_tokens`, `output_tokens`, `cost_usd`, `reused`, `judge_calls`, `rule_version` |
| `cv.instruction_flagged` | (security, question 7) | 8 | jobs, ai | `lines` (a count), `by` (`pattern`, `ai`) |
| `ai.call_refused` | AI call refused | 6 | ai | `reason` (`budget`, `daily_cap`, `down`), `purpose` |
| `budget.changed` | (step 6, the limit test) | 6 | database (`budget_set_limit`) | `old_usd`, `new_usd`: the caller's client's limit. Stored in that client only |
| `budget.warned` | (budget rules, $8) | 6 | ai | `spent_usd`, `warn_usd` |
| `list.filtered` | filter changed | 7 | api | `keys`, `shown`, `ai_calls_added` |
| `run.repeated` | run repeated | 7 | api | `reused`, `new_calls` |
| `golden.stored` | golden set stored | 8 | ai | `pairs`, `model`, `cost_usd` |
| `eval.run_stored` | evaluation run stored | 8 | ai | `round`, `pairs`, `same_band`, `within_one`, `cost_usd` |
| `eval.started` | an AI check round started | 8 | user | `pairs` |
| `application.decided` | decision made | 9 | api | `field` (`band`, `decision`), `old`, `new`, `reason_chars`, `decision_id` |
| `note.written` | note written | 10 | api | `target_kind`, `chars` |
| `tag.set` | tag set | 10 | api | `target_kind`, `tag_id`, `on` |
| `access.blocked` | access blocked | 11 | api, through `hidden_match` | `reason` (`unit`, `pay_band`, `person_scope`), `target_kind`. Read only by a user with every unit and the top pay rank |
| `shortlist.changed` | added to shortlist | 12 | api | `on`, `count` |
| `share.view_made` | identity hidden for sharing | 12 | api | `level`, and a count per kind as in `cv.identity_hidden` |
| `share.pages_made` | the CV pages of one shared view made, identity hidden in place (round 004) | 12 | jobs | `level`, `ready`, `withheld` (pages) |
| `share.held` | person held back from a level | 12 | api | `level`, `reason` (`identity_step_missing`, `identity_left`), `count` (what was left, 0 when the step is missing). One per held person and level |
| `link.made` | link made | 13 | api | `level`, `ends_at` (the sender's `expires_in_days`, else the client's `link_hours`), `reviewer_role`, `people` |
| `message.sent` | mock message sent | 13 | api, outbox listener `mail` | `kind` (`link`, `password`: written in the transaction that makes the link; `notice_opened`, `notice_answered`: by the listener `mail` of module `mock_notify`, once each per link) |
| `link.opened` | link opened | 14 | api | `level`, `first` |
| `review.answered` | reviewer decision | 14 | api, as guest | `value`, `comment_chars` |
| `link.wrong_password` | (step 15, tries 1 to 4) | 15 | api | `tries` |
| `link.refused` | link refused | 15 | api | `reason` (`locked`, `ended`, `taken_back`, `unknown`) |
| `link.taken_back` | (step 15, given) | 15 | api | none |
| `review.confirmed` | (step 16, the recruiter's click) | 16 | api | `accepted`, `held`, `declined`. The client's modules hear it in the same transaction with `accepted_person_ids` (Silico: the placed-person restriction fires, one `person.restricted` each) |
| `application.status_changed` | status changed | 16 | api | `old`, `new`, `via` (`review`, `by_hand`, `system`), `decision_id` |
| `person.restricted` | who may see a person changed | 16 | module or api, through `restrict_person` | `units` (how many units may see the person now; 0: everyone again), `reason` (a code), `by` (`user` or `module`). The unit is in the event's `unit_id` when there is one |
| `person.erased` | person erased | 17 | api | `receipt_id`, `tables`, `rows` |
| `cv.original_opened` | (`DONE@d995f05` line 49) | none | api | none |
| `module.failed` | (a module's handler failed) | none | api | `module`, `event` |
| `reset.done` | reset done | P5 | init | `seed_version`, `kept_calls` |

Steps 18, P1, P2 and P3 write no event of their own. They read.

## 4. The usage event

"AI usage" in the criteria (steps 5, 6, P2, P3) is a row of `keep.ai_usage`, not a row of `events`. It is kept apart so that the reset cannot forget money already spent.

| Column | Holds |
|---|---|
| `at`, `client_id`, `run_id`, `subject_key` | When, whose, which run, which CV (by event key) |
| `purpose`, `call_key`, `prompt_version`, `model` | `read_cv`, `draft_criteria` or `judge`; the reuse key; versions |
| `input_tokens`, `output_tokens`, `cache_read_tokens`, `cache_write_tokens`, `cost_usd`, `ms` | The same fields as a line of `evals/ledger.jsonl` |
| `status` | `ok` (paid), `reused` (stored reply, $0), `refused` ($0), `failed` (a timed-out call keeps its hold as cost) |
| `origin` | `product`, `evals_ledger` (loaded from `evals/ledger.jsonl` at start) or `mock` |

Every cost on a screen is a sum over this table. `cv.scored` repeats the cost of one CV for the log line only; no sum uses it.

## 5. Checks a script can run

| Check | Target |
|---|---|
| Event names stored that are not on this page | 0 |
| Keys in `details` not listed for their name | 0 |
| Planted names, emails, phones and ID numbers found in `events` and `keep.ai_usage` | 0 |
| Must-step actions in a story run with no event from the table above | 0 |

## Outbox listeners (round 003, server-b)

The events table is the outbox. `app/core/outbox.py` keeps one cursor per listener (`outbox_cursors`) and hands the events after it, whose names the listener subscribed to, to its handler. An event is given only once it is 3 seconds old (a transaction that has not committed cannot hide behind the cursor). Both listeners belong to the module `mock_notify`: a client without it gets neither (`outbox_module_on`).

| Listener | Subscribes to | Does |
|---|---|---|
| `feed` | `job.made`, `criteria.drafted`, `run.finished`, `link.made`, `link.opened` (first only), `review.answered`, `review.confirmed`, `link.refused`, `link.taken_back` | One row in `notifications` per event (`GET /api/notifications`: the bell and Recent). Same transaction as the cursor move; `event_id` is unique, so a repeat is one row |
| `mail` | `link.opened`, `review.answered` | A `notice` mock message in the sender's own box (the box the link was made from): first open, and when every person is answered. No link code, no password. Writes `message.sent` with `notice_opened` or `notice_answered` |

`application.status_changed` also comes with `via: by_hand` from `POST /api/applications/{id}/status`.
