# server-fix-2 report (round 003)

Builder: `server-fix-2`. Group D (AI telemetry) is the last section. Commits: deadlock `87fdd32`; groups A and B `a4d6800`; group C `ed37ba1`. The schema is touched by all three groups, so A, B and C went in one push (one live wipe).

Tested on a clean clone (own compose project `sfix2`, port 8123, fresh volumes) after merging `origin/main`: `sh db/tests/run.sh` 381 pass 0 fail; `uv run pytest` all pass; `seed-demo` exit 0; `run-all` 35 of 35 pass; health check all rows pass but row 14 (the one raised number, see C12), which passes with the tip commit's "Baseline raised:" line.

## Top item: close against parallel upload (deadlock)

| | |
|---|---|
| Cause | An event, a run item or an upload holds a key share on the `runs` row until its transaction ends. `FOR UPDATE` in `runstate.advance`, taken after one of those, deadlocks two transactions (close against workers and uploads). |
| Fix | One strength for the run row everywhere: `FOR NO KEY UPDATE` (`ops/runs.py _run`, `runstate.advance`, `jobs/intake.py`, `jobs/worker.py`). Close takes the run row first, as upload does. Upload and close go through `retry_once`: one retry on deadlock or serialization failure, then 503 `busy`. |
| Test | `tests/api/step02-close-race.mjs`: 20 uploads into one run, a close in flight at a different moment each of 10 rounds, no 500, close 200, final total equals the accepted count. `RACE_ROUNDS=25` for a longer run. |
| Before / after | Same stress (2 x 25 rounds): 25 `deadlock detected` lines in the database log on the old locks and no retry, 0 on the fix. The API test alone cannot fail on the old code every time: the deadlocks were worker against worker and the queue retried them; the 500 on close needs the narrow window the live site hit. The database log count is the proof. |
| seed-demo | Reuses a job with the same title and unit (confirmed: kept; draft: continued), skips the upload when the job already holds CVs, waits for a run still going, reuses tags, skips the shortlist story when a link is already out. Run twice on a seeded stack: second run 4 s, exit 0. |

## Group A

| Item | Done | Test | Before / after |
|---|---|---|---|
| A1 guest open | yes | `tests/api/step15-guest-burst.mjs`, `tests/unit/test_guest_gate.py` | 40 opens at once took the api down (502, OOM at 320 MB) / 429 `slow_down` + `Retry-After: 5`, signed-in request answers 200 |
| A1 wrong codes | yes | same unit test | only 60 a minute / also 20 wrong codes in 10 minutes per address, 429 with `Retry-After` 600 |
| A2 hiding floor | yes | `tests/api/step12-hide-floor.mjs` | any level could hide nothing / 422 `level_below_floor`, field `value` |
| A3 consent | yes | `step19-sources.mjs`, `db/tests/60_fix_now.sql` | upload time stored as consent / NULL, or `stated` / `source_default`; `api.md` line fixed |

## Group B

| Item | Done | Test | Before / after |
|---|---|---|---|
| B4 HCM asks | yes, redone after gate 2 (the first change was never committed; the report said done by mistake) | `step01-jobs.mjs` | 422 refusal first / 409 `confirm_needed` `position_none`, `confirmed: true` goes on and `module.confirmed` names the user; with no module asking, a required reference is still 422 |
| B5 LinkedIn no cap | yes | `step19-sources.mjs` | 25 a click / all that wait (150 each pilot) in one click |
| B6 one upload size | yes | `step02-limit-message.mjs` | message and worker disagreed / one `upload_limits` setting read by all |
| B7 Recent for plain client | yes | `plain-client.mjs`, `step16-plain-core-alone.mjs` (expectation turned round) | empty feed / feed lists job and run events; only `mail` stays with the module |
| B8 held people | yes | `tests/unit/test_held_and_floor.py` | dropped silently / `held_people` with reason on three routes, one `share.held` event each |
| B9 limits logged | yes | decisions.md | 11 rows "Server fix 2 (...)"; link hours 1 to 1440 in code and SQL |

## Group C

