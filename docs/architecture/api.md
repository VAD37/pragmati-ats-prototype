Agent draft.

# API

Round 001, 4 Dec. One row per route, for all 23 must steps. Slice A (steps 1 to 9 and 11) has shapes to code against in section 3. Slices B and C have one line each; their shapes are written when the slice starts. Tables: [tables.md](tables.md). Events: [events.md](events.md).

## 1. Rules for every route

| Rule | Detail |
|---|---|
| Base | Everything under `/api`. JSON in and out, UTF-8. Times are ISO 8601 in UTC. Ids are uuids |
| Who | P: anyone. U: any signed-in user. R: recruiter or admin. A: admin. G: a reviewer with a guest session |
| Signed-in session | A cookie, `sid`: a random token that scripts cannot read, sent over HTTPS only, same-site. Stored as a hash. Idle limit from the client's setting (bank 15 minutes, Silico 30) |
| Changes | Every route that changes something needs the header `X-Requested-With: app` |
| Scope | Every route runs as the caller's database role. A row the caller may not see does not exist for that route |
| Not found and not allowed | The same answer: 404, `not_found`, "Nothing found." If something exists outside the caller's units or pay rank, one `access.blocked` event is stored. A list that comes back empty for that reason does the same |
| Errors | `{"error": {"code": "snake_case", "message": "Plain words for the screen."}}`. Codes in section 4 |
| Lists | `{"items": [...], "total": n}`. `limit` (50 by default, 200 at most) and `offset` |
| Caching | Every answer carries `Cache-Control: no-store`. The front end may keep the quick look in memory for the session |
| Speed | No route calls the AI or opens a file. Slow work goes to the queue and the route answers at once |
| Screen text | The API returns codes and values. Sentences on screen are the UI's, except `error.message` |

## 2. Routes

### Slice A: jobs and screening

| Method and path | Who | Returns | Step |
|---|---|---|---|
| `GET /api/health` | P | `{ok, commit}` | P5, deploy check |
| `GET /api/session/users` | P | The seeded users to pick from | all |
| `POST /api/session` | P | `Session`. Sets the cookie | all |
| `GET /api/session` | U | `Session`, or 401 | all |
| `DELETE /api/session` | U | 204 | all |
| `GET /api/units`, `GET /api/sources`, `GET /api/skill-tags?q=` | U | Lists for the forms | 1, 2 |
| `GET /api/hr-positions` | R | Budgeted positions from the mock HR system. Silico: an empty list | 1 |
| `GET /api/job-templates` | U | Jobs saved as templates: `id`, `title`, `level`, `criteria_count` | 1 |
| `POST /api/jobs` | R | 201, `Job` in status `draft` | 1 |
| `PUT /api/jobs/{id}/file` | R | 202. Raw body: a PDF, Word or text file, 10 MB at most. `jobs` reads it, then the AI drafts | 1 |
| `GET /api/jobs` | U | `Job` list, without criteria. Filters: `status`, `tag`, `q`, `pay_band` | 1, 11 |
| `GET /api/jobs/{id}` | U | `Job` | 1 |
| `PATCH /api/jobs/{id}` | R | `Job`. Only while `draft` | 1 |
| `PUT /api/jobs/{id}/criteria` | R | `Job`. Replaces the list. Only while `draft` | 1 |
| `POST /api/jobs/{id}/confirm` | R | `Job` in status `confirmed`. The client's module may refuse with a message | 1 |
| `POST /api/runs` | R | 201, `Run` in stage `receiving`. Refused while the job is a draft | 2, P4 |
| `PUT /api/runs/{id}/files` | R | 202, `{upload_id, accept_ms}`. Raw body: one CV or one ZIP, 95 MB at most. File name in the header `X-File-Name`, URL-encoded | 2, 3, P4 |
| `POST /api/runs/{id}/close` | R | `Run`. No more files. A run with no upload for 10 minutes closes itself | 2, P4 |
| `GET /api/runs` | U | `Run` list, newest first: the runs page. Filters: `job_id`, `kind`, `status` | 2, P4 |
| `GET /api/runs/{id}` | U | `Run` | 2, P4 |
| `GET /api/runs/{id}/items` | U | `RunItem` list. Filter: `outcome` | 2, 3, P4 |
| `GET /api/persons/{id}` | U | The person, their sources and CVs | 3 |
| `POST /api/persons/{id}/split` | R | `{person_ids}`: two records again | 3 |
| `GET /api/events` | U | `Event` list, newest first. Filters: `run_id`, `job_id`, `name`, `stage`, `after` | 4, P1 |
| `GET /api/jobs/{id}/applications` | U | The screened list: `ApplicationRow` items, band counts, added AI cost | 5, 7 |
| `GET /api/applications/{id}` | U | One `ApplicationRow` with every quote, its decisions and its notes | 5, 9 |
| `GET /api/cvs` | U | The CV library: `Card` items. Filters: `q`, `tag`, `role`, `job_id`, `group_by` | 11 |
| `GET /api/cvs/{id}` | U | The quick look: card, short CV, jobs it is on. Never the file | 5 |
| `GET /api/cvs/{id}/text` | U | The read text by page and line | 5 |
| `GET /api/cvs/{id}/file` | U | The original, as a download only | 5 |
| `GET /api/cost` | U | `Cost` | 6 |
| `PUT /api/budget` | A | `Cost`. Sets the limit, never above `AI_BUDGET_USD` | 6 |
| `POST /api/jobs/{id}/rescreen` | R | 202, `Run` of kind `rescreen`. Stored results are reused | 7 |
| `GET /api/ai-check` | U | `AiCheck` | 8 |
| `POST /api/applications/{id}/decisions` | R | 201, `ApplicationRow`. Move up or down, pass, hold or reject, with a reason | 9 |

