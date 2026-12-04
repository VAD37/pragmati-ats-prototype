Gate 1, AI part, round 002: FAIL

Scope: app/ai/** (new and service.py), evals/** (prompts v2, tags/, e2e.py, run.py, CLAUDE.md), .agents/docs/ai/ai-contract.md diff, db/seed/040_skill_tags.sql diff, .agents/checks/ai.md diff. Sources used: .agents/DONE.md, docs/ai-model-budget.md, .agents/platform-core.md, docs/features.md, .agents/decisions.md. .agents/case-brief.md does not exist, so checks 4 and 6 rest on DONE.md and STAGES.md.

## Check 1: user- or demo-visible things trace to a source (untraced scope-adders: 0)

- Four bands strong, good, partial, low (scoring.py:25, 99-110): DONE.md default 36 (line 228). pass
- Band rule: must not found = low, must partly = partial, all must met and nice-to-haves at least half = strong (scoring.py:99-110): DONE.md 36. pass
- Half is a parameter, `nice_half` (scoring.py:114, load falls back to 0.5): DONE.md 36 ("recruiter can change the half") and DONE.md section 4 step 12. pass
- Band None while a must is "not checked" (scoring.py:106-107): DONE.md default 42 (line 234). pass
- Verdict wording met, partly, not_found, not_checked, with the quoted lines (scoring.py:35-95): DONE.md step 5 (line 135) and defaults 2 and 42. pass
- "Never rejects": no reject path in code (grep: none): DONE.md step 5, default 2. pass
- Card field `short_line`, written in the read call, no extra call (calls.py READ_SCHEMA, work.py:202): DONE.md default 47 (line 239). pass
- Card fields title, years, tags, flagged (work.py:209): DONE.md default 47 (name, title, years, short line, tags, band). `flagged` serves the hidden-instruction rule (DONE.md step 8, section 5 row 12). pass
- Fact level `partial` shown as "partly met", reason `fact_partial` (scoring.py:88-94): extends DONE.md 36 "partly met"; logged decisions.md line 94. pass
- Model name `claude-haiku-5-5`, one constant (calls.py:14): docs/ai-model-budget.md:10. pass
- Bench models Sonnet and Opus only for flagged runs (calls.py:15): ai-model-budget.md (golden set and benchmark) and DONE.md default 5. pass
- Effort `low` (calls.py:16): ai-model-budget.md:50. pass
- Budget $10 total (budget.py:33, 38; run.py:216): ai-model-budget.md:9, DONE.md step 6. pass
- Warn line $8 (budget.py:34): ai-model-budget.md:20. pass
- Budget refusal gives the "carry on by hand" path, `ai_budget_reached` (work.py:112, 124): ai-model-budget.md:21, DONE.md step 6. pass
- Reuse by call key, $0 `reused` usage row, 0 calls on repeat (work.py:82-86): DONE.md default 5, step 1 and step 7. pass
- Cost panel inputs: usage row per call with model, tokens, cost (work.py:131-137): DONE.md step 5 event line and step 6. pass
- Prices Haiku 0.10/0.50 per million (calls.py:21-27): ai-model-budget.md:30. pass
- Per-client tag lists, Carbon Bank 114 and Silico 111 (db/seed/040_skill_tags.sql, evals/tags/): DONE.md default 39 ("Tags are a list per client") and 37 (tags first). Data, not code. pass
- Mock mode default, and "real with no key falls back to mock" (service.py:87-89, client.py:36): DONE.md default 14 ("mock also answers until a key is set"). pass
- AI mock route and fail switch (mock.py, AI_MOCK_FAIL, 402 budget switch): DONE.md section 4 row "mocks page, each mock, its fail switch" (line 180) and ai-model-budget.md (outage path). pass
- Failure codes shown as one plain line (work.py Stop codes: ai_unavailable, ai_reply_malformed, identity_not_hidden, ai_call_blocked, person_erased, no_text_to_read, criteria_already_set, job_not_found, ai_request_refused): only `ai_budget_reached` and the outage path trace (ai-model-budget.md:21, DONE.md steps 6, 11, 15 "plain message"). The rest are error states that add no screen, user, role, permission, setting or service. pass (no scope added; see Check 2)
- Identity scan blocks email, phone, id number, link before every call (work.py:89): DONE.md step 4, default 12. pass
- Pay never to the AI: pay lines dropped from job text, not scanned on CV text (patterns.py clean_job_text; decisions.md line 96): DONE.md default 33 ("Pay band never goes to the AI"). pass
- Notes and tags never sent: no field of notes or tags in any request (calls.py request builders, work.py grep): DONE.md default 39. pass
- Max 8 musts, extra become nice-to-have (work.py draft): DONE.md default 33. pass
- Spend file `$AI_LEDGER_DIR/spend.jsonl` (budget.py:62-75): platform stub env list (AI_LEDGER_DIR /data/ai, in the replaced service.py docstring) and ai-model-budget.md (budget survives). pass
- Evaluation runner `run.py`: same-band and within-one rates, `--golden` estimate only, `--real` needs `--yes`, cap 0.50: DONE.md step 8, defaults 26 and 44, ai-model-budget.md:22. pass

## Check 2: untraced details a user does not see are logged in decisions.md as agent-set (unlogged: 0)

- Mock holds worst case, settles $0: decisions.md line 92. pass
- Call key includes answering model: decisions.md line 93. pass
- Fact level partial: line 94. pass
- Judge criteria carry `names` (6 max): line 95. pass
- Last scan covers email, phone, id number, link only, not pay: line 96. pass
- Patterns live in app/ai/patterns.py: line 97. pass
- Tag lists v1, 114 and 111 tags, make-tags.mjs: line 98. pass
- Runner masks with manifest values: line 99. pass
- Mock fallback for job text with no headings: line 100. pass
- `scoring.apply()`: line 101. pass
- `max_tokens` read 4000, draft 2000, judge 1500 (calls.py:18): not in decisions.md. FAIL
- Field caps title 80, employer_kind 40, short_line 90, criterion text 90 (work.py:176, 183, 202, 345; contract line 104): the contract is an agent draft, not a log; not in decisions.md. FAIL
- Request timeouts 120 s real and 45 s mock (client.py:66, 71), mock slow wait 30 s (mock.py:31): not in decisions.md. FAIL
- Worker count default 2 (`AI_WORKERS`, service.py:90): not in decisions.md. FAIL
- Failure code list and "retry 3 times for ai_unavailable" (work.py, contract 4.6; the 3 comes from the core queue): list not in decisions.md. FAIL
- Order key rule [nice met, minus musts partly, years over capped 5, minus not checked] (scoring.py:121-123): DONE.md default 36 says order inside a band is open (question 9); the choice is not in decisions.md. FAIL
- Real timeout keeps the worst case as spent (work.py:121): conservative budget rule, not in decisions.md. FAIL
- Tag spelling rule: 3 letters or less or all capitals match case-sensitive (checks/ai.md diff, tags.py): not in decisions.md. FAIL

## Check 3: nothing contradicts a source line (contradictions: 0)

- Default model is `claude-haiku-5-5`, constant not env (calls.py:14; no env read for it): ai-model-budget.md:10. pass
- Total AI budget $10 (budget.py:33, run.py:216, e2e.py:224): ai-model-budget.md:9. Limit is the lower of the table and `AI_BUDGET_USD`, so it can only be lowered. pass
- No real call is possible in mock mode: `mode()` returns "mock" unless AI_MODE is exactly "real" or "inproc" (client.py:32-34); mock sends to MOCKS_URL, inproc stays in process; only the "real" branch uses PROVIDER_URL (client.py:64-67); real without a key falls back to mock (service.py:87-89). The call goes through the same hold, and the mock costs $0. pass
- Real mode only with a key and `--yes` in the runner (run.py:222, 395): ai-model-budget.md:22. pass
- No API key printed or logged: the key is read in one place, client.py:67, into a header; no log call or print touches it (grep of app/ai, evals/run.py, evals/e2e.py); the key name appears only in messages (run.py:223). pass
- CV identity not sent: request is built from `cv_masked_lines` only (work.py header and contract 4.6), then a last scan blocks on email, phone, id number or link (work.py:89-95): DONE.md step 4. pass
- CV identity not logged: logs hold ids, codes and counts only (service.py:48, work.py:130, budget.py:58, 75). work.py:130 logs schema faults, which can quote an enum value from the reply (calls.py:118); the value is one of a fixed few, not CV text. pass (note)
- `keep.ai_calls.request_text` stores the masked user turn (work.py:141): masked text only, erased with the person (work.py:151, contract 4.6): DONE.md step 17 ("stored AI results are gone"). pass
- Scoring against DONE.md default 36 and 42: matches (see Check 1). pass
- Draft: any_of means "or" (prompt v2): DONE.md default 33 (criterion is one line with kind and tags). pass
- Same CV, same job text: 0 calls (work.py:82, contract 4.6): DONE.md default 5, step 1 and 7. pass
- .agents/docs/ai/ai-contract.md contradicts itself on `title` (line 40 "120 max", line 104 and work.py:176 cut to 80): internal to an agent file, not a source. Reported, not counted.

## Check 4: where sources are silent, the work leaves the feature out

- Embeddings: none in code (grep), tags only: DONE.md default 37. pass
- Batch API for the golden set: estimate only, no batch code: DONE.md default 26. pass
- Golden-set run: `--golden` prints the estimate and nothing is spent (run.py:209): DONE.md default 26. pass
- Judge call exists (`ai_judge`): DONE.md defaults 5 and 41 ask the AI for criteria with no stored fact. pass
- No cross-job "fit to other jobs" code in app/ai: DONE.md default 42 is a later screen. pass
- No AI-written overall score: `band` is code only: DONE.md default 36. pass
- Rate limiter driven by API headers (contract section 6 row 8): not built in code. pass

## Check 5: the core never branches on a client

- grep of app/ai for carbon, silico, ten_, client code or name comparisons: 0 branches. The only hits for `client` are `client_id` as a column, as the argument of `tx(client_id)` (work.py:53-54, 71, 97, 134, 139, 215, 288, 389) and in SQL inserts (scoring.py:194-212, work.py:141-144, 247-259, 360, 427). pass
- Per-client difference is data: the tag list is read from `skill_tags` under the row-level client scope (work.py:tag_list); the list contents are in db/seed/040_skill_tags.sql and evals/tags/extra.json. pass
- evals/ (not the core): run.py:49 maps `bank` to `carbon`, e2e.py:43-45 hard-codes one Carbon Bank job, make-tags.mjs:12-58 builds the two lists. These are test data and tooling, not branching in app/. pass (note)
- Shared share: every line of app/ai is client-agnostic, so the shared share is 100%, 80% or more required. pass

## Check 6: scope matches the slice order (later slice while an earlier one fails: 0)

- The AI part serves slice A only (read, draft, judge, score for steps 1 to 9; STAGES.md line 17). No sharing, link, erase or home page code in app/ai. pass
- Step 8 (AI check page) data: `evals/run.py --store` into `keep.eval_runs` and `runs/latest-mock.json`; the page itself is not in this diff. pass
- Extras in the diff that go past a thin slice: the mock failure modes (slow, down, malformed, refused) and the budget refusal path. They guard must steps 6 and 11 and the mock fail switch (DONE.md line 180). pass

## Fails

1. app/ai/calls.py:18 (`MAX_TOKENS`), work.py:176, 183, 202, 345 (field caps 80, 40, 90, 90), client.py:66 and 71 (timeouts 120 and 45), mock.py:31 (slow 30 s), service.py:90 (`AI_WORKERS` 2): agent-set details with no row in `.agents/decisions.md`. Fix: add one row each (reason, how to undo).
2. app/ai/work.py (the `Stop` codes: ai_reply_malformed, identity_not_hidden, ai_call_blocked, person_erased, no_text_to_read, criteria_already_set, job_not_found, ai_request_refused, ai_unavailable): the list of failure codes the user sees as one plain line is not in `decisions.md`. Fix: log the list as agent-set, or trace each to a source line.
3. app/ai/scoring.py:121-123 (`order_key`): the order inside a band is agent-set (DONE.md leaves it open, security question 9) and not logged. Fix: add a `decisions.md` row.
4. app/ai/work.py:121 (a timed-out real call keeps the worst-case cost as spent): agent-set budget rule, not logged. Fix: add a `decisions.md` row.
5. .agents/checks/ai.md (diff, the 3-letters-or-less case-sensitive tag rule) and app/ai/tags.py: agent-set matching rule, not logged. Fix: add a `decisions.md` row.
6. Note, not a fail: .agents/docs/ai/ai-contract.md line 40 says `title` 120 max, line 104 and work.py:176 cut to 80. Fix: make the contract say 80.
