Agent draft.

# API

Round 001, 4 Dec. One row per route, for all 23 must steps. Slice A (steps 1 to 9 and 11) has shapes to code against in section 3. Slices B and C have one line each; their shapes are written when the slice starts. Tables: [tables.md](tables.md). Events: [events.md](events.md).

Changed in round 002 after the security owner's paper attack and the product owner's four gaps. Every change is listed in `d995f05:.agents/runs/002-skeleton-and-slice-a/architecture-report.md`.

## 1. Rules for every route

| Rule | Detail |
|---|---|
| Base | Everything under `/api`. JSON in and out, UTF-8. Times are ISO 8601 in UTC. Ids are uuids |
| Who | P: anyone. U: any signed-in user. R: recruiter or admin. A: admin. G: a reviewer with a guest session |
| Signed-in session | A cookie, `sid`: a random token that scripts cannot read, sent over HTTPS only, same-site. Stored as a hash. Idle limit from the client's setting (bank 15 minutes, Silico 30) |
| Idle time and polling | A request the page makes on a timer carries the header `X-Background: 1`. It is answered as usual and does not renew the session (`session_get` with `renew` false). Only a request a person caused renews it. The UI sends the header on every timed refresh: the runs page, a run, a job's draft wait, the operations page, "Needs you", the message box |
| Message box cookie | A cookie, `box`: 32 random hex characters that scripts cannot read, HTTPS only, same-site, path `/`, kept until the browser closes. `api` sets it on `POST /api/session` when the request has none, and keeps it through sign-out and a change of user. It names the browser's own mock message box ([mocks.md](mocks.md)). It is not stored in the database |
| Changes | Every route that changes something needs the header `X-Requested-With: app` |
| Scope | Every route runs as the caller's database role. A row the caller may not see does not exist for that route |
| Not found and not allowed | The same answer: 404, `not_found`, "Nothing found." If something exists outside the caller's units or pay rank, one `access.blocked` event is stored. A list that comes back empty for that reason does the same |
| Errors | `{"error": {"code": "snake_case", "message": "Plain words for the screen."}}`. Codes in section 4 |
| Lists | `{"items": [...], "total": n}`. `limit` (50 by default, 200 at most) and `offset` |
| Caching | Every answer carries `Cache-Control: no-store`. The front end may keep the quick look in memory for the session |
| Speed | No route calls the AI or opens a file. Slow work goes to the queue and the route answers at once |
| Sorting and grouping | `sort` and `group_by` take only values from fixed lists in code. The route maps the value to SQL it wrote itself. Any other value: `bad_request`. No request text is ever pasted into SQL; every other value is bound |
| Logs | `api` and the proxy log the method, the path without the query, the status and the time. Never the query, a body, a cookie or a header. So a search text (`q=`) is in no log |
| Visitor address | The `CF-Connecting-IP` header, which the proxy passes on only for requests that came through the tunnel. With none (a local start): the socket's address |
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
| `GET /api/job-refs` | R | The ids a job can take in the client's own system, served by the client's module from its outside system (setting `connectors`). A client with no connector: an empty list. An item may carry `detail`, one plain line the module writes for the form | 1 |
| `GET /api/units/{id}/review-route` | R | Who checks this unit's shortlists: named people in order, each with a level (`DONE@d995f05` default 67) | 13 |
| `GET /api/job-templates` | U | Jobs saved as templates: `id`, `title`, `level`, `criteria_count` | 1 |
| `POST /api/jobs` | R | 201, `Job` in status `draft`. A text is 20,000 characters at most (`text_too_long`) and is cleaned before it is stored (security design, question 3). 30 drafts an hour per client (`slow_down`) | 1 |
| `PUT /api/jobs/{id}/file` | R | 202. Raw body: a PDF, Word or text file, 10 MB at most (`job_file_too_large`). `jobs` reads it, then the AI drafts | 1 |
| `GET /api/jobs` | U | `Job` list, without criteria. Filters: `status`, `tag`, `q`, `pay_band` | 1, 11 |
| `GET /api/jobs/{id}` | U | `Job` | 1 |
| `PATCH /api/jobs/{id}` | R | `Job`. `{title?, description?, level?, place?, nice_half?}`. Only while `draft`; after that 409 `job_locked`, with `field` when one field was sent | 1 |
| `PUT /api/jobs/{id}/criteria` | R | `Job`. Replaces the list. Only while `draft` | 1 |
| `POST /api/jobs/{id}/confirm` | R | `Job` in status `confirmed`. The client's module may refuse with a message | 1 |
| `POST /api/runs` | R | 201, `Run` in stage `receiving`. Refused while the job is a draft | 2, P4 |
| `PUT /api/runs/{id}/files` | R | 202, `{upload_id, accept_ms}`. Raw body: one CV or one ZIP, 95 MB at most. A ZIP over 1,500 files or over 200 MB once opened: 413, refused here from its list of files. File name in the header `X-File-Name`, URL-encoded | 2, 3, P4 |
| `POST /api/runs/{id}/close` | R | `Run`. No more files. A run with no upload for 10 minutes closes itself. So does a run 30 minutes after it opens, whatever arrives | 2, P4 |
| `POST /api/runs/{id}/stop` | R | `Run` in status `stopped`. Drops the run's waiting work (`run_stop`). Files already being worked on finish. One `run.stopped` event | 2, P4 |
| `GET /api/runs` | U | `Run` list, newest first: the runs page. Filters: `job_id`, `kind`, `status` | 2, P4 |
| `GET /api/runs/{id}` | U | `Run` | 2, P4 |
| `GET /api/runs/{id}/items` | U | `RunItem` list. Filter: `outcome` | 2, 3, P4 |
| `GET /api/persons/{id}` | U | The person, their sources and CVs | 3 |
| `POST /api/persons/{id}/split` | R | `{person_ids}`: two records again | 3 |
| `PUT /api/persons/{id}/units` | R | `{unit_ids, reason?}` in, `{unit_ids}` out. Keeps the person to these units of the client (an empty list: every unit again). `reason`: `by_hand` (default) or `client_exclusive` | 11 |
| `PUT /api/persons/{id}/name` | R | 202. `{name}` in. For a CV that stopped with `no_name_found`: stores the name and queues the mask again for the person's CVs. One `person.name_typed` event | 4 |
| `GET /api/events` | U | `Event` list, newest first. Filters: `run_id`, `job_id`, `name`, `stage`, `after` | 4, P1 |
| `GET /api/jobs/{id}/applications` | U | The screened list: `ApplicationRow` items, band counts, added AI cost | 5, 7 |
| `GET /api/applications/{id}` | U | One `ApplicationRow` with every quote, its decisions and its notes | 5, 9 |
| `GET /api/cvs` | U | The CV library: `Card` items. Filters: `q`, `tag`, `role`, `job_id`, `group_by` | 11 |
| `GET /api/cvs/{id}` | U | The quick look: card, short CV, jobs it is on. Never the file | 5 |
| `GET /api/cvs/{id}/text` | U | The read text by page and line. `?view=masked`: the masked lines, what the AI is sent | 5 |
| `GET /api/cvs/{id}/file` | U | The original, shown in the page (`inline`, never a download), `no-store`, under a name the server makes. One `cv.original_opened` event each time | 5 |
| `GET /api/cost` | U | `Cost` | 6 |
| `PUT /api/budget` | A | `Cost`. Sets the AI limit of the caller's client only, from 0 to `hard_cap_usd`. The site's limit is never changed by a route. One change a minute per client (`slow_down`). One `budget.changed` event in that client, with the user | 6 |
| `POST /api/jobs/{id}/rescreen` | R | 202, `Run` of kind `rescreen`. Stored results are reused | 7 |
| `GET /api/ai-check` | U | `AiCheck` | 8 |
| `PUT /api/ai-check/golden` | U | body `{pairs: [{cv_id, job_id, band}]}` (1 to 100); sets the expected band of each CV on its job for the caller's client (set again: the band changes, no second pair); answers `AiCheck`. 404 `not_found` when a CV or job is not the caller's or not visible, 422 on a band outside the four. Writes `golden.stored` (count, `model: expected_bands`, cost 0) naming the user | 8 |
| `POST /api/ai-check/rounds` | U | no body; 202 `{queued, round, pairs}`. Queues one `ai_eval` work row (AI part) over the client's golden pairs; 409 `no_golden_set` when it has none. Two starts at once are one round. Writes `eval.started` (`pairs` only) naming the user; the AI part later writes `eval.run_stored`. The round shows on `GET /api/ai-check` (rounds oldest first, the page reads the last) | 8 |
| `GET /api/ai/calls?run_id=&job_id=&limit=&offset=` | U | `AiCalls`, section 3 "AI calls": one row per AI call of the caller's client, with the totals | D |
| `GET /api/ai/state?run_id=` | U | `{up, failed, mode, control}` (`mode` = ok \| off \| fault_timeout \| fault_invalid \| fault_low_conf \| budget_off) (`control` = this client's AI switch, below): the AI part answers its health route (one probe per 5 s for the whole api process) and this run's failed AI calls. The run page polls this, never `/api/ops` (gate 3 r2, row 52) | D |
| `GET /api/admin/ai-control` | U | `{enabled, off_until, fault, fault_until, screening}`: this client's AI switch. `screening` = `ai` \| `rules_only` \| `needs_person` | D |
| `PUT /api/admin/ai-control` | admin | body `{enabled?: bool, fault?: none\|timeout\|invalid\|low_confidence, minutes?: 1-60 (15), for `enabled:false` and for a fault: both end alone}`. Role `admin` (env `AI_CONTROL_ROLES`); others 403. A fault other than `none` also needs env `AI_FAULTS=on` (compose default on; code default off), else 403 `faults_disabled`. Stored in `settings` (`ai.enabled`, `ai.fault`), one `settings.changed` event (area `ai`), a fault ends alone. Also `tenant_budget` `{budget_usd, spent_usd, remaining_usd, calls, source}` in both GETs and `/api/ai/state` `control`: this client's monthly AI budget (`budget_usd_month` in the PUT body, 0..100000, setting `ai.budget_usd_month`; no row: env `AI_TENANT_BUDGET_USD_MONTH`, default 450) and its spend this month; at the budget calls are refused (`ai.call_refused` reason `tenant_budget`), screening is `rules_only` and `mode` is `budget_off`. A screened application carries `screened_by` = `ai` \| `rules_only` \| `needs_person` | D |
| `POST /api/applications/{id}/decisions` | R | 201, `ApplicationRow`. Move up or down, pass, hold or reject, with a reason | 9 |

The golden-set and evaluation runs are started by the AI owner's command inside `ai`, not by a route. Each makes a `Run` row of kind `golden` or `eval`.

### Slice B: sharing (one line each)

| Method and path | Who | Returns | Step |
|---|---|---|---|
| `PUT /api/applications/{id}/shortlist` | R | `{on}` in, `ApplicationRow` out. Changes one row | 12 |
| `POST /api/jobs/{id}/shortlist/hide-identity` | R | Builds the shared view of each shortlisted person at the client's default level. Counts by kind. No AI call | 12 |
| `GET /api/jobs/{id}/shortlist?level=` | R | What a reviewer would see at that level. A level that is not in the client's `link_levels_offered`, and `original` always: `level_not_offered` | 12, 13 |
| `GET /api/reviewers` | R | Who can be sent a link | 13 |
| `POST /api/jobs/{id}/links` | R | 201: `{id, url, password, level, ends_at}`. The password is in this answer only. `api` makes the code and the password, calls `link_make`, and posts the two mock messages itself to the box named by the caller's `box` cookie, all in one transaction. Nothing goes through the queue. A level that is not offered: `level_not_offered`. The message box not answering within 8 seconds: no link is made, `outside_system_down` | 13 |
| `GET /api/links` | U | The "Waiting" list: per link, reviewer, level, sent, opened, decided of total, ends | 13 |
| `POST /api/links/{id}/take-back` | R | The link, taken back | 15 |
| `GET /mock/messages` | P | The caller's own mock message box, named by the `box` cookie. No cookie: an empty list. No other box can be asked for ([mocks.md](mocks.md)) | 13 |
| `POST /api/guest/open` | P | `{code, password}` in. 204 and a guest cookie, or a refusal | 14, 15 |
| `GET /api/guest/shortlist` | G | The job title, the level, and the people as cards, each with a `token`. The page numbers the cards; the number is never sent back | 14 |
| `GET /api/guest/people/{token}` | G | One person at the link's level. A token that matches nobody on the shortlist now: `not_found` | 14 |
| `POST /api/guest/people/{token}/answer` | G | `{value, comment}` in: yes, hold or no. Once per person; a second answer: `already_answered`. A person taken off the shortlist: `not_found` | 14 |
| `GET /api/guest/people/{token}/original` | G | `level_not_offered` in the must steps. No level offered reaches it | 14 |
| `GET /api/needs-you` | U | Answers that wait for the recruiter, and other items that need a click | 16 |
| `POST /api/links/{id}/confirm` | R | Moves the accepted people on. One `applications` row and one event each | 16 |

### Slice C: the rest (one line each)

| Method and path | Who | Returns | Step |
|---|---|---|---|
| `GET /api/notes?target_kind=&target_id=`, `POST /api/notes` | U, R | Notes on a person, a CV, a job or an application. A note belongs to one unit: the job's, or for a person or a CV the `unit_id` in the request (needed only when the user has more than one unit). Users of other units do not see it | 10 |
| `GET /api/tags`, `POST /api/tags` | U, R | The client's tag list | 10 |
| `PUT /api/{cvs\|jobs\|applications}/{id}/tags` | R | Sets the tags on one thing, for one unit as a note is. The list routes above filter by `tag` | 10 |
| `POST /api/persons/{id}/erase` | A | `{receipt: {id, at, counts}}`. `counts` holds a number per table, the free-text matches replaced, and `uploads_waiting`. 10 erases an hour per client (`slow_down`) | 17 |
| `GET /api/erasure-receipts` | A | Receipts | 17 |
| `GET /api/home` | U | The five numbers and their chart series | 18 |
| `GET /api/ops` | U | Runs waiting, work waiting, last run's time, AI calls, cost, errors, memory per part. Counters are read for the caller's client code only. No counter exists for `access.blocked` | P2 |
| `GET /api/numbers` | U | Per pick and client: today, target, measured in this run, each labelled | P3 |
| `POST /api/applications/{id}/status` | R | Moves one CV to the next stage by hand, with a reason (`DONE@d995f05` line 49) | 16 |
| `GET /api/recent`, `POST /api/recent` | U | The user's recently viewed CVs and jobs (`DONE@d995f05` line 50) | none |
| `POST /api/jobs/{id}/apply-held` | R | 202, `Run` of kind `reapply`: a job scored against CVs already held, from stored facts. Shows the price of any open criteria first (`DONE@d995f05` lines 42, 52) | none |
| `GET /api/cvs/{id}/fits` | U | The band for every open job of the same unit, from stored facts, no AI call (`DONE@d995f05` line 42) | none |
| (no route) | | The reset is a command: [system-map.md](system-map.md), section 8 | P5 |

## 3. Shapes for slice A

`?` after a name means it may be null.

### Session

```
POST /api/session            {"user_code": "si-recruiter-us"}
Session = {
  user:   {code, name, role},                    // role: recruiter | manager | admin
  client: {code, name, next_stage_label, link_levels: [..], upload_limits: {file_mb, request_mb, zip_mb}},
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
  unit_id, title? (80 characters at most), level?, place?, pay_band?, external_ref?
}
Job = {
  id, title, unit: {id, name}, external_ref?, description, level, place, pay_band?,   // description: one job only, not on list rows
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
  id, kind,                                      // upload | rescreen | reapply | golden | eval
  job?: {id, title}, source?: {id, name},
  by: {role, name}, started_at, ended_at?,
  stage,                                         // receiving | received | read | identity_hidden | screened | done
  status,                                        // running | done | failed | stopped
  total,
  stages: {received: n, read: n, identity_hidden: n, screened: n, done: n},   // items that passed each stage
  skipped, failed, ai_calls, cost_usd,
  ai: {mode, model}                              // mock | real, and the model that answered this run's calls (before any call: what the AI answers with now; `mock` model in mock mode)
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
| Pages | `pages` is the pages in the file. On every CV: pages read + pages that are an image + pages with an unreadable font = pages in the file. Step 2's "pages flagged" means the last two together |
| Stop | `POST /api/runs/{id}/stop` ends a run early. Its unfinished items show `failed` with `run_stopped` |
| Turns | The queue takes turns between runs, so a small run is not held up by a large one |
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
  tags: [{id, name}], instruction_flag,
  employer?, place?, arrived_at                  // last employer and town, from the CV's own text; null when it does not say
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
| Order | `sort=missing_first` is the default (criteria, step 5). `sort=best_first` uses the band, then `order_key`. These are the only two values |
| `short_line` | Null on the card of a CV with a flagged instruction line (`instruction_flag` true) |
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
GET /api/cvs/{id}/text?view=masked -> {view: "masked", pages: [{page, status, lines: [{id, text, held_back?}]}],
                                       masked: {version, scan_ok, counts} | null}   // null: not masked yet
GET /api/cvs/{id}/file -> the bytes, Content-Disposition: attachment; filename="cv-<first 8 of the id>.<pdf|docx|txt>"
                          X-Content-Type-Options: nosniff
```

The download name is made by the server from the id and the stored kind. The uploaded file name is shown on screen as text and never put in a header.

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
  limit_usd,                                     // this client's own limit (never above hard_cap_usd)
  hard_cap_usd,                                  // the site's stop: the lower of AI_BUDGET_USD and the site's row; no route raises it
  warn_usd, spent_usd, held_usd,                 // the site's: every client's calls together
  outside_product_usd,                           // the evaluation ledger
  per_cv_usd,
  runs: [{run_id, job_title, cvs, ai_calls, cost_usd, per_cv_usd}],   // only runs the caller can see
  other_runs: {ai_calls, cost_usd},              // everything else, as one line with no title
  quoted_old_system: {usd_per_run: 4.12, label: "quoted"}
}
PUT /api/budget   {"limit_usd": 3.21}