The golden-set and evaluation runs are started by the AI owner's command inside `ai`, not by a route. Each makes a `Run` row of kind `golden` or `eval`.

### Slice B: sharing (one line each)

| Method and path | Who | Returns | Step |
|---|---|---|---|
| `PUT /api/applications/{id}/shortlist` | R | `{on}` in, `ApplicationRow` out. Changes one row | 12 |
| `POST /api/jobs/{id}/shortlist/hide-identity` | R | Builds the shared view of each shortlisted person at the client's default level. Counts by kind. No AI call | 12 |
| `GET /api/jobs/{id}/shortlist?level=` | R | What a reviewer would see at that level | 12, 13 |
| `GET /api/reviewers` | R | Who can be sent a link | 13 |
| `POST /api/jobs/{id}/links` | R | 201: `{id, url, password, level, ends_at}`. The password is in this answer only | 13 |
| `GET /api/links` | U | The "Waiting" list: per link, reviewer, level, sent, opened, decided of total, ends | 13 |
| `POST /api/links/{id}/take-back` | R | The link, taken back | 15 |
| `GET /mock/messages` | P | The mock message box ([mocks.md](mocks.md)) | 13 |
| `POST /api/guest/open` | P | `{code, password}` in. 204 and a guest cookie, or a refusal | 14, 15 |
| `GET /api/guest/shortlist` | G | The job title, the level, and the people as numbered cards | 14 |
| `GET /api/guest/people/{n}` | G | One person at the link's level | 14 |
| `POST /api/guest/people/{n}/answer` | G | `{value, comment}` in: yes, hold or no. Once per person | 14 |
| `GET /api/guest/people/{n}/original` | G | 404 in the must steps. No level offered reaches it | 14 |
| `GET /api/needs-you` | U | Answers that wait for the recruiter, and other items that need a click | 16 |
| `POST /api/links/{id}/confirm` | R | Moves the accepted people on. One `applications` row and one event each | 16 |

### Slice C: the rest (one line each)

| Method and path | Who | Returns | Step |
|---|---|---|---|
| `GET /api/notes?target_kind=&target_id=`, `POST /api/notes` | U, R | Notes on a person, a CV, a job or an application | 10 |
| `GET /api/tags`, `POST /api/tags` | U, R | The client's tag list | 10 |
| `PUT /api/{cvs\|jobs\|applications}/{id}/tags` | R | Sets the tags on one thing. The list routes above filter by `tag` | 10 |
| `POST /api/persons/{id}/erase` | A | `{receipt: {id, at, counts}}` | 17 |
| `GET /api/erasure-receipts` | A | Receipts | 17 |
| `GET /api/home` | U | The five numbers and their chart series | 18 |
| `GET /api/ops` | U | Runs waiting, work waiting, last run's time, AI calls, cost, errors, memory per part | P2 |
| `GET /api/numbers` | U | Per pick and client: today, target, measured in this run, each labelled | P3 |
| `POST /api/applications/{id}/status` | R | Moves one CV to the next stage by hand, with a reason (`DONE.md` line 49) | 16 |
| `GET /api/recent`, `POST /api/recent` | U | The user's recently viewed CVs and jobs (`DONE.md` line 50) | none |
| `POST /api/jobs/{id}/apply-held` | R | 202, `Run` of kind `reapply`: a job scored against CVs already held, from stored facts. Shows the price of any open criteria first (`DONE.md` lines 42, 52) | none |
| `GET /api/cvs/{id}/fits` | U | The band for every open job of the same unit, from stored facts, no AI call (`DONE.md` line 42) | none |
| (no route) | | The reset is a command: [system-map.md](system-map.md), section 8 | P5 |