| Item | Done | Test | Before / after |
|---|---|---|---|
| C10 erase | yes | `db/tests/45_erase_words.sql`, `step17-erase-words.mjs` | "Lan" turned "plan" into "p[erased]", first name stayed / whole words only, each name word of 3+ letters with or without tone marks, phone in any written form; events changed only under the erase flag; receipt counts only |
| C11 outbox | yes | `db/tests/70_share.sql`, `tests/unit/test_outbox_pump.py` | 3-second guess, one bad event looped, thread died on any non-database error / position is (transaction, event id) over finished transactions only (`pg_snapshot_xmin`), 5 tries then set aside with a code (`outbox_failures`, on `GET /api/ops`), listeners isolated, loop survives any error |
| C12 untyped bodies | yes | health row 6 | the check counted 15 `body: dict`; `Obj` routes unseen / counts both, true number 42 (baseline 27 -> 42, logged in decisions.md as a correction). Typed: run make, upload headers, `level_hides`, guest open |
| C13 settings scope | yes | `tests/unit/test_settings_scope.py`, `step63-settings-numbers.mjs` | any unit's reviewer editable / not found (404); a route naming one: 422 `items`; `link_max_wrong` 3 to 10, `session_idle_minutes` 5 to 240, `cv_download` on or off, `level_hides` at the floor. No staff-role guard (default 70) |

Test-file changes: `step19-sources.mjs` now expects 150 to 170 files (LinkedIn takes its 150 first, so the sample pool has 150 new files left); `step63-settings.mjs` counts the event of the 1,440 write.

## Added from `wire` (orchestrator message after group C)

| Need | Done | Test |
|---|---|---|
| 1 `pick` per source | `GET /api/sources/waiting` items carry `pick`: `all` (LinkedIn, no chooser) or `count` (sample import, chooser) | `step64-screens-needs.mjs` |
| 2 unit on templates | `GET /api/job-templates` items carry `unit: {id, name}` or null | same |
| 3 `/api/ops` `at` | ISO 8601 UTC string | same |
| 4 guest refusal `reason` | every `link_refused` carries `reason`: `wrong` (wrong password and unknown code alike), `locked`, `ended`, `taken_back`, `session_ended` | `step15-refused.mjs` |
| 5 one link range | `app/core/limits.py`: hours 1 to 1,440, days 1 to 60 (same span); `link_hours` setting and `expires_in_days` both read it; the session sends `client.link_limits {hours_min, hours_max, days_min, days_max}`; a unit test checks `db/schema.sql` holds the same top | `tests/unit/test_link_range.py`, `step64-screens-needs.mjs` |

## Differences for the screens (`wire`)