AiCheck = {
  pass_line_pct: 60,
  golden?: {pairs, model, cost_usd, stored_at},
  rounds: [{round, at, what_changed, pairs, same_band_pct, within_one_pct,
            per_criterion_pct, hidden_kept, hidden_total, cost_usd,
            mode, model, prompt_version}]                // mode: mock | real
}
```

### AI calls (round 003, group D)

```
GET /api/ai/calls?run_id=&job_id=&limit=100&offset=0        limit 1 to 500, newest first
AiCalls = {
  items: [{
    id, at (ISO), run_id?, job_id?,
    cv?: {id, subject_key},          // the CV the call was about (reads, judges); null for a criteria draft. Null when the caller may not see that person
    subject_key?,                    // same key as cv.subject_key: the key that the events `subject_key` carry
    kind,                            // read | judge | draft
    model,                           // "mock" in mock mode, else the model that answered
    mode,                            // mock | real
    input_tokens, output_tokens, cache_read_tokens, cache_write_tokens,
    cost_usd, ms,                    // ms: how long the call took
    outcome,                         // ok | reused (a stored reply, 0 calls, $0) | refused (budget) | retried (this try failed, a later try of the same call is ok) | failed
    fail_code?                       // set when outcome is failed or retried: timeout | down | malformed | refused | ... (a code, never a text)
  }],
  total,                             // every call that matches, not only this page
  limit, offset,
  runs: [{run_id, mode, model, calls, reused, failed, input_tokens, output_tokens, cache_read_tokens, cache_write_tokens, cost_usd, ms}],   // totals per run that matches
  totals: {calls, reused, failed, input_tokens, output_tokens, cache_read_tokens, cache_write_tokens, cost_usd, ms},                          // totals of everything that matches
  ai: {mode, model}                  // what the AI part answers with now
}
```

Never the prompt, the reply or any CV text. `calls` counts the calls made (ok, failed and refused: on `GET /api/ops` `ai`, `calls` + `failed` + `refused` is the same number); `reused` counts stored replies. The list shows what the user may see (jobs and units the user has); the operations counts are the whole client's. A bad `run_id` or `job_id`: 404. Another client's run: an empty list. `GET /api/ops` `ai`: `{calls, reused, refused, failed, cost_usd, outside_product_usd, mode, model}`; `cost_usd` is this client's own spend; `outside_product_usd` is the site's spend outside any client (the evaluation ledger), the same for every client; `mode` and `model` as on a run. A real round for the AI check page is a row of `keep.eval_runs` with `mode = 'real'`, written by the AI role (`evals/`), not by a route.

### Events

```
Event = {id, at, name, stage?, actor_kind, actor_role,
         actor_user_id?, actor_name?,            // the user who acted, when actor_kind is "user"
         actor_role_label?,                      // the client's word for that user's role: their title, else the word of setting reviewer_roles
         run_id?, job_id?, link_id?, item_no?, subject?: {cv_id, name}, details: {..}}