## 3. Shapes for slice A

`?` after a name means it may be null.

### Session

```
POST /api/session            {"user_code": "si-recruiter-us"}
Session = {
  user:   {code, name, role},                    // role: recruiter | manager | admin
  client: {code, name, next_stage_label, link_levels: [..]},
  units:  [{id, name, kind}],
  pay_top: "L6",
  idle_minutes: 15
}
```

### Jobs and criteria

```
POST /api/jobs  {
  made_from: "template" | "text" | "file",
  template_id?, text?,                           // text for made_from = text
  unit_id, title?, level?, place?, pay_band?, hr_position_id?
}
Job = {
  id, title, unit: {id, name}, hr_position_id?, level, place, pay_band?,
  made_from, status,                             // draft | confirmed | closed
  criteria_state,                                // none | drafting | drafted | failed
  nice_half, confirmed?: {role, name, at},
  criteria: [Criterion],
  counts: {cvs, shortlisted,
           by_band: {strong, good, partial, low, none},
           by_source: [{source_id, name, count}]},
  tags: [{id, name}], note_count
}
Criterion = {
  id, position, must, kind,                      // skill | years | certificate | language | field
  tag, any_of: [..], level, text,                // text: 90 characters at most
  drafted_by, edited                             // ai | person
}
PUT /api/jobs/{id}/criteria   {"criteria": [Criterion without id for a new line]}
```

| Rule | Detail |
|---|---|
| From text | The job is saved, `criteria_state` is `drafting`, and the AI drafts in the background. The screen asks `GET /api/jobs/{id}` until it is `drafted` or `failed` |
| From a file | `POST /api/jobs` with `made_from: "file"`, then `PUT /api/jobs/{id}/file`. Same wait |
| From a template | The template's criteria are copied. `drafted` at once. No AI call |
| The same text again | The stored draft is reused. No AI call |
| Confirm | At most 8 must-haves. After it the job and its criteria cannot be changed. Nothing is screened before it |
| Failed draft, or AI refused | `criteria_state` is `failed`. The recruiter writes the criteria by hand and confirms |

### Runs

```
POST /api/runs   {"job_id", "source_id", "consent_at", "kind": "upload"}
PUT  /api/runs/{id}/files      raw bytes;  X-File-Name: CV%20one.pdf
  -> 202 {"upload_id", "accept_ms"}
Run = {
  id, kind,                                      // upload | rescreen | reapply | golden | eval | link_send
  job?: {id, title}, source?: {id, name},
  by: {role, name}, started_at, ended_at?,
  stage,                                         // receiving | received | read | identity_hidden | screened | done
  status,                                        // running | done | failed | stopped
  total,
  stages: {received: n, read: n, identity_hidden: n, screened: n, done: n},   // items that passed each stage
  skipped, failed, ai_calls, cost_usd
}
RunItem = {
  no, stage, outcome?,                           // ok | skipped_duplicate | already_held | failed | refused
  fail_code?, message?, file_kind, bytes_size, pages?,
  cv?: {id, file_name}
}
```

| Rule | Detail |
|---|---|
| One run | One batch from one source with one consent time. Three batches are three runs |
| Many requests | A run takes one request per file or per ZIP. The browser may send 4 at once. A ZIP over 95 MB is refused with "This ZIP is over 95 MB. Split it and upload the parts into the same run." |
| Accept time | `accept_ms` is the time from the last byte arriving to the answer leaving, measured at the server and stored on `run_uploads`. Step 2's pass line is 250 ms. The route writes the bytes to the spool as they arrive, adds one work row and answers. It does not hash, unpack or read |
| The same file again | In the same client: skipped, `skipped_duplicate`. Already held and now on a new job: `already_held`, a new link to that job, no new read |
| Limits | Security design, question 6 |

### The screened list

