Agent draft.

# Trace table: Impact Statement numbers to stored events (Artifact 12)

Written 5 Dec, 00:45 Vietnam time (4 Dec 17:45 UTC). Every value below was read from the live site `https://pragmati-demo.vad37.com` (deployed commit `2e639e7`) through the routes named in each row, signed in as each client's sign-in user, one client at a time. Nothing is typed in to match a target. The live AI runs in mock mode, so every cost on live is $0 and every time is a script-paced test run on mock data, not a recruiter's time.

Two words are used the same way everywhere. **Measured**: a stored event or row computes the number, and the value was read from the running product. **Projected**: no stored event can compute the number, so it is a handout figure, a target or arithmetic on them. The product labels projections the same way (`GET /api/numbers`, item `projection`).

The statements are in [flow-1-screening.md](../product/flow-1-screening.md) (Carbon Bank line 98, Silico line 107), [flow-2-bank-intake-and-review.md](../product/flow-2-bank-intake-and-review.md) (line 95) and [flow-3-silico-anonymous-shortlist.md](../product/flow-3-silico-anonymous-shortlist.md) (line 88). The source of each handout figure is in [number-check.md](../product/number-check.md), by its row (N1 and so on). No row joins two clients: the Carbon Bank and Silico rows have separate reads.

## 1. The event shape

The brief asks for `event_name`, `ui_trigger`, `tenant_context` and `properties` (`sources/session6/week3-delivery-brief.md:95`). Our stored events ([events.md](../architecture/events.md)) hold the same things under other names.

| Brief field | Our stored field | Note |
|---|---|---|
| `event_name` | `name` | One of the names in [events.md](../architecture/events.md). An unknown name is refused when the event is stored |
| `ui_trigger` | None. Closest: `actor_kind`, `actor_role`, `stage`, `run_id`, `link_id` | We store who or what wrote the event (a user, a guest, the system, a module) and the run stage. We do not store which button was clicked. This is a gap against the brief's field |
| `tenant_context` | `client_id` and `unit_id` (the branch, department or client pod) | Stored on every row. The API does not send `client_id`: a user reads only their own client's events |
| `properties` | `details` | A small object of numbers, true or false, and short codes. Only the keys listed for that name are allowed |
| (time) | `at` | UTC |
| (what it belongs to) | `job_id`, `run_id`, `link_id`, `item_no`, `subject_key` | `subject_key` names a CV or person by a random key. It means nothing once that row is deleted |
| (who) | `actor_user_id`, `actor_kind`, `actor_role` | A user id, never a name. The name shown on the log page is read from the users table when the page opens |

No personal data: an event never holds a name, an email, a phone, a file name, a note, a reason or a comment, and never a CV or person id (`.agents/docs/architecture/events.md`, section 1, rules 4 and 5). A reason or a comment sits on a separate row tied to the person; the event holds only its length.

One stored event, copied from live (`GET /api/events/4031`, field `raw`, read 4 Dec 17:45 UTC). It is the end of the upload of three CVs made while rehearsing the clinic tasks.

```json
{
  "id": "4031",
  "at": "2026-12-04T17:30:48.444194+00:00",
  "name": "run.finished",
  "stage": "done",
  "actor_kind": "system",
  "actor_role": "jobs",
  "actor_user_id": null,
  "run_id": "e56b1280-bfb6-422f-9762-5ef88d4956d1",
  "job_id": "26562658-c48c-4d0c-b179-c1b0bd577b39",
  "link_id": null,
  "item_no": null,
  "subject_key": null,
  "details": {"ok": 3, "total": 3, "failed": 0, "seconds": 4.0, "skipped": 0, "ai_calls": 6, "cost_usd": 0.0}
}
```

A scan of the `details` and `name` of every event the two sign-in users can read on live (Carbon Bank 2,162, Silico 1,893, 4,055 in all, read 4 Dec 17:45 UTC) for an email-shaped or a phone-shaped string found 0. The scan did not cover the AI call rows, and it is not the gate's own scan; the gate runs its own.

## 2. One row per Impact Statement number

How to read the columns. Step: the to-be step the number comes from, in the flow sheet's own numbering. Events: names from [events.md](../architecture/events.md). Route: where the product computes or lists it. Read: the value on live at the time above.

### Flow 1, Carbon Bank (statement line 98 of the flow 1 sheet)