```

`subject` is filled when the read happens, from the event key, only if the CV still exists and the caller may see it. It is not stored. `actor_name` is read the same way, from the users of the caller's client: the event stores the user's id only.

### Added by backend, round 002

Each line below is added by backend, round 002. Where `api.md` and `web/src/api/types.ts` differ, these are the shapes the server sends now.

- `GET /api/session/users` -> `{items: [{code, name, role, title, client: {code, name, accent, logo}, units: [{kind, kind_label, kind_label_plural, count}], unit_count, primary, can}], total}`. Exactly one user per client: the one the client's setting `sign_in_user` names (`DONE@d995f05` default 60); each is `primary: true`. A client with no such setting is not listed. `can`: one plain line of what the person sees, built from the unit counts and the client's own unit words.
- `Session.user.title`; `Session.client.accent`, `Session.client.logo` from the client's `brand` settings row; `Session.units[].kind` (branch, head_office, pod). Added by backend, round 002.
- `GET /api/job-refs` -> `{items: [{id, title, unit_id, ...}], total}`: the list the client's module serves, kept to the caller's units. The bank's module adds `grade` and `open`. `GET /api/hr-positions` answers the same until the screens switch.
- `GET /api/units/{id}/review-route` -> `{items: [{step, level, reviewer: {id, label, role, role_label, unit: {id, name}}}], total}`, in step order. A unit that is not the caller's: 404.
- Session: `client.job_ref` is `{label, required, lookup}` or null (`lookup`: `GET /api/job-refs` has a list to pick from); `client.unit_kinds` is the client's `[{kind, word, plural}]`; each of `units` carries `kind`, `kind_label`, `kind_label_plural` and `parent_id`. `GET /api/units` sends the same four.
- Errors: `{"error": {"code", "message", "field"?}}`. `field` names the one request field a refusal is about (`external_ref`, `title`, `unit_id`, `text`, `template_id`, `pay_band`, `reason`, `file`, `limit_usd`, ...), so a form puts the text beside it. A job title over 80 characters is refused with `field: "title"`.
- `GET /api/job-templates` -> `{items: [{id, title, name, level, pay_band, unit: {id, name} | null, text, criteria: [{must, kind, tag, level, text}], criteria_count}]}`. Added by backend, round 002.
- `GET /api/tags`, `POST /api/tags {name}` -> `{id, name}`; `PUT /api/{cvs|jobs|applications}/{id}/tags {tag_ids, unit_id?}` -> `{items: [{id, name}]}`. Added by backend, round 002.
- `GET /api/notes?target_kind=&target_id=` -> `{items: [{id, body, by_role, by_name, at}]}`; `POST /api/notes {target_kind, target_id, body, unit_id?}` -> `{id}`. Added by backend, round 002.
- `GET /api/home` -> `{cvs_held, jobs_open, runs_running, links_waiting: null, answers_waiting: null, cvs_by_day: [{day, count}], bands}`. Added by backend, round 002.
- `Job.created_at`. A bank job's `pay_band` is set by the client module from the HR position's grade; the request's `pay_band` is used only when no module sets it. Added by backend, round 002.
- `Run.consent_at`; `Run.ai_calls` and `Run.cost_usd` are summed from `keep.ai_usage` (a reused stored reply is not a call). `GET /api/runs?kind=&status=`. `POST /api/runs/{id}/stop` -> Run. Added by backend, round 002.
- `RunItem.cv.person_id` (to type a name on `no_name_found`); `RunItem.message` is the plain line for `fail_code`. `GET /api/runs/{id}/items?outcome=problem`: failed, refused or skipped. Added by backend, round 002.
- `PUT /api/persons/{id}/name {name}` -> `{requeued}`: the mask runs again for that person's CVs stopped with `no_name_found`. `POST /api/persons/{id}/split {cv_id?}` -> `{person_ids: [old, new]}`. `GET /api/persons/{id}` -> `{id, name, sources, cvs: [Card]}`. Added by backend, round 002.
- The screened list: `sort=best_first` (default; band, then fewer missing must-haves, then `order_key`, then name) or `sort=missing_first` (`problems` is the same); `order` echoes it (orchestrator decision 3). `band=` takes a comma list or `none`. Added by backend, round 002.
- `ApplicationRow.actions`: `move_up, move_down, pass, hold, reject, note, tag, open_original` for every signed-in user (DONE default 68). `GET /api/applications/{id}` adds `results[].quotes` (every quoted line). Added by backend, round 002.
- `POST /api/applications/{id}/decisions` also takes `{action: move_up | move_down | pass | hold | reject, reason}`: move up or down changes the person's band by one; the others set the decision. Added by backend, round 002.
- `QuickLook.facts[].tag_name`; `QuickLook.state` and `QuickLook.fail_code` of the CV. Added by backend, round 002.
- `Event.job_title`. Added by backend, round 002.
- Server fix pass, 4 Dec, after gate 3:
  - `Job.description`: the full text the job was made from, as stored (pay and contact lines dropped, the client's names replaced). `PATCH /api/jobs/{id} {description}` changes it while the job is a draft, cleaned the same way; the criteria are not drafted again. Over 20,000 characters: 422 `text_too_long`, `field: "description"`. On a confirmed job: 409 `job_locked`, `field: "description"`. `DONE@d995f05` default 79.
  - `Card.employer`, `Card.place`, `Card.arrived_at` on every list that sends a `Card` (screened list, CV library, person). `employer`: the name on the first line of the newest role, where the mask step marked an employer. `place`: the town of the address line, never the street. Both null when the CV does not say. `arrived_at`: when the CV was stored. `DONE@d995f05` default 74.
  - `Event.actor_role_label`: for a user's event, the user's title, else the word the setting `reviewer_roles` gives the role; null for system events. Read when the list is read.
  - `GET /api/job-refs` items: `detail`, one plain line built by the client's module (the bank: "Grade G5, 2 open"). `grade` and `open` are still sent.
  - Removed: `GET /api/hr-positions` (404) and `hr_position_id` on `Job` and on `POST /api/jobs` (no longer read).
  - `GET /api/cvs/{id}/file`: `Content-Disposition: inline`, `Cache-Control: no-store`, `nosniff`, `Referrer-Policy: no-referrer`.
  - `GET /api/cvs/{id}/text?view=masked` and `PUT /api/persons/{id}/units`: see the tables above.
  - `GET /api/job-refs`, `POST /api/jobs` and `POST /api/jobs/{id}/confirm` call the client's outside system between transactions, never inside one (`app/api/common.py` `outside_tx`). Nothing changes for the caller.
- `Event.actor_user_id` and `Event.actor_name`: the user who acted, on every event a user caused; null for system, guest and module events. The event stores the id; the name is read from the caller's client's users. Added by the server fix pass, 4 Dec (gate 3 fix now 3).
- `PUT /api/runs/{id}/files` answers 413 with `field: "file"` for a ZIP that may not be opened: `zip_too_large_unpacked` (over 200 MB once opened: "This ZIP is too large once opened. Split it and upload the parts.") or `zip_too_many_files` (over 1,500 files). Nothing is kept; one `upload.refused` event on the run. Added by the server fix pass, 4 Dec (fix now 2).
- `RunItem.fail_code` may be `worker_died`: the work for this file was started 3 times and never finished. `RunItem.message` has its plain line. Added by the server fix pass, 4 Dec (fix now 2).
- `Cost.limit_usd` is the caller's client's own limit; `Cost.hard_cap_usd` is the site's stop. `PUT /api/budget` changes the first only. Added by the server fix pass, 4 Dec (fix now 4).
- `GET /api/cvs?q=&tag=&job_id=` -> `{items: [Card], total}`. Added by backend, round 002.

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
| `run_closed` | 409 | A file sent to a closed or stopped run |
| `file_too_large` | 413 | A CV or ZIP upload over 95 MB a request |
| `zip_too_large_unpacked` | 413 | A ZIP over 200 MB once opened, refused at upload. The same code is the refusal on a run item when the ZIP's list of files understated it |
| `zip_too_many_files` | 413 | A ZIP of more than 1,500 files, refused at upload |
| `job_file_too_large` | 413 | A job file over 10 MB |
| `text_too_long` | 422 | A job text over 20,000 characters |
| `too_many_runs` | 429 | 2 open runs for this client already. The message says a run can be stopped on the runs page |
| `busy` | 503 | An upload or a close met a database deadlock twice (one retry is made first). Nothing was changed; try again |
| `slow_down` | 429 | Too many of one action in a short time: 30 drafts an hour, one budget change a minute, 10 erases an hour, per client |
| `storage_full` | 503 | The spool is full. The same code is the refusal on a run item when the client's stored CV files would pass 1.5 GB |
| `outside_system_down` | 503 | Sign-in or the HR system is not answering. `message` says which |
| `link_refused` | 403 | Guest: a wrong link or a wrong password (one message for both), locked, ended, or taken back (a message each) |
| `already_answered` | 409 | Guest: a second answer on the same person. The first answer stands |
| `level_not_offered` | 403 | A link or a preview at a level the client does not offer, or a request for an original CV through a link |
| `budget_capped` | 422 | A limit above the site's stop (`hard_cap_usd`) |

A file that is the wrong type, too long or unsafe is not an error of the upload route: the route answers 202, and the file shows on the run as `refused` or `failed` with a plain message. Three codes on a run item were added in round 002: `storage_full` (refused), `run_stopped` (failed) and `no_name_found` (failed until the recruiter types the name).

## 5. Added in round 003 (server-c)

Written before the code, 4 Dec, by `server-c`. `ui-c` codes against these shapes in fake mode. Same rules as section 1. Every user of a client may call every route here (`DONE@d995f05` default 68); each change stores one event with the user. A refusal is `{"error": {"code", "message", "field"?}}`.

### Library, old CVs, tags (steps 10, defaults 75 and 76)

- `GET /api/cvs?q=&tag=&role=&job_id=&older=&max_age_months=&limit=&offset=` -> `{items: [Card], total, hidden_old, max_age_months}`. `Card` gains `age_days` (days since the CV arrived) and `note_count`. `tag` is one tag id or a comma list (a CV must carry all of them). `older=hide` (the default) hides CVs older than the client's setting `cv_max_age_months` (24 when the client has no such row; 0 or null: nothing is hidden); `older=show` lists them all; `max_age_months` overrides the setting for one request. `hidden_old` counts the matches the age filter hid, so the screen can say "12 older CVs hidden. Show them." Nothing is deleted by age. `GET /api/jobs/{id}/applications?older=hide` does the same for one job's list (default `show`: a job keeps every CV that applied).
- `GET /api/tags?q=&limit=` -> `{items: [{id, name, uses}], total}`. `q` matches the name (accents and case ignored), prefix first; `limit` 50 by default. `uses` counts the things carrying the tag that the caller may see. Without `q` the whole list comes back (up to `limit`, 200 at most).
- `GET /api/jobs?tag=`, `GET /api/cvs?tag=`, `GET /api/jobs/{id}/applications?tag=` filter by tag (step 10). A note or a tag is the caller's own unit's, as in section 2.
- `GET /api/cvs/{id}/fits` -> `{items: [{job: {id, title, unit: {id, name}}, band?, missing_musts, not_checked, on_job, application_id?}], total}`. The band of this CV for every confirmed job of the caller's units, worked out from stored facts: no AI call. A criterion no stored fact answers counts as `not_checked` (never `not_found`). `band` null when a must-have is not checked.
- `GET /api/jobs/{id}/apply-held` -> the price, before anything runs: `{cvs, hidden_old, open_criteria, ai_calls_estimated, cost_estimated_usd, max_age_months}`. `cvs` is the held CVs the caller may see that are not on this job and are not older than the age setting; `open_criteria` is how many (CV, criterion) pairs no stored fact answers.
- `POST /api/jobs/{id}/apply-held` `{accept_price?: bool, limit?: n, older?: "hide"|"show"}` -> 202, `Run` of kind `reapply` (section 3, "Runs"). Scores the job against every held CV above, with stored facts first; the AI is asked only about open criteria and only if `accept_price` is true when `ai_calls_estimated` is above 0 (else 409 `price_not_accepted`, with the price in `message`). The job must be confirmed (`criteria_not_confirmed`). One `held.applied` event.

### Erase one person (step 17)

- `POST /api/persons/{id}/erase` -> 200 `{receipt: {id, at, counts}}`. `counts = {tables: {table: n}, rows, erased_in_other_rows: {table: n}, run_items_unlinked, work_removed, uploads_waiting}`: numbers only, no name. The person must be one the caller may see (else 404). 10 erases an hour per client (429 `slow_down`). One `person.erased` event.
- `GET /api/erasure-receipts` -> `{items: [{id, at, by: {name, role}, counts}], total}`, newest first.

### Home, activity, operations, numbers (steps 18, P1, P2, P3)

- `GET /api/home` -> `{cvs_held, cvs_old, jobs_open, runs_running, links_waiting, answers_waiting, shortlisted, cvs_by_day: [{day, count}], cvs_by_source: [{name, count}], jobs_by_status: {draft, confirmed, closed}, bands}`. `links_waiting` is the links sent, still live and not yet answered by every person; `answers_waiting` is the answers that wait for the recruiter's confirm. Each equals a count in the database for what the caller may see.
- `GET /api/activity?by=run|stage&job_id=&limit=&offset=` -> by `run`: `{items: [{run: {id, kind, status, stage, job?: {id, title}, source?: {id, name}, started_at}, events, stages: {received, read, identity_hidden, screened, done}, last_at}], total}` (newest run first; `stages` count the run's events at each stage). By `stage`: `{items: [{stage, events, runs, last_at}], no_stage: n, total}`. Events with no run are counted in `no_run` (a number beside `items`).
- `GET /api/events/{id}` -> the whole event: `Event` plus `text` (the one-line sentence the log shows) and `raw` (the stored row as it is: `{id, at, name, stage, actor_kind, actor_role, actor_user_id, run_id, job_id, link_id, item_no, subject_key, details}`). `GET /api/events` also takes `after` (an event id, newer ones only) and `since` (ISO time).
- `GET /api/ops` -> `{at (ISO 8601 UTC), runs: {running, waiting_files}, work: [{kind, ready, running, failed}], last_run?: {id, kind, status, total, ok, skipped, failed, seconds, ai_calls, cost_usd}, ai: {calls, reused, refused, failed, cost_usd (this client's own), outside_product_usd (the site's, apart), mode, model}, errors: {failed_items, failed_work, outbox_set_aside, http_5xx}, outbox: {set_aside: [{listener, event, code, tries, at}], total}, services: [{part, up, memory_used_bytes, memory_limit_bytes, requests?, errors?}], scope}`. Run, work, AI and error counts are the caller's client's, read from stored rows. `services` are read live from each part's own metrics: the numbers there are the whole site's (`scope` says so); a part that does not answer shows `up: false`. `outbox.set_aside` lists the events a listener failed on five times and that were set aside, with the error's code (the client's own events only). No counter of `access.blocked`.
- `GET /api/numbers` -> `{items: [{id, pick, flow, label, unit, today: {value, label: "quoted", source}, target: {value, label: "target"}, measured: {value?, label: "measured", basis}, projection?: {value, label: "projection", how}}]}`. `today` and `target` come from the client's own lines (its module); `measured` is recomputed from stored events and rows on every call and is null with a `basis` that says why when nothing was measured yet; `projection` is never called measured.
- `GET /api/recent` -> `{items: [{kind: "cv"|"job", id, title, subtitle?, at}], total}`, the caller's last 20, newest first. `POST /api/recent` `{kind, id}` -> 204. Opening a CV or a job is what the screen posts.
- The reset is not a route. It is a command on the node (`docker compose run --rm init reset`, `.agents/docs/architecture/system-map.md` section 8). `GET`, `POST` and `DELETE /api/reset` answer 404.

### Settings that edit (default 63)

One page, changes live, each stored as `settings.changed` (`area`, `change`, `count`) with the user. Words and numbers a client's screens use are rows, never code.

- `GET /api/settings` -> `{client: {code, name}, values: {key: value}, units: [{id, name, code, kind, kind_label, parent_id, job_count, manager?: {reviewer_id, label, role, mock_address}}], reviewers: [{id, label, role, role_label, mock_address, unit_id?}], review_routes: [{unit_id, items: [{step, level, reviewer_id, label}]}], sources: [{id, name, kind, uses}], tags: [{id, name, uses}], templates: [{id, title, level, pay_band, unit: {id, name}, criteria_count}]}`. `values` holds: `brand` ({accent, logo}), `unit_kinds` ([{kind, word, plural}]), `reviewer_roles` ([{role, word}]), `link_levels_offered`, `link_default_level`, `link_hours`, `link_max_wrong`, `level_hides`, `next_stage_label`, `nice_half`, `session_idle_minutes`, `cv_max_age_months`, `cv_download`, `job_ref`.
- `PUT /api/settings/{key}` `{value}` -> `{key, value}`. Only the keys of `values` above. A wrong shape is refused with `bad_request` and `field: "value"`; `unit_kinds` and `reviewer_roles` cannot drop a word a row still uses (`word_in_use`). `link_levels_offered` must be levels of `level_hides`; `link_default_level` must be among them; `link_hours` 1 to 720; `link_max_wrong` 1 to 20; `nice_half` 0 to 1; `session_idle_minutes` 1 to 480; `cv_max_age_months` 0 to 600; `brand.accent` a `#rrggbb` colour.
- Units. `POST /api/units` `{name, kind, parent_id?}` -> 201 unit (the creator sees it from then on). `PATCH /api/units/{id}` `{name?, kind?, parent_id?}` -> unit (a unit never goes under itself or under its own child: `unit_tree_loop`). `DELETE /api/units/{id}` -> 204; refused while it holds jobs or units (409 `unit_in_use`). `PUT /api/units/{id}/manager` `{label, mock_address, role?}` -> the manager (a reviewer row tied to the unit; made when the unit has none) and puts that person at step 1 of the unit's review route when the route is empty.
- Reviewers. `GET /api/settings/reviewers`, `POST /api/settings/reviewers` `{label, role, mock_address, unit_id?}` -> 201, `PATCH /api/settings/reviewers/{id}`, `DELETE /api/settings/reviewers/{id}` -> 204. (`GET /api/reviewers` is the share step's: who a link can go to.)
- Review routes. `PUT /api/units/{id}/review-route` `{items: [{step, reviewer_id, level}]}` -> the same shape as `GET /api/units/{id}/review-route`. Replaces the unit's route. `level` must be one the client offers (`level_not_offered`).
- Sources. `POST /api/sources` `{name, kind}` -> 201 `{id, name, kind}`; `PATCH /api/sources/{id}` `{name?, kind?}`; `DELETE /api/sources/{id}` -> 204, refused while a CV or a run uses it (409 `source_in_use`). `kind`: `job_board`, `referral` or `other`. `GET /api/sources` items gain `uses`.
- Tags. `PATCH /api/tags/{id}` `{name}`; `DELETE /api/tags/{id}` -> 204 (the tag leaves everything it was on; its `uses` is in the event).
- Job templates. `POST /api/job-templates` `{title, level?, pay_band?, unit_id, text?, criteria: [{must, kind, tag, any_of?, level?, text}]}` -> 201 template (`GET /api/job-templates` shape); `{from_job_id}` instead copies a saved job's text and criteria. `PUT /api/job-templates/{id}` replaces the same fields; `DELETE /api/job-templates/{id}` -> 204 (jobs made from it stay). At most 8 must-have criteria (`too_many_musts`).

### Import modules, upload by hand, whole entries, CV download (defaults 82, 83, 87, 88, 90)

Two modules of both clients (`app/modules/linkedin/`, `app/modules/mock_import/`; they show on `GET /api/modules`). Each pulls CVs from a mock outside source into one run on a job, through the same intake as an upload (duplicates skipped, identity hidden, screened), with the source recorded on the run. A recruiter triggers each by hand.

- `GET /api/sources/waiting` -> `{items: [{module, title, source: {id|null, name, kind}, waiting, max_per_pull, pick: "all"|"count", last: {at, count, run_id}|null, up}], total}`. One item per import module the client has, in module order. `waiting`: how many new CVs wait there now (a number that falls to 0 once they are pulled); `pick`: `all` (one click takes everything that waits; show no count chooser) or `count` (the click takes `count` files; show the chooser); `max_per_pull`: the most one click takes; `source.id` is null until the first pull (the source row is made then); `up` false when the mock does not answer (`waiting` is then null); `installed` false when the server holds no sample files (`waiting` null; show "Sample CVs are not installed on this server." and no Import button). The folder is `POOL_DIR` (default `/srv/fixtures/pool`).
- `POST /api/sources/{module}/import` `{job_id, count?}` -> 202 `{run, files, repeats, waiting_left}`. `run` is the Run (kind `upload`, with `source`). `linkedin`: takes every CV waiting, with no cap (`max_per_pull` equals `waiting`, 150 for each pilot in the mock pool, 5,000 at most in one pull); `count` is ignored. `mock_import` ("Import sample CVs"): takes `count` prepared files (1 to 50, default 10) the client does not hold yet, and about 1 in 10 of them is a file the client already holds (the run reports it `skipped_duplicate`); safe to click many times; the pool is finite: when it is used up `files` is 0 and `waiting_left` is 0 (no run is made). The job must be confirmed (409 `criteria_not_confirmed`); two runs already open: 429 `too_many_runs`; the mock not answering: 503 `outside_system_down`, nothing is made; no sample files on the server: 409 `source_not_installed` ("Sample CVs are not installed on this server."). One `import.started` event `{module, source_id, files, repeats}` and the run's own events. `GET /api/modules` shows the last one as the module's "last did".
- Upload with no source: `POST /api/runs` `{job_id, source_id?, consent_at?}` (typed: a field of the wrong type is 422 `bad_request` naming it). With no `source_id` the source is "Uploaded by hand" (kind `other`, made on first use). With no `consent_at` the time is the source's own default, `sources.consent_default` (an ISO time a user set in Settings), when there is one; else it is null. The time of the upload is never used: nobody gave that consent. `Run.consent_basis` and each `person.sources[].consent_basis` (on `GET /api/cvs/{id}` and `GET /api/persons/{id}`) say where the time came from: `stated` (a person or the caller named it), `source_default` (the source's default) or `not_stated` (`consent_at` is null; the screens say "consent not stated"). Stored as `consent_basis` on `runs`, `cvs` and `person_sources`, null when there is no time. `GET /api/sources` items gain `consent_default` (ISO or null) and `uses`; `POST` and `PATCH /api/sources` take `consent_default` (ISO or null). `GET /api/settings` `sources[]` carries it too. The upload page needs no source picker and no consent field.
- `GET /api/events` items carry every stored field of the entry: `{id, at, name, stage, actor_kind, actor_role, actor_user_id, actor_name, run_id, job_id, link_id, item_no, subject_key, unit_id, details}`; `GET /api/events/{id}` adds `text` and `raw` (the stored row as it is). `GET /api/runs/{id}` and `GET /api/jobs/{id}` carry `stored`: every column of the stored row as one object (nothing personal is in either row). A click on a log line, a run or a job shows these.
- `GET /api/cvs/{id}/file` answers only when the client setting `cv_download` is `true` (default `false`, in `GET /api/settings` `values`, set with `PUT /api/settings/cv_download`); else 403 `download_off` ("Downloading CVs is turned off."). Each use writes one `cv.original_opened` event naming the user. Everything else about the CV (text, quotes, preview) is `GET /api/cvs/{id}/text`.

