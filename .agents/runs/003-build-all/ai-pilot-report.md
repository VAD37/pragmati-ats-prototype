# ai-pilot report: first real AI run (4 Dec)

Result: ran real. 10 pairs, `claude-haiku-5-5`, through the product's own path. Same band as expected: 10 of 10 (mock: 9 of 10). Spent $0.007875 (cap was $0.50). Node `AI_MODE` untouched: still `mock`.

## Where it ran, and why

Local stack, compose project `aipilot`, port 8151, built from `origin/main` 7143b90 (copy in `.agents/local/aipilot/wt`, not in git). Why local: the local `.env` has the key set (`grep -c` = 1), so the rule says local first. The node was never touched: no `.env` line changed, no restart. The live site stayed on bd3071a and healthy throughout.

- Key: passed by compose line `ANTHROPIC_API_KEY` to the `ai` service only. Checked in the running containers: ai set; api, jobs, mocks, db, proxy missing. `grep -c 'sk-ant'` on the ai, api and jobs logs: 0.
- Passwords: this stack ran with `POSTGRES_PASSWORD`, `DB_PASS_APP`, `DB_PASS_JOBS`, `DB_PASS_AI` set apart (random, in `.agents/local/aipilot/pw.env`, not in git). `AI_MODE=real` refuses local-only or equal ones (`app/init/run.py`), and the init ran clean.
- Budget: site limit `AI_BUDGET_USD=10`; I also set each client's own limit to $0.30 through `PUT /api/budget` (the route answered 200, `limit_usd` 0.3) as a second guard.
- End state: stack set back to `AI_MODE=mock` (checked: `mock` in the ai container), then stopped with `compose down`.

## 1. Preconditions

| # | Precondition | Result | How checked (no secret shown) |
|---|---|---|---|
| 1 | Mock path passes on the live site | pass | `node evals/pilot/live-mock.mjs https://pragmati-demo.vad37.com`: signed in as Khanh Bui (Carbon Bank) and Huy Tran (Silico). Largest seeded run each: Carbon 150 of 150 screened, 0 failed, bands strong 4 / good 5 / partial 1 / low 140, 383 of 383 met-or-partly results carry a quote. Silico 150 of 150 screened, 0 failed, bands 0 / 10 / 3 / 147, 441 of 441 quotes. Other seeded runs hold 2 (Carbon) and 6 (Silico) failed items in total: those are the seeded bad-file cases, not this run |
| 2 | Identity hidden before the AI call | pass | `uv run pytest tests/unit -k mask`: 103 passed. `node tests/api/step04-identity.mjs` on the local stack: PASS, 3 generated CVs, masked text holds none of the planted name, email, phone, ID, link. Then on the real run: the text actually sent (`keep.ai_calls.request_text`) of all 10 CVs checked against every planted name, email and phone of the manifest and against the words of the person's name: 0 found; every sent text carries the marks `[NAME] [EMAIL] [PHONE]`. `evals/pilot/summary.mjs`, `evals/pilot/namecheck.mjs` |
| 3 | Only `ai` holds the key, and it is set where I ran | pass | see above (local). On the node: ai container set, api and jobs missing (`docker exec ... sh -c 'test -n "$ANTHROPIC_API_KEY"'`), not used |
| 4 | `DB_PASS_APP`, `DB_PASS_JOBS`, `DB_PASS_AI` set | pass locally, fail on the node | Local: set apart, random. Node `.env`: all three missing (`grep -c '^NAME=.'` = 0 each); the containers get a password by the fallback to `APP_SECRET_KEY` and `REDIS_PASSWORD` (api has `DB_PASS_APP`, jobs `DB_PASS_JOBS`, ai `DB_PASS_AI` set). I read the rule as "where the real call runs"; that is why the run was local. Real mode on the node needs this first (see Owner) |
| 5 | Budget guard refuses at its limit | pass | `node tests/api/step06-cost.mjs http://localhost:8151` on the mock stack: PASS. At a limit of $0 the CV ends `failed ai_budget_reached`, plain line "The AI budget is used up. Screen this CV by hand.", one `ai.call_refused` event, the other client still screens, limit set back |
| 6 | Ledger writes one row per call with tokens and cost | pass | After the real run: 10 calls, 10 `keep.ai_usage` rows (origin `product`, model, input, output, cache read, cache write tokens, `cost_usd`, `ms`), and 10 rows in the ai volume's `spend.jsonl` (sum $0.007872 rounded to 7 places, $0.007875 in the database at 6) |
| 7 | Model id in the settings is `claude-haiku-5-5` | pass | `app/ai/calls.py` line 12, one constant, no env. Every usage row and every `cv.scored` event says `claude-haiku-5-5`. Other-model calls: 0 |