| # | Number in the statement | To-be step | Events | Formula over stored events | Route or query | Value read on live | Status |
|---|---|---|---|---|---|---|---|
| 1.CB.1 | Screening time, 6 days to 2 | Steps 2 to 5 (upload, queue, whole-CV read, bands) | `run.received`, `run.finished` | The 6 days (today, N2) and the 2 days (target) are the handout's; no event measures a recruiter's days. Days saved is today minus target = 4 | `GET /api/numbers`, item `cb_screening_time`, fields `today`, `target`, `projection` | today 6, target 2, projection 4 | Projected |
| 1.CB.1m | What the events do measure beside it: machine time of one batch | Steps 2 to 5 | `run.received`, `run.finished` | Seconds from the first `run.received` of the run to its `run.finished`. Also stored as `seconds` inside `run.finished` | `GET /api/numbers`, item `cb_screening_time`, field `measured` (code: `_batch_seconds` in `app/core/ops/numbers.py`); `GET /api/events?name=run.finished` | Last upload run, 3 CVs: `seconds` 4.0, events span 2.8 s. The route shows 0.0 days (it rounds to 4 decimals in days) | Measured, on a test run of 3 CVs. Not comparable to 6 days |
| 1.CB.2 | Outside tools, 2 to 0 (hand PDF scan, Excel sheet) | Steps 2 to 5 | None | No event records a user leaving the product | None | Not computable | Projected |
| 1.CB.3 | 4 of the 22 days Carbon Bank must cut (46 to 24) | Steps 2 to 5 | None | 46 minus 24 = 22 (N1); 6 minus 2 = 4 (N2). Arithmetic on quoted figures | None | 22 and 4 | Projected |
| 1.CB.4 | Cost, shown beside: the old $4.12 a run (quoted, N22) against cost per CV and per run | Step 6 | `cv.scored`, `run.finished` (`cost_usd`); the AI usage rows | Sum of `cost_usd` in stored AI usage, per run, divided by CVs | `GET /api/cost` (`per_cv_usd`, `runs`); `GET /api/numbers` item `cb_cost` | Live, mock: $0.00 (a mock call costs nothing). The one real run: see section 4 | Measured only on the real run (section 4). Live shows $0.00 because of mock mode |

### Flow 1, Silico (statement line 107)

| # | Number in the statement | To-be step | Events | Formula over stored events | Route or query | Value read on live | Status |
|---|---|---|---|---|---|---|---|
| 1.SI.1 | Screening time, 11.5 hours a batch to 1.25 | Steps 2 to 5 | `run.received`, `run.finished` | Today and target are the handout's (N4). Hours saved is today minus target = 10.25 | `GET /api/numbers`, item `si_screening_time`, fields `today`, `target`, `projection` | today 11.5, target 1.25, projection 10.25 | Projected |
| 1.SI.1m | Machine time of one batch | Steps 2 to 5 | `run.received`, `run.finished` | As 1.CB.1m | Same route, field `measured`; `GET /api/events?name=run.finished` | Last upload run, 10 CVs: `seconds` 16.4, events span 15.8 s. Route: 0.0045 hours | Measured, on a test run of 10 CVs. Not comparable to 11.5 hours |
| 1.SI.2 | Outside tools, 3 to 0 (local folders, PDF viewer, Excel) | Steps 2 to 5 | None | No event records leaving the product | None | Not computable | Projected |
| 1.SI.3 | 10.25 of the 36.5 hours Silico must cut (40 to 3.5) | Steps 2 to 5 | None | 40 minus 3.5 = 36.5 (N3); 11.5 minus 1.25 = 10.25 (N4) | None | 36.5 and 10.25 | Projected |
| 1.SI.4 | Cost beside the old $4.12 a run | Step 6 | As 1.CB.4 | As 1.CB.4 | `GET /api/cost`; `GET /api/numbers` item `si_cost` | Live, mock: $0.00 | As 1.CB.4 |

### Flow 2, Carbon Bank (statement line 95 of the flow 2 sheet)

| # | Number in the statement | To-be step | Events | Formula over stored events | Route or query | Value read on live | Status |
|---|---|---|---|---|---|---|---|
| 2.CB.1 | Shortlist review time, 7 days to 3 | Steps 5 to 8 (send the masked link, the manager answers, the recruiter confirms) | `link.made`, `review.answered`, `review.confirmed` | Today and target are the handout's (N6). Days saved = 4. What the events measure: seconds from `link.made` to the first `review.answered` on the same `link_id` | `GET /api/numbers`, item `cb_shortlist_review` (code: `_link_answer_seconds`) | today 7, target 3, projection 4. Measured: last answered link, sent to first answer 5.5 s (a scripted reviewer). Route: 0.0001 days | 7 to 3 is Projected. The 5.5 s is Measured, and is a script, not a bank manager |
| 2.CB.2 | Tool switches, 5 to 0 (3 at intake, 2 at review) | Steps 1 to 8 | None | No event records a switch to Excel, Outlook or a folder (N17, N18) | None | Not computable | Projected |
| 2.CB.3 | 4 more of the 22 days; 8 of 22 with flow 1 | Steps 5 to 8 | None | 7 minus 3 = 4 (N6); 4 + 4 = 8 | None | 4 and 8 | Projected |
| 2.CB.4 | 0 CV files sent by email | Steps 5, 6 | `cv.original_opened`, `message.sent` | Count of `cv.original_opened`. The only `message.sent` kinds are `link`, `password`, `notice_opened`, `notice_answered`: none carries a file. No route sends or downloads a CV file while the setting `cv_download` is off | `GET /api/events?name=cv.original_opened`; `GET /api/events?name=message.sent` | `cv.original_opened`: 0. `message.sent`: link 24, password 24, notice 15 (read 17:43 UTC) | Measured, with a limit: the 0 holds because no route can send a file. It says nothing about what people do outside the product |
| 2.CB.5 | Intake lag, 2 to 4 days (not in the statement; shown in the numbers panel) | Step 1 | `run.received`, `run.finished` | As 1.CB.1m, for runs whose source is a job board | `GET /api/numbers`, item `cb_intake_time` | Today 3 (midpoint, with text "2 to 4 days of lag"); target not stated. Measured: last job-board run, 150 CVs | Today quoted; target unknown. Measured time is a mock run |