Details settled while building (server-c, built and tested as written above):

- Codes of the settings routes: `bad_request` (422, with `field`), `level_not_offered` (422), `unit_tree_loop` (422), `too_many_musts` (422), `word_in_use` (409), `unit_in_use` (409), `source_in_use` (409), `reviewer_in_use` (409: a link was sent to that person), `name_taken` (409), `price_not_accepted` (409), `slow_down` (429), `download_off` (403), `level_below_floor` (422, `field: value`, `level`, `missing: [kinds]`: a level hides less than the platform floor). Floors and ranges in code: `link_hours` 1 to 1,440, `link_max_wrong` 3 to 10, `session_idle_minutes` 5 to 240, `cv_download` on or off, `level_hides` at least the floor (masked: id number, phone, pay; anonymous: name, email, phone, id number, link, address, birth date, pay). A reviewer of another unit, and a route that names one, is not found (404, 422 `items`).
- `PUT /api/units/{id}/review-route` answers the same as `GET /api/units/{id}/review-route` (`{items, total}`). `PUT /api/settings/{key}` for a key that is not editable: 404. `PATCH /api/tags/{id}` -> `{id, name}`.
- `GET /api/sources` and `GET /api/settings` `sources[]` rows: `{id, name, kind, consent_default, uses}`; `uses` counts the CVs and runs of the source that the caller may see. `GET /api/settings/reviewers` rows: `{id, label, role, role_label, mock_address, unit_id}`.
- A job template with no `pay_band` gets the client's lowest pay band when the client has bands; a band that is not the client's: 422 `bad_request` on `pay_band`.
- `linkedin` sends no repeat (a source that sends a file twice says so with `repeat_in`; only `mock_import` does). The mock source is `POST /mock/sources/{pool}/{source}/waiting|pull` and `GET /mock/sources/{pool}/file/{id}` (`app/mocks/sources.py`).
- The CV age filter on `GET /api/cvs` counts `hidden_old` with the same other filters applied, so `total + hidden_old` is what `older=show` returns.
- Reset (P5): `docker compose run --rm init reset` on the node (`system-map.md` section 8). `GET`, `POST` and `DELETE /api/reset` answer 404; `tests/api/step18-ops-numbers.mjs` checks it.