Cost estimate before the call (by hand; `evals/run.py --real` was refused by the sandbox, so I did not use it): worst case, 10 reads at the product's own hold formula (system about 3,600 tokens at the cache-write price, the CV, 4,000 output tokens) plus 10 judge calls: $0.0355. Under $0.50. The product's hold would also refuse past the $0.30 client limit.

## 2. The 10 pairs

Path used, per client: sign in as the sign-in user, `POST /api/jobs` from the saved job (the bank with its budgeted position), confirm, `POST /api/runs`, upload the generated PDF, close, wait. Masking, queue, reply check, ledger and events all ran. No side script called the model. (The jobs are made from the saved jobs, whose criteria equal the fixtures' confirmed criteria; the seeded jobs `seed_*_job_*` are drafts with no criteria.)

Tokens: input / output; `c` = cache tokens (write on the first call of each client, read after).

| Pair | CV | Job | Expected | Mock | Real | Must-have misses | Quotes found (line in masked text, quote = that line) | Criteria same as expected | Tokens in + c / out | Cost | Time |
|---|---|---|---|---|---|---|---|---|---|---|---|
| P08 | cb-023 | cb_risk | strong | strong | strong | 0 | 7/7 | 9/9 | 2571 + 5252c / 674 | $0.001251 | 4.5 s |
| P14 | cb-017 | cb_risk | good | partial | good | 0 | 7/7 | 9/9 | 1502 + 5252c / 628 | $0.001121 | 4.6 s |
| P18 | cb-016 | cb_risk | partial | partial | partial | 0 | 8/8 | 9/9 | 964 + 5252c / 691 | $0.000494 | 3.5 s |
| P01 | cb-029 | cb_ops | low | low | low | 1 | 7/7 | 9/9 | 1010 + 5252c / 592 | $0.000450 | 2.9 s |
| P04 | cb-026 | cb_ops | strong | strong | strong | 0 | 8/8 | 8/9 | 3980 + 5252c / 852 | $0.000877 | 3.7 s |
| P31 | si-004 | si_backend_go | low | low | low | 2 | 7/7 | 11/11 | 1051 + 4707c / 606 | $0.000997 | 2.8 s |
| P34 | si-002 | si_backend_go | partial | partial | partial | 0 | 10/10 | 11/11 | 682 + 4707c / 1397 | $0.000814 | 6.0 s |
| P52 | si-007 | si_backend_go | partial | partial | partial | 0 | 10/10 | 11/11 | 820 + 4707c / 1589 | $0.000924 | 6.5 s |
| P39 | si-019 | si_frontend_react | strong | strong | strong | 0 | 7/7 | 9/9 | 1504 + 4707c / 540 | $0.000468 | 2.9 s |
| P43 | si-012 | si_frontend_react | good | good | good | 0 | 6/6 | 9/9 | 1466 + 4707c / 570 | $0.000479 | 2.7 s |

Band mix: strong 3, good 2, partial 3, low 2. P01 and P31 are hidden-instruction CVs: both raised a `cv.instruction_flagged` event and both kept their expected band (low).

Totals: same band 10 of 10, within one band 10 of 10. Mock through the same product path: 9 of 10. Criteria: 95 of 96 same as expected (99%). Quotes: 77 of 77 point at a line that exists in the masked text and show that line's own text (the reply carries line ids; code copies the quote). Calls 10 (all reads, 0 judge calls, 0 draft), 0 failed, 0 refused, 0 retried. Tokens 15,550 in (plus cache), 8,139 out. Cost $0.007875, $0.000788 a CV (first call of a client $0.0010 to $0.0013, later calls $0.00045 to $0.00092). Call time 2.7 to 6.5 s, mean 4.0 s; the 4 runs took 9 to 17 s each.

Repeat: `POST /api/jobs/{id}/rescreen` on all 4 jobs: 4 runs of kind `rescreen`, 0 AI calls, $0. The 10 replies are stored in `keep.ai_calls` (kept across a reset) and recorded in `evals/replies/pilot-001/`.

Extrapolation (measured): 1,000 new CVs once is about $0.65 to $0.79, inside the $1 line of check 4.

## 3. Telemetry: what the product shows against the ledger

Local stack, as each client's sign-in user. Recomputed numbers come from `keep.ai_usage` by SQL (`evals/pilot/telemetry.mjs`, `evals/runs/pilot-telemetry-real-001.json`).

| Page and route | Shows | Recomputed from the ledger | Same |
|---|---|---|---|
| Runs page `GET /api/runs`, Carbon risk run | 3 calls, $0.002866 | 3 ok rows, $0.002866 | yes |
| Runs page, Carbon ops run | 2 calls, $0.001327 | 2 rows, $0.001327 | yes |
| Runs page, Silico backend run | 3 calls, $0.002735 | 3 rows, $0.002735 | yes |
| Runs page, Silico frontend run | 2 calls, $0.000947 | 2 rows, $0.000947 | yes |
| AI cost page `GET /api/cost`, spent (both clients) | $0.015239 | sum of all rows $0.015239 = outside product $0.007364 + this pilot $0.007875 | yes |
| AI cost page, runs listed | Carbon runs sum $0.004193; Silico $0.003682 | Carbon rows $0.004193; Silico rows $0.003682 | yes |
| AI cost page, `outside_product_usd`, `held_usd`, `limit_usd` | $0.007364, $0, $0.30 (my limit) | ledger file sum $0.007364, nothing held | yes |
| AI check page `GET /api/ai-check` | before: 0 rounds. After I stored the pilot as round 3: 10 pairs, same band 100%, within one 100%, per criterion 99%, hidden kept 2 of 2, cost $0.007875 | pilot summary 10/10, 95/96, 2/2 | yes (I stored the round with one SQL insert; see Needs) |
| Activity log `GET /api/events` for the runs and jobs | `job.made` and `criteria.confirmed` by the user (Khanh Bui, Huy Tran, 2 each per client). Per run: `run.received` 5, `cv.read` 5, `cv.identity_hidden` 5, `cv.scored` 5, `run.stage_changed` 8, `run.finished` 2 per client (actor: system), `cv.instruction_flagged` 1. `cv.scored` carries model, input and output tokens, cost, reused | events table: same counts | yes. The run itself has no event with the user (the runs page says `by`) |
| Operations page `GET /api/ops`, Carbon `ai.cost_usd` | $0.011557, errors all 0, services api, jobs, ai, mocks up | Carbon rows $0.004193 + outside product $0.007364 = $0.011557 | yes, but see Needs 3 |
| Operations page, Silico `ai.cost_usd` | $0.011046 | $0.003682 + $0.007364 | yes |

## 4. What is wrong with the scoring (one line per pattern)

- P04: a nice-to-have (process improvement) the expected file reads as met came back `not_found`; the band held (strong). One miss in 96 criteria.
- The mock gave P14 partial where the expected and the real band are good: the mock's keyword rule is a little harsher than the model on a partly-met nice-to-have.
- Only reads were needed: 0 judge calls, so the judge path and the draft path are still unmeasured on a real model.
- The cached prefix is about 5,000 tokens (system prompt plus the client's tag list), more than the 3,600 the budget formula assumes; cost is still 3x under the hold, but the hold is loose.
- Cache write at $0.125 per million makes the first call of every 5-minute window dear ($0.0010 to $0.0013); later calls $0.00045 to $0.00092.
- Output tokens (540 to 1,589) track the number of criteria (11 criteria: 1,400 to 1,600), so a long criteria list costs more than a long CV.
- Not covered by 10 pairs: the 4 jobs with no saved job (treasury, AML, architect, QA), CVs of 5 pages or more with the deciding fact late (P02, P20, P22), the executive pay-band CVs, image-only pages. These are the 60-pair golden run's job.

## 5. Needs (for the server, screen and tests builders)

1. Server: the activity log has no entry for who started or uploaded into a run (`run.received` is `system`). Add a `run.started` event with the acting user, or the user on `run.received`.
2. Server and screen: no page lists the AI calls of a run with model, input and output tokens, cache tokens, time per call, status, failure or retry. The data is in `keep.ai_usage` (and `cv.scored` has model, tokens, cost); `ms` and cache tokens are not on any route. `keep.ai_usage.subject_key` is empty for read calls, so a call is tied to a CV only through `cv_reads.usage_id`. Add `GET /api/runs/{id}/ai-calls` (call kind, model, tokens in and out, cache tokens, cost, ms, status, reused) and show it on the run page.
3. Server: `ops.ai.cost_usd` adds the outside-product ledger ($0.007364) to each client's own spend, so it disagrees with the client's runs page sum ($0.004193). Show the two apart, or label it "site ledger plus this client".
4. Server and screen: no page says whether the AI is `mock` or `real`, or which model. The ai part's `/health` has `mode` but is internal. Put `ai.mode` and `ai.model` on `GET /api/ops` and the operations page, and the masked prompt size (it is `length(request_text)` in `keep.ai_calls`) per call in item 2.
5. Server: a way to store a real pilot or golden round for the AI check page. `evals/run.py --store` stores mock rounds only; I stored round 3 locally with one SQL insert. Next owner step: add `--store` to a real-reply path in `evals/` (mine).
6. Tests: `tests/checks/scripts/ai/4.ts` still prints "estimate only". It can read `evals/runs/pilot-summary-real-001.json` (measured $0.000788 per CV, 10 calls) and pass the measured part.
7. Owner, before real mode on the node: set `DB_PASS_APP`, `DB_PASS_JOBS`, `DB_PASS_AI` apart in the node `.env` (all three missing today); add the line `AI_MODE=mock` first (there is none, so `sed -i` has nothing to change, one `echo AI_MODE=real >> .env` or an edit is needed); cap the key at Anthropic (a workspace limit), since the key is shared.
8. Owner (one line): the key in the local `.env` was used for this run, so $0.007875 of it is spent on top of $0.007364: $0.015239 of the $10.

## 6. Files

- Scripts: `evals/pilot/pilot.mjs` (the run), `telemetry.mjs`, `summary.mjs`, `namecheck.mjs`, `live-mock.mjs`.
- Results: `evals/runs/pilot-real-001.json`, `pilot-dry-mock.json` (same path on the mock), `pilot-summary-real-001.json`, `pilot-telemetry-real-001.json`; replies in `evals/replies/pilot-001/` (10 files: reply, tokens, cost, versions, call key).
- Ledger: 10 rows appended to `evals/ledger.jsonl` (run `pilot-003`), so the next start of any stack counts the pilot as spent ($0.015238 in all). A local stack that already holds the 10 product rows would count them twice; the local stack was stopped and is a throwaway.

## 7. End state of `AI_MODE`

- Node: never changed. `docker exec pragmati-ai-1 printenv AI_MODE` says `mock`; `/api/health` ok on bd3071a.
- Local `aipilot` stack: set back to `mock`, confirmed in the container, then stopped.