### Flow 3, Silico (statement line 88 of the flow 3 sheet)

| # | Number in the statement | To-be step | Events | Formula over stored events | Route or query | Value read on live | Status |
|---|---|---|---|---|---|---|---|
| 3.SI.1 | Time to send a shortlist, 9.5 hours to 0.25 | Steps 1 to 3 (add people, one-click hide, send the link) | `shortlist.changed`, `share.view_made`, `link.made` | Today is 5.5 (N7) plus 4 (N8) = 9.5 (N9), handout and deck. The 0.25 is the target. What the events measure: seconds from the first `shortlist.changed` on the job to `link.made` on the same job | `GET /api/numbers`, item `si_packet_time` (code: `_packet_seconds`) | today 9.5, target 0.25, projection 9.25. Measured, last link: 3.0 s (a scripted run). An earlier story-run link read 0.29 hours (17.5 minutes) on the same route at 17:27 UTC | 9.5 to 0.25 is Projected. The seconds are Measured on a script, not a recruiter |
| 3.SI.1r | Redaction alone, 5.5 hours to 0.25 (shown in the numbers panel) | Step 2 | `run.received`, `cv.identity_hidden` | Seconds from the first `run.received` of a run to its last `cv.identity_hidden` | `GET /api/numbers`, item `si_redaction_time` | today 5.5, target 0.25. Measured, last run (3 CVs, the clinic rehearsal upload): route 0.0004 hours, about 1.4 s | Today and target quoted; time is Measured on a test run |
| 3.SI.2 | Tool switches, 4 to 0 | Steps 1 to 6 | None | No event records leaving the product (N19) | None | Not computable | Projected |
| 3.SI.3 | 9.25 of the 36.5 hours; 19.5 of 36.5 with flow 1 | Steps 1 to 3 | None | 9.5 minus 0.25 = 9.25 (N9); 9.25 + 10.25 = 19.5 | None | 9.25 and 19.5 | Projected |
| 3.SI.4 | 0 CV files sent outside the product | Steps 3, 4 | `cv.original_opened`, `message.sent` | As 2.CB.4 | As 2.CB.4, Silico's own events | `cv.original_opened`: 0. `message.sent`: link 22, password 22, notice 15 (read 17:43 UTC) | Measured, with the same limit as 2.CB.4 |

Count: 4 statements and 14 statement numbers (Carbon Bank flow 1: 3; Silico flow 1: 3; flow 2: 4; flow 3: 4). Projected: 12. Measured, with a limit: 2 (the two zero file counts). Beside them, cost per CV and per run (rows 1.CB.4 and 1.SI.4, which the flow 1 sheet says is measured in each run) is measured only on the one real run (section 4). Rows whose number ends in `m` or `r`, and row 2.CB.5, are extra measured values beside a statement number, not statement numbers.

What this says in one line: no statement number of days or hours can be computed from stored events today, because the "today" side is a handout figure and the "after" side needs a real recruiter's day. The events can compute the machine time of each step. The clinic is the first chance to store a human-paced time, if the facilitator times the tasks in [clinic-hands-on.md](../validation/clinic-hands-on.md).

## 3. Cost and speed fields per AI call

The brief names `latency_ms`, `cache_hit`, `token_cost_usd`, `duration_sec` and collision blocks (`sources/session6/week3-delivery-brief.md:98`).