## 6. Added in round 003 (server-b: slice B, steps 12 to 16)

Routes of slice B are live from `app/api/share.py` and `app/api/guest.py`. Shapes below; where this section and the one-line rows of section 2 differ, this section is what the server sends. Times are ISO 8601 UTC. Errors are `{error: {code, message, field?}}`.

**Level.** `level` is `anonymous` or `masked`, from the client's setting `link_levels_offered`. A level the client does not offer, and `original` always: 403 `level_not_offered`. What each level hides is the setting `level_hides`. The default level is the setting `link_default_level`.

**Step 12: shortlist and hide identity**

- `PUT /api/applications/{id}/shortlist {on: bool}` -> `ApplicationRow` (its `shortlisted`). One `shortlist.changed` event with the people on the job's shortlist after it.
- `POST /api/jobs/{id}/shortlist/hide-identity {level?}` -> `{job_id, default_level, levels: [{level, made, held, counts: {kind: n}}], people, made, held, counts, ai_calls: 0}`. Makes the view of each shortlisted person at every level the client offers (or at `level`). `held`: people with no view at that level, because identity was not hidden for their CV yet or something of a hidden kind was still in the text: they are not shown to a reviewer. `counts` are the replacements by kind. `held_people: [{application_id, name_label, level, reason, reason_text, kinds?}]` (also on `GET .../recipients` and on each send): every person who cannot be shown, with `reason` `identity_step_missing` or `identity_left`, listed before anything is sent; one `share.held` event per held person and level (`level`, `reason`, `count`). One `share.view_made` event per CV and level. No AI call.
- `GET /api/jobs/{id}/shortlist?level=` -> `{job: {id, title}, level, items: [{application_id, label, card, results, counts}], total, missing}`. What a reviewer sees at that level, from the views already made. `label` is the person's name where the level shows names, else null (the page numbers the cards). `card`: `{title, years, employer?, place?}`; `employer` and `place` only where the level does not hide them. `results`: `[{position, must, kind, text, result, quote: {line_id, page, text}|null}]`, the quote at that level. `missing`: shortlisted people with no view at this level yet.
- `GET /api/applications/{id}/shared-view?level=` -> `{level, label, card, body, results, counts, masking_version}`: one person at one level. `body` for `masked`: `{kind: "text", pages: [{page, lines: [{id, text}]}]}`. For `anonymous`: `{kind: "short", roles: [{title, employer_kind, start, end, tags}], facts: [{kind, tag, tag_name, level, quotes}]}`. Use it with `GET /api/cvs/{id}/text` for the before and after view.