```
GET /api/jobs/{id}/applications
    ?band=&decision=&shortlisted=&tag=&source_id=&q=&sort=&limit=&offset=&track=filter
-> {
  items: [ApplicationRow], total,
  bands: {strong, good, partial, low, none},
  ai: {calls_added, cost_added_usd},
  order: "missing_first"
}
Card = {
  cv_id, person_id, name, title?, years?, short_line?,
  tags: [{id, name}], instruction_flag
}
ApplicationRow = {
  id, card: Card,
  band?, person_band?, decision?,                // decision: pass | hold | reject
  status, shortlisted,
  missing_musts, not_checked,
  results: [{criterion_id, result,               // met | partly | not_found | not_checked
             quote?: {line_id, page, text}}],
  sources: [name], note_count, reused,
  actions: [..]                                  // move_next | move_up | reject | shortlist | note | tag | open_original | erase
}
```

| Rule | Detail |
|---|---|
| No AI | This route reads stored rows. `ai.calls_added` is the calls made for this job since its last finished run: 0 after a filter change or a repeat run |
| Filter events | The UI adds `track=filter` when the user changed a filter. The route then stores one `list.filtered` event |
| Order | `sort=missing_first` is the default (criteria, step 5). `sort=best_first` uses the band, then `order_key` |
| Quotes | Copied by code from the stored lines, by line id. A row holds one quote per criterion; `GET /api/applications/{id}` holds all |
| Actions | Worked out by the server from the caller's role and the row's state. The same list feeds the button and the right-click menu |

### Quick look, text, file

```
GET /api/cvs/{id} -> {
  card: Card,
  person: {id, name, sources: [{name, consent_at}], cv_count},
  pages_total, pages: [{page, status}],          // text | image | unreadable_font
  roles: [{title, employer_kind, start, end, tags: [..]}],
  facts: [{kind, tag, level, status, quotes: [{line_id, page, text}]}],
  on_jobs: [{application_id, job: {id, title}, band?, status}],
  file: {name, kind, bytes_size}
}
GET /api/cvs/{id}/text -> {pages: [{page, status, lines: [{id, text}]}]}
GET /api/cvs/{id}/file -> the bytes, Content-Disposition: attachment
```

### Decisions

```
POST /api/applications/{id}/decisions
  {"field": "band" | "decision", "value": "...", "reason": "20 characters or more"}
-> 201 ApplicationRow
```

A decision is added, never changed: there is no `PUT` or `DELETE`. The AI band stays beside the person's value.

### Cost and the AI check

```
Cost = {
  limit_usd, warn_usd, spent_usd, held_usd, hard_cap_usd,
  outside_product_usd,                           // the evaluation ledger
  per_cv_usd,
  runs: [{run_id, job_title, cvs, ai_calls, cost_usd, per_cv_usd}],
  quoted_old_system: {usd_per_run: 4.12, label: "quoted"}
}
PUT /api/budget   {"limit_usd": 3.21}

AiCheck = {
  pass_line_pct: 60,
  golden?: {pairs, model, cost_usd, stored_at},
  rounds: [{round, at, what_changed, pairs, same_band_pct, within_one_pct,
            per_criterion_pct, hidden_kept, hidden_total, cost_usd}]
}
```

### Events

```
Event = {id, at, name, stage?, actor_kind, actor_role,
         run_id?, job_id?, link_id?, item_no?, subject?: {cv_id, name}, details: {..}}
```

`subject` is filled when the read happens, from the event key, only if the CV still exists and the caller may see it. It is not stored.

## 4. Error codes

| Code | Status | When |
|---|---|---|
| `not_signed_in` | 401 | No session, or it ended |
| `not_found` | 404 | Not there, or not the caller's to see |
| `role_not_allowed` | 403 | The caller's role may not do this action |
| `bad_request` | 422 | A field is missing or has the wrong shape. `message` names it |
| `too_many_musts` | 422 | More than 8 must-haves |
| `reason_too_short` | 422 | A reason under 20 characters |
| `criteria_not_confirmed` | 409 | A run on a draft job |
| `job_locked` | 409 | A change to a confirmed job |
| `run_closed` | 409 | A file sent to a closed run |
| `file_too_large` | 413 | Over 95 MB a request |
| `too_many_runs` | 429 | 2 open runs for this client already |
| `storage_full` | 503 | The spool is full |
| `outside_system_down` | 503 | Sign-in or the HR system is not answering. `message` says which |
| `link_refused` | 403 | Guest: a wrong link or a wrong password (one message for both), locked, ended, or taken back (a message each) |
| `budget_capped` | 422 | A limit above `AI_BUDGET_USD` |

A file that is the wrong type, too long or unsafe is not an error of the upload route: the route answers 202, and the file shows on the run as `refused` or `failed` with a plain message.