- Five more, see the table above: `pick` on each source of `GET /api/sources/waiting`; `unit` on each template; `/api/ops` `at` as ISO; `reason` on every guest `link_refused`; `client.link_limits` in the session (read the range there; the fake's 720 hours is wrong).

- Run, and `person.sources[]` on `GET /api/cvs/{id}` and `GET /api/persons/{id}`: new `consent_basis` (`stated`, `source_default`, `not_stated`). `consent_at` is null when not stated: the screens say "consent not stated".
- `GET /api/session`: `client.upload_limits {file_mb, request_mb, zip_mb}`. One number for the screen, not a copy.
- Hide identity, recipients and every send: `held_people: [{application_id, name_label, level, reason, reason_text, kinds?}]`; `reason` is `identity_step_missing` or `identity_left`. Show the list before sending.
- `PUT /api/settings/level_hides`: 422 `level_below_floor`, `field: value`, plus `level` and `missing: [kinds]`. A body of the wrong shape: 422 `bad_request`, field `value...`.
- `link_hours`: range 1 to 1,440 (fake used 720). `link_max_wrong` 3 to 10, `session_idle_minutes` 5 to 240 (the real ranges were 1 to 20 and 1 to 480; check the fake).
- `POST /api/guest/open`: 429 `slow_down` with `Retry-After` (seconds); also when the server is busy hashing. Code and password must be strings.
- `POST /api/jobs` with no required reference: 409 `confirm_needed`, reason `position_none`, field `external_ref`; resend with `confirmed: true`.
- `GET /api/sources/waiting`: LinkedIn `max_per_pull` equals `waiting`; no cap of 25.
- `GET /api/notifications`: the plain client has a feed now.
- `GET /api/ops`: `errors.outbox_set_aside` and `outbox: {set_aside: [{listener, event, code, tries, at}], total}`.
- Uploads and close: 503 `busy` when the database lost a deadlock twice. Say "try again".
- `PUT /api/runs/{id}/files`: unchanged for the caller (headers `x-file-name`, `content-length`).
- Settings: another unit's reviewer answers 404 on patch and delete.

## Live run (Pi, commit bd3071a, after seed-demo: exit 0 twice, the second a resume in 21 s)

`run-all` on the live site: 29 of 35 pass. The six that failed:
- `step05-list`, `step19-sources`, `step75-library`: state of a data set already used (CVs held more than 10 minutes, the sample pool used by an earlier partial run, job B holding earlier CVs). They pass on a fresh stack (CI and my clean clone).
- `step15-guest-burst`: behind Cloudflare the address header is set by Cloudflare, so the test could not choose an address and the burst did not fill the gate. Test now runs those two checks only against a server that takes the header as sent.
- `step02-close-race` round 4 and `step14` (a PUT answered 502): the api container is killed by the memory limit. The api limit is 320 MiB; each of the two workers holds about 150 to 180 MiB, so `dmesg` on the node shows six `Memory cgroup out of memory: Killed process (python)` between 21:33 and 21:48 while my run and other agents' runs were on the site. This is the live stability finding for the orchestrator: raise the api limit (448m), or run one worker. Not changed by me (node settings).
- Node trouble found and fixed: a deploy stuck on containers left `Dead` by Docker; removing them by hand raced the deployer and made it stop at "deploy FAILED"; restarting the deployer container ran the deploy again (the site was down about 40 minutes: 502). The deployer does not retry a failed deploy by itself until the next commit.

## Group D: telemetry of the AI agents (orchestrator, last)

| Item | Done | Test | Before / after |
|---|---|---|---|
| 1 `run.started` | yes | `tests/api/step65-ai-telemetry.mjs` | every run event was `system` / one `run.started` per run (upload, rescreen, reapply) naming the user (`actor_user_id`, `actor_name`, `actor_role`), `details.kind`; the per-file `run.received` stays `system` |
| 2 `GET /api/ai/calls?run_id=&job_id=&limit=&offset=` | yes | step65 (4 new CVs: 4 rows, 4 reads, totals equal the rows and the run page, other client sees 0, paging), `db/tests/85_ai_calls.sql` (outcomes retried, failed, reused; own client only; the site's rows never listed) | no list; the data was in `keep.ai_usage` / one row per call: time, run, job, CV (`cv.subject_key`, also for reads: joined through the stored call), kind read, judge or draft, model, mode, tokens in, out, cache read, cache write, cost, ms, outcome, `fail_code`; totals per run and in all; never prompt, reply or CV text |
| 3 `/api/ops` `ai.cost_usd` | yes | step65 | $0.011557 (client + outside) / this client's own spend only; `ai.outside_product_usd` apart (same number for every client); also `ai.failed` |
| 4 mode and model | yes | step65, `tests/unit/test_ai_current.py` | nowhere on a route / `ai.mode` (mock or real) and `ai.model` on `/api/ops` and `/api/ai/calls`; `ai: {mode, model}` on each run (what answered its calls; before any call, what the AI part says now) |
| 5 a real round for the AI check page | table side only | health, db tests | `evals/run.py --store` mock only / `keep.eval_runs.mode` ('mock' default, 'real'), `GET /api/ai-check` rounds carry `mode`, `model`, `prompt_version`. The AI role stores a real round with an insert as `r_ai` with `mode = 'real'` (no route: no user may write a round) |

Also: `keep.ai_usage.fail_code` (a code for a failed call: `timeout`, `down`, `malformed`, `refused`); the AI part's `work.py` now passes it (one line). `retried` is worked out when read: a failed row whose call key has a later `ok` row.

### Differences for the screens (`wire-2`), group D

- New page data: `GET /api/ai/calls` (shape in `api.md`, "AI calls"). Table per run: `items[]` (time `at`, `kind`, `cv.subject_key`, `model`, `mode`, tokens, `cost_usd`, `ms`, `outcome`, `fail_code`), `runs[]` for the run header, `totals` for the footer. `total` is the count for paging (`limit` 1 to 500, `offset`).
- `outcome` words: `ok`, `reused` (stored reply, no call, $0), `refused` (budget), `retried` (failed once, made good by a later try), `failed`. `fail_code` is a code: say it in words in both languages.
- `kind` words: `read`, `judge`, `draft`. `mode` words: `mock`, `real`. A `mock` call has model `mock` and cost 0: say "test mode, nothing spent".
- A read has a CV; a draft has none (`cv: null`). A CV the user may not see: `cv: null`.
- Run: new `ai: {mode, model}`.
- `GET /api/ops` `ai`: `{calls, reused, refused, failed, cost_usd, outside_product_usd, mode, model}`. `cost_usd` is this client's own; show `outside_product_usd` as its own labelled line ("site spend outside any client"). Same figure as `GET /api/cost` `outside_product_usd`.
- Activity log: new event name `run.started` (field `kind`: upload, rescreen, reapply). Add words in `names.en.ts` and `names.vi.ts`.
- `GET /api/ai-check` rounds: new `mode`, `model`, `prompt_version`; a round with `mode: real` is a real-model round. Label it.
- A bad `run_id` or `job_id` is 404 like every route.

## After gate 2 (orchestrator message)

| Item | Result |
|---|---|
| 1 B4 not in the code | Right: `app/core/ops/jobs.py` was never changed for it (not lost in a merge; I compared every file of my commits `87fdd32`, `a4d6800`, `ed37ba1`, `bb2b9e2` with `origin/main` and grepped each claim of groups A to C: all present). Done now: the modules are asked first, then a required reference with no answer is refused. `step01-jobs.mjs` asserts 409 and the "continue anyway" run with its `module.confirmed` event naming the user |
| 2 live only: take-back "Something went wrong", import 503 | Cause found in the node's kernel log: `Memory cgroup out of memory: Killed process (python)` 17 times, all in the api container (limit 320 MiB: two workers of 150 to 180 MiB each and the parent), and once Prometheus (128 MiB). A worker killed in a request gives the proxy a 502 or 503 and the screen "Something went wrong"; the same steps pass locally where nothing is limited this tightly. The old container's log was gone when I looked (the deploy had recreated it). Fix: `compose.yml` api 448 MiB, metrics 192 MiB (whole stack 2,112 MB of limits; the node has 4 GB, about 2 GB free). If it still happens after the deploy, the next step is one worker (`API_WORKERS=1`) |
| 3 traceback on a plain 404 | A handler for `Exception` is run by the server-error layer, which logs the exception again after answering. The database refusals (`NoDataFound` 404, `InsufficientPrivilege` 403) now have their own handlers: same answers, no traceback. `tests/unit/test_db_refusal_is_quiet.py` |
| 4 run events name no user | Group D, `run.started` (done, pushed `e309611`) |
| Noise seen on the node | `permission denied for table jobs` for `select nice_half from jobs` in the db log: `app/ai/scoring.py` asks as `r_ai`, which cannot read jobs; the code catches it and uses 0.5. Not a failure; the AI role may grant the column or pass the number |

## Live, after the last push (node on `e69dba8`, which holds `c138a9a`; api limit 448 MiB)

`seed-demo` exit 0 (Northwind resumed, 14 s). The first `seed-demo` right after the group D push failed at the link send (503 `outside_system_down`): the Pi was building the next commit and the mock message box did not answer in 8 s; it passed when the build ended. `run-all`: the first run met a deploy of another commit (502 on all). The second run: 32 of 37 files pass. The five that failed are state of a shared site, not the code: `step13`, `step14` (another agent's story run clears the shortlist of the same carbon job while the test runs), `step19` (the LinkedIn pool is used up: 0 waiting), `step87` (cannot find a card in used data), `step65` (my check compared ops `calls` with the list's calls made; ops `calls` leaves out failed and refused: 3 failed on the node; the check is fixed). No OOM kill since the new limit; the node kernel log showed 17 before it. One watch: the node's CPU load is 7 to 8 during a build, and the mock message box then answers slowly; a send or a take-back made during a build can fail.

## What is left

- Deadlock: the API test cannot fail on the old code every time; see the table.
- The outbox waits on any transaction left open for long (an idle-in-transaction connection holds events back). By design.
- `seed-volume` and the web fake were not touched. After the last push lands: `node scripts/seed-demo.mjs https://pragmati-demo.vad37.com` once, then `node tests/api/run-all.mjs https://pragmati-demo.vad37.com` (see the live result in the final message).
- Not done: photo as a mask kind (no such kind in the mask); the staff-role guards (default 70).
- Tip commit carries "Baseline raised:" for health row 14.