**Default 67: who checks**

- `GET /api/reviewers?unit_id=` -> `{items: [{id, label, role, role_label, unit: {id, name}|null}], total}`.
- `GET /api/jobs/{id}/recipients` -> `{job: {id, title}, unit: {id, name}, shortlisted, items: [{step, level, reviewer: {id, label, role, role_label, unit}, link: {id, status, state, sent_at, ends_at}|null}], total, levels, default_level}`. The people the job's unit names (`GET /api/units/{id}/review-route`), already filled in, each with the link already sent to them for this job. A unit with nobody named: `items: []`; the screen links to Settings.

**Step 13: links**

- `POST /api/jobs/{id}/links {reviewer_id, level?, expires_in_days?}` -> 201 `{id, url, password, level, ends_at, sent_at, people, reviewer: {id, label}}`. One link for one person. `expires_in_days`: a whole number of days from 1 to 60 (422 `bad_request`, field `expires_in_days`, outside that); left out, the client's `link_hours` applies. One range for both, in `app/core/limits.py`: `link_hours` 1 to 1,440 hours, `expires_in_days` 1 to 60 days (the same span); the session sends it as `client.link_limits {hours_min, hours_max, days_min, days_max}`, so a screen reads it and keeps no number of its own. `url` is `<origin>/r/#<code>`: the code is after the `#`, so it reaches no server log. The password is in this answer only, and in the second mock message. Order: the shortlist must hold someone (`nothing_to_send` 422), the views are made, the two mock messages are posted (link first, then password) with no transaction open, then the link row and its events are written. A message box that does not answer within 8 seconds: 503 `outside_system_down` and no link exists. Two `message.sent` events (`link`, `password`) and one `link.made`.
- `POST /api/jobs/{id}/send {recipients?: [{reviewer_id, level?}]}` -> 201 `{items: [the answer of one link], total, more}`. "Send shortlist" in one click: with no `recipients` the people of the unit's review route get one link each, level from the route. Several steps in a route: the lowest step with nobody sent yet goes out, `more` is true while a later step waits. No route: 422 `no_reviewers`. All sent: 409 `already_sent`. 20 recipients at most.
- `GET /api/links?job_id=` -> `{items: [Link], total}`, newest first. `Link = {id, job: {id, title}, level, state, status, sent_at, opened_at, ends_at, taken_back_at, confirmed_at, wrong_tries, reviewer: {id, label, role, role_label, unit}, people, answered, waiting, answers: {yes, hold, no}}`. `state`: live, locked, ended, taken_back. `status`: sent, opened, answered (every person has an answer), confirmed, ended, locked, taken_back. `waiting`: answers not confirmed yet.
- The message box (`GET /mock/messages`) now also holds a `notice` message: sent by the outbox listener `mail` when a reviewer opens a link for the first time and when every person on a link is answered. It carries no link and no password.