| Brief field | Our field | Where | Note |
|---|---|---|---|
| `latency_ms` | `ms` | One row per call, `GET /api/ai/calls` | Time the call took |
| `cache_hit` | `outcome` = `reused` (a stored reply, no call, $0) and `cache_read_tokens` above 0 (the provider's prompt cache) | Same row | Two kinds of reuse; both stored |
| `token_cost_usd` | `cost_usd`, with `input_tokens`, `output_tokens`, `cache_read_tokens`, `cache_write_tokens` | Same row | The screen calls tokens "words" |
| `duration_sec` | `seconds` in `run.finished` | `GET /api/events?name=run.finished` | Per run, not per call |
| Collision blocks | None | None | Pod locks are left out of this build (`d995f05:.agents/DONE.md`, section 6). No event exists. A gap against the brief's list |

One row from live (`GET /api/ai/calls`, Carbon Bank, read 4 Dec 17:44 UTC). It is a mock call: the tokens are the mock's, the cost is 0, and the mode says so.

```json
{"id": "cf1e1e6a-8b1f-490c-b36d-04f932d3c0a4", "at": "2026-12-04T17:26:31.533366+00:00", "kind": "read", "model": "mock", "mode": "mock", "input_tokens": 7396, "output_tokens": 793, "cache_read_tokens": 0, "cache_write_tokens": 0, "cost_usd": 0.0, "ms": 57, "outcome": "ok", "fail_code": null}
```

Live holds no real call: its AI mode is `mock` (`GET /api/ai/calls`, field `ai`). The one real run was made on a local stack that was then stopped, so its rows cannot be read from a route today. They are in the ledger, one line per call, with the same fields:

```json
{"ts":"2026-12-04T15:05:56+00:00","run":"pilot-003","model":"claude-haiku-5-5","purpose":"pilot via the product: read CV P34","prompt_version":"read-cv.v2","input_tokens":682,"output_tokens":1397,"cache_read_tokens":4707,"cache_write_tokens":0,"cost_usd":0.000814,"ms":6003,"stop_reason":"end_turn"}
```

(`evals/ledger.jsonl`, line 19 of 21.) The CV label in that row ("P34") is the pilot's own pair label; no personal data is in it.

Live totals read at the same time: Carbon Bank `GET /api/ai/calls` `totals`: 116 calls, 435 reused, 0 failed, cost $0.00 for 329 rows. `GET /api/ops` `ai` for the same client: 673 calls, 856 reused, 35 refused, 3 failed. These two counts differ. The calls route lists what the signed-in user may see and the operations page counts the whole client (`.agents/docs/architecture/api.md`, the AI calls note), but a gap of this size is a signal for the test owner, not explained here.

## 4. Cost per evaluation, against the $0.08 line

Source: `evals/ledger.jsonl`, the 10 lines of run `pilot-003`, model `claude-haiku-5-5`, 4 Dec 15:05 to 15:06 UTC. They are the only real calls made through the product's own path. The 11 lines of run `spike-001` are tests on made-up text and are left out. The pilot is described in `d995f05:.agents/runs/003-build-all/ai-pilot-report.md`, section 2.

One evaluation is one CV against one job (`d995f05:.agents/DONE.md`, default 15). The 10 pairs are 10 evaluations.

Arithmetic from the ledger (cost per call, in dollars): 0.001251, 0.001121, 0.000494, 0.000450, 0.000877, 0.000997, 0.000814, 0.000924, 0.000468, 0.000479.

| Quantity | Value |
|---|---|
| Sum of the 10 calls | $0.007875 |
| Cost per evaluation: 0.007875 divided by 10 | $0.000788 |
| The line | $0.08 |
| The line divided by the cost | 0.08 / 0.000788 = about 101 times |
| Dearest single call | $0.001251 (the first call of a client in a 5-minute window; it pays the cache write) |
| Latency, 10 calls | 2.7 to 6.5 s, mean 4.0 s (sum 39,996 ms) |
| Calls that read the prompt cache | 7 of 10 (`cache_read_tokens` above 0) |

Limits of this number, as the pilot report states them. All 10 calls were CV reads; the fit was worked out in code from stored facts, so there were 0 judge calls and 0 job-text calls in the run (`ai-pilot-report.md`, section 2). If one judge call were added per pair, the three judge calls of the spike cost $0.000161, $0.000303 and $0.000138 (ledger lines 9 to 11, run `spike-001`), about $0.0002 each. That would put a pair near $0.001: a guess, not a measurement. Either way the figure is far under the line. Ten pairs is one small run; the 1,000-CV run (step P4) on the real model has not been made.

The same line in the unit the brief uses elsewhere is not computed here. The old system's $4.12 a run is a per-run figure from the handout (N22); it is never compared with a per-CV figure.

## 5. What would make a number measured

| Number | What is missing |
|---|---|
| Days and hours in the statements | A recruiter's own clock time on the task, stored. The nearest thing today is the machine time between two events. The clinic sheet records seconds by hand; storing them is not built |
| Tool switches | No event for leaving the product. It cannot be built inside the product |
| Files emailed | The old email path is outside the product |
| `ui_trigger` | A field for the screen action. Not stored |
| Collision blocks | Pod locks are not built |