**Step 15: take back**

- `POST /api/links/{id}/take-back` -> `Link` with `state: "taken_back"`. The link's guest sessions end at once.

**Step 14 and 15: the reviewer with no account** (no sign-in, no `X-Requested-With` check beyond the usual header on changes)

- `POST /api/guest/open {code, password}` -> 204 and the cookie `gid` (random, scripts cannot read it, 24 hours at most, idle 60 minutes). Refused: 403 `link_refused` with one message for a wrong code or a wrong password, and a message each for `locked` (5 wrong passwords, the count never resets), `ended` (72 hours, the client's setting `link_hours`) and `taken_back`. At most 60 opens a minute and 20 wrong codes in 10 minutes from one address: 429 `slow_down` with `Retry-After`. At most 2 password hashes run at once in all: when both are busy the answer is 429 `slow_down` with `Retry-After: 5` at once. Each refusal is one `link.refused` event. Every `link_refused` answer also carries `reason`: `wrong` (a wrong password and a code that does not exist are the same, so a guess learns nothing), `locked`, `ended`, `taken_back`, or `session_ended` (the open page has no live session); the message stays the page's own.
- `GET /api/guest/shortlist` -> `{job: {title}, level, ends_at, client: {name, accent, logo}, reviewer: {label}, items: [{token, label, card, counts, answer}], total, answered}`. `answer`: yes, hold, no or null. `token` names the person for this link only.
- `GET /api/guest/people/{token}` -> `{token, label, card, body, results, counts, answer, comment}` at the link's level. A token that matches nobody shortlisted now: 404 `not_found`.
- `POST /api/guest/people/{token}/answer {value: yes|hold|no, comment?}` -> 201 `{token, answer}`. The comment is 2,000 characters at most and is stored on a row tied to the person; the event holds its length only. A second answer on the same person: 409 `already_answered`, the first stands.
- `GET /api/guest/people/{token}/original` -> 403 `level_not_offered`, always in the must steps.
- A guest session whose link ended, was locked or taken back: 403 `link_refused` with that message. A guest cookie missing or past its idle time: 403 `link_refused`, "This page has ended. Open the link again with its password."

**Step 16: Needs you and confirm**

- `GET /api/needs-you?job_id=&kind=` -> `{items, total}`. Item `{kind: "answer", at, link_id, job: {id, title}, reviewer: {label}, level, state, people, answered, waiting, answers: {yes, hold, no}}`: answers that wait for the recruiter's click. Item `{kind: "criteria", at, job: {id, title}}`: a job whose drafted criteria wait to be confirmed. `kind` filters (`answer`, `criteria`).
- `POST /api/links/{id}/confirm` -> `{accepted, held, declined, link: Link, next_stage_label}`. Each "yes" moves that person's application to `moved_on` (one `decisions` row and one `application.status_changed` event each); held and declined stay as they are. One `review.confirmed` event; the client's module hears it in the same transaction (Silico: each accepted person is kept to the job's pod). Nothing new to confirm: 409 `nothing_to_confirm`. `next_stage_label` is the client's own setting.

- `GET /api/links/{id}` -> `Link` plus `answers: [{application_id, name, title, years, value, comment, at, confirmed}]`, oldest first. The recruiter's check before Confirm: the reviewer's comments, read from the row tied to the person (never in an event). A link that is not the caller's: 404.
- `POST /api/applications/{id}/status {status?, reason}` -> `ApplicationRow`. Moves one CV to a stage by hand (`DONE@d995f05` default 49). `status`: `moved_on` (the default: the client's next stage), `in_review`, `screened`, `rejected` or `withdrawn`. `reason` 20 characters or more (`reason_too_short`), stored on a row tied to the person. The same stage again: 409 `bad_request`. One `application.status_changed` event, `via: by_hand`, naming the user. The CV is unchanged and no duplicate check runs.
- `GET /api/shortlists?job_id=&state=` (default 91) -> `{items: [{job: {id, title, unit}, state, count, people: [{application_id, name, band, status, title, years, answers: [{link_id, reviewer, value, confirmed}]}], links: [Link], waiting, to_confirm, at}], total}`. Every shortlist across jobs, newest first. `state`: `not_sent`, `waiting`, `answered`, `ended`, `confirmed`; with no `state` a confirmed shortlist is left out.

**Default 73: the bell and Recent**

- `GET /api/notifications?limit=&offset=` -> `{items: [{id, kind, at, unread, job: {id, title}|null, link_id, run_id, details}], total, unread}`, newest first. `kind`: `job_made`, `criteria_ready`, `run_done`, `link_sent`, `link_opened`, `answer`, `confirmed`, `link_refused`, `link_taken_back`. Made from stored events by the outbox listener `feed`, about 3 to 5 seconds after the event. `details` are the event's own details (no personal data). Each item belongs to a place: `job` (the job page), `link_id` (the Links page), `run_id` (the run page).
- `POST /api/notifications/seen` -> `{unread: 0}`. Marks everything now in the feed as seen by this user.

New error codes: `nothing_to_send` (422), `no_reviewers` (422), `already_sent` (409), `nothing_to_confirm` (409).

## 7. Added in round 003 (server-m: modules, defaults 83 to 86)

The shapes below are the contract for `ui-m`; the server builds them as written.

**Several modules per client.** A client has any number of modules (table `client_modules`: client, module name, position, settings, enabled). The loader runs every enabled module of the client in position order. The core holds no list of modules: each package under `app/modules/` declares its own `NAME` and `DESCRIPTION`.

- `GET /api/modules` -> `{items: [{name, title, description, translations, on, position, last: {at, text, event, code, values} | null}], total}`, in position order, for the signed-in client only. `name`: the module's code (snake case). `title`: its short name for a page (for example "HCM"). `description`: one plain line of what it does. `on`: boolean. `last`: the newest event this module is known for (null: nothing yet), `text` is a plain line the module wrote for that event, `at` the event's time, `event` its name. `last.code` is that event's name (stable, snake case with a dot) and `last.values` the event's plain numbers and codes (never an id, a name or a time), so a screen words the line in either language from the code and the values; `text` stays the English line for a reader with no word for the code. `translations`: `{vi: {title, description}}` when the module has a Vietnamese form of those two lines, else `{}`; a screen shows `title` and `description` in English and the `translations` form in Vietnamese, and words nothing by module name. A client with no module: `{items: [], total: 0}`.

**HCM asks, it does not block (default 86): `confirm_needed`.** `POST /api/jobs` and `POST /api/jobs/{id}/confirm` take an optional `confirmed: true` in the body. When a module's check has a question and the request does not carry `confirmed: true`, nothing is written and the answer is:

```
409 {"error": {"code": "confirm_needed", "message": "This position is not in HCM. Continue anyway?",
               "field": "external_ref", "module": "hcm", "reason": "position_missing"}}
```

- `message` is the question in plain words, ready to show. `field` is the request field it is about. `module` and `reason` are codes (`reason`: `position_none` (a required reference was left out: the module asks for it, `confirmed: true` goes on and is logged with the user), `position_missing` or `position_no_budget` for HCM; `position_none` when the job names no position at all).
- The two HCM questions: "This position is not in HCM. Continue anyway?" and "This position has no budget in HCM. Continue anyway?". When the job names no position: "This job has no position in HCM. Continue anyway?".
- The popup offers "Continue anyway" (send the same request again with `confirmed: true` added) and "Pick another" (close it; nothing was stored).
- The same request with `confirmed: true` goes through (`POST /api/jobs` 201 with the job; confirm 200 with the job) and writes one event `module.confirmed` with `{module, reason, action}` (`action`: `job.make` or `job.confirm`) on the job, naming the user who clicked. A request with `confirmed: true` where nothing is asked is a normal request.
- A job made with "Continue anyway" for a position HCM does not know has no pay band from HCM: the request carries `pay_band` itself (422 `bad_request` on `pay_band` when it does not). Both questions come again at confirm if the position is still missing or unbudgeted (the confirm step asks too).
- Any module may ask: its `check` returns `{"ask": [{"code", "question", "field"}]}`. The core carries the words; it knows none.

**Light screens (default 85): `Session.client.ui`.** `GET /api/session` and `POST /api/session` carry `client.ui = {motion, density}`: `motion` is `"full"` or `"off"`, `density` is `"normal"` or `"compact"`. A client with no module that sets it gets `{"motion": "full", "density": "normal"}`. A client whose module sets it (Carbon Bank: `{"motion": "off", "density": "compact"}`) gets those values. Screens read `client.ui` only; nothing names a client.

## 8. Added in round 004 (pages-server: the CV shown as pages)

The CV itself on the screen, page by page, as PNG images. Plan: `d995f05:.agents/runs/004-cv-pages/plan.md`. The PDF is never opened in the api or worker process: one child process per page, with an empty environment, a memory cap and a time cap, at most 2 at once per process.

```
GET /api/cvs/{id}                       existing; adds  "page_view": true|false   (true: the file is a PDF and its bytes are stored)
GET /api/cvs/{id}/pages/{n}?view=original|masked      n from 1
    200 image/png   Cache-Control: no-store (the server sets it on every answer; "private" is dropped by it); Content-Disposition: inline; X-Content-Type-Options: nosniff
    view=original (default): the page as uploaded. One `cv.original_opened` event when n = 1.
    view=masked: identity hidden as the AI is sent it (mask.AI_KINDS and referees), the mark in place of the text.
    404 not_found (CV or page), 409 no_page_view (not a PDF, or its bytes are gone), 422 bad_request (view), 422 page_unreadable (the file would not render)
    Not tied to the `cv_download` setting: this is reading in the page, not a download. `GET /api/cvs/{id}/file` stays as it is.

GET /api/guest/people/{token}           existing; adds  "pages": [{"page": 1, "state": "ready"|"pending"|"withheld"}]   ([] when the CV is not a PDF)
GET /api/guest/people/{token}/pages/{n}
    200 image/png, same headers.  The page at the link's level, identity hidden.
    404 not_found, 409 page_pending ("This page is being prepared. Try again in a moment."), 403 page_withheld ("This page cannot be shown with identity hidden. Read the text below.")
```

Additions by the server builder (the web builder reads these):

- `n` is a page the CV was read on (`pages` of `GET /api/cvs/{id}`, at most 30). A higher `n`, or 0: 404 `not_found`.
- `view=masked` on a page that cannot be shown with identity hidden (a page with no text, a hidden detail the search could not find, anything left after hiding): 403 `page_withheld`, the same plain line as the guest's. Treat it like a failed page: the plain line, no retry needed.
- Withheld also (review of round 004, fail closed): a line over 1,000 characters; a font of the old Vietnamese encodings (`.Vn*`, `VNI-*`); at a level that hides the name, every page of a CV whose name the mask step never found in its text; a page not made after the work row's last try (`not_made`). The reason is stored, never sent to the guest.
- `GET /api/cvs/{id}/pages/{n}`: 503 `busy` at once (no wait) when the process's 2 renders are in use. A retry is right. The guest route never renders: it reads stored pages only.
- The masked and guest pages remove every image and every vector drawing on the page (a photo, a logo, a name set as outlines), keep the text, and write the mark (`[NAME]`, `[EMAIL]`, `[EMPLOYER]` ...) on a light grey box where the text was. A line held back as an instruction is a grey box with no word.
- Guest pages are made by the jobs part when the views are made (hide identity, send). After a send, pages show `pending` for a few seconds, then `ready` or `withheld`. A view made again (hide identity again) makes its pages again; until then they are `pending`.
- New event `share.pages_made` `{level, ready, withheld}`, one per view whose pages were made, on the job, subject the CV.
