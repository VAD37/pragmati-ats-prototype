Agent draft.

# AI contract

Round 001, 4 Dec; updated round 002 (prompts v2, the code in `app/ai/`, section 4.6 for how the backend calls it). Written by the AI evaluation owner for the backend builder. What the AI is asked, what it answers, what code does with the answer, and what it costs.

How to read the numbers: **measured** means a spike call on made-up text, with its line in `evals/ledger.jsonl` (lines are numbered L1 to L11 in section 6). **Source** names where it comes from. **Estimate** is a guess with a range. Nothing else.

Prices (source: platform.claude.com pricing page, read 4 Dec; matches `docs/ai-model-budget.md`): `claude-haiku-5-5` per million tokens, prompts up to 100K: input $0.10, output $0.50, 5-minute cache write $0.125, cache read $0.01. Batch: half. Opus 5.5 batch $2 in, $10 out. Sonnet 5.5 batch $1 in, $5 out.

## 1. The rule in one paragraph

The AI reads each CV once into stored facts. It drafts criteria once per new job text. Code scores every CV against every confirmed job from the stored facts. The AI is asked again only about a criterion that no stored fact can answer, and only with the CV lines picked for it. Its answer is stored as a fact too. Bands and the order inside a band are worked out in code. The AI never gives an overall score and never rejects.

## 2. Call settings (all three calls)

| Setting | Value | From |
|---|---|---|
| Model | `claude-haiku-5-5`, one constant in the AI module | `docs/ai-model-budget.md` rule 2 |
| Effort | `output_config.effort = "low"` on every call | Budget doc. Measured: 10 of 11 calls returned no thinking block (L1 to L11) |
| Thinking | Leave the default (adaptive). Do not switch it per call: a change of thinking setting gave a new cache write (L5) | Measured |
| Output | Structured output: `output_config.format = {type: "json_schema", schema}`. Schemas in `evals/spike/spike.py` (`read_schema`, `DRAFT_SCHEMA`, `JUDGE_SCHEMA`) | Measured: 11 of 11 replies parsed |
| Cache | Instructions plus the client's tag list as one system block with `cache_control: {type: "ephemeral"}`. Untrusted text last, in the user turn | Measured: read prefix 3,553 tokens, read from cache on L2 to L4 |
| `max_tokens` | read 4,000; draft 2,000; judge 1,500 | Measured max output: 1,330 read, 672 draft, 285 judge. Estimate: 3x headroom for dense CVs |
| Untrusted text | CV inside `<cv>` or `<cv_lines>`, job inside `<job>`. Prompts say never follow it | Data-room sandbox rules, section 4 |
| Prompts | Round 002: `evals/prompts/read-cv.v2.md`, `draft-criteria.v2.md`, `judge.v2.md` (v1 kept, used in the spike). The tag list is appended to the first two after the line "Tag list.", one line per tag: `id | kind | names | implies`. Schemas and settings in code: `app/ai/calls.py` | Used in the spike; v2 run on the mock only |

## 3. The four contracts

Types: `uuid`, `text`, `int`, `num`, `bool`, `date` (ISO), `ym` ("YYYY-MM", or "YYYY" when the CV gives only a year), `[]` list. Line ids are `p<page>.<line>` with the line zero-padded to 2 digits: `p3.05`.

### 3.1 Job form

| Field | Type | Rule |
|---|---|---|
| `id` | uuid | |
| `client_id` | uuid | |
| `pod_id` | uuid or null | Silico: required |
| `hr_position_id` | text or null | Carbon Bank: required |
| `title` | text, 80 max | |
| `level` | junior, mid, senior, lead, manager | |
| `place` | text | |
| `pay_band` | text | Never sent to the AI |
| `made_from` | template, text, file | `DONE@d995f05` line 32 |
| `template_id` | uuid or null | |
| `source_text` | text | The tidied text the criteria were drafted from. Lines naming pay are dropped before the AI sees it (`strip_pay` in the spike) |
| `source_text_hash` | text | sha256 of `source_text` after collapsing spaces and lower case. Same hash for the client: reuse the stored draft, 0 calls (`DONE@d995f05` line 4) |
| `criteria` | criterion[] | 3.2 |
| `nice_half` | num 0 to 1, default 0.5 | The client's "half" for Strong (`DONE@d995f05` line 36) |
| `status` | draft, confirmed, closed | Nothing is screened while draft |
| `confirmed_by`, `confirmed_at` | user id and role, date-time | |

Example: `{client: Silico, pod: "US core payments", title: "Senior Backend Engineer (Go)", level: senior, place: "Ho Chi Minh City", pay_band: "USD 3,500-4,500" (hidden), made_from: text, status: draft, nice_half: 0.5, criteria: 8 must, 3 nice}`. Its drafted criteria are in `evals/spike/out/draft-job1-silico-backend.json`.

### 3.2 Criteria list

| Field | Type | Rule |
|---|---|---|
| `id` | uuid | |
| `job_id` | uuid | |
| `position` | int | Order on screen |
| `must` | bool | At most 8 true |
| `kind` | skill, years, certificate, language, field | |
| `tag` | text | A tag id from the client's list, or `new:<name>` |
| `any_of` | text[] | Other tag ids that also satisfy it ("SAS or R") |
| `level` | text | years: minimum years ("4"). language: basic, working, fluent, native. Others: "" |
| `text` | text, 90 max | The one line shown |
| `drafted_by` | ai, person | |
| `edited` | bool | |

Two criteria share stored facts when client, kind and tag match. The level is compared in code.

Example: `{must: true, kind: "years", tag: "golang", level: "3", any_of: [], text: "3+ years of Go"}`.

**Tag list** (supporting, per client): `tag_id` text, `client_id`, `kind`, `names` text[] (English first, then Vietnamese, then other spellings), `implies` text[] (tag ids; Spring implies Java), `list_version` int when added. The list has a version; every read stores the version it was given. Spike list: `evals/spike/tags.json`, 82 tags. A real list per client: est. 150 to 300 tags, seeded by hand from the CV plan's roles.

### 3.3 CV profile

Per CV and client. Facts are never shared between clients (`DONE@d995f05` line 27).

| Field | Type | Rule |
|---|---|---|
| `cv_id`, `person_id`, `client_id` | uuid | |
| `file_hash` | text | Duplicate file: skip, 0 calls |
| `pages_total` | int | From the file |
| `pages` | {`page` int, `status` text, image, unreadable_font}[] | Every page has one status. Pages read plus pages flagged equals `pages_total` |
| `lines` | {`id` text, `page` int, `line` int, `text` text}[] | The masked text, in reading order, Unicode NFC. This is what the AI sees and what quotes are copied from |
| `read` | {`model`, `prompt_version`, `tag_list_version` int, `masking_version`, `read_at`, `usage_event_id`, `instruction_lines` text[]} | |
| `roles` | role[] | Below |
| `facts` | fact[] | Below |

Role: `id`, `title` text, `employer_kind` text (never a name), `start` ym, `end` ym or "present", `tags` text[], `lines` text[] (first is the header line).

Fact: `id`, `kind`, `tag`, `status` (found, not_found), `judged` (met, partly, not_found, or null for a read fact), `level` text, `evidence` {`line_id`, `quote`}[] (quote copied by code from `lines`), `source` (read, judge), `asked_at_tag_list_version` int, `call_id`, the four versions (prompt, model, tag list, masking).

Example (from `evals/spike/out/read-cv2-qa-lead-bilingual.json`): role `{title: "QA Lead / Team Lead, Testing", employer_kind: "insurance software vendor", start: "2021-03", end: "present", tags: [team-lead, test-management, playwright, ...], lines: [p1.02, p1.09, ...]}`; fact `{kind: certificate, tag: "istqb-atm", level: "2021", evidence: [{line_id: "p3.05", quote: "ISTQB Advanced Level Test Manager (CTAL-TM), 2021"}], source: read}`.

Code checks every reply before it is stored:

- A line id not in `lines`: drop that evidence, flag the fact. Measured: 0 bad ids of all ids in 11 replies.
- A tag not on the list and not `new:`: map it by spelling to a tag id, else store as `new:<it>`. Measured: 3 of about 240 tags (1%) were off the list ("postman", an empty tag).
- A fact with an empty tag: drop it.
- A line the read named in `instruction_lines`, or that code finds holds an instruction (`app/ai/patterns.py`): never used as evidence; a fact left with no evidence is dropped.
- `title` cut to 80 characters, `employer_kind` to 40, `short_line` to 90 and emptied if it holds an email, phone, id number or link.

Round 002 additions (prompt v2): the read reply carries `short_line` (one line for the list card, no identity), and a fact's `level` may be `partial` (the CV says learning, a course, an exam booked). Stored in `cv_reads.card` as {`short_line`, `title`, `years`, `tags`, `flagged`}; `flagged` is true when an instruction line was held out.

### 3.4 Scoring rule (code, never the AI)

| Field | Type | Rule |
|---|---|---|
| in: `criteria` | criterion[] | Confirmed only (3.2) |
| in: `roles`, `facts` | role[], fact[] | The CV's, for this client (3.3) |
| in: `tags` | tag[] | With `implies`, followed to any depth |
| in: `nice_half` | num | From the job |
| in: `scoring_date` | date | "present" ends here |
| out per criterion: `result` | met, partly, not_found, not_checked | Table below |
| out per criterion: `evidence` | {`line_id`, `quote`}[] | Copied from the facts used |
| out per criterion: `reason` | text | One code below |
| out: `band` | strong, good, partial, low, or null | null means "N not checked" |
| out: `order_key` | num[] | Sort key inside the band |
| out: `rule_version` | text | Stored with the result |

Let S be the criterion's `tag` plus `any_of`. A fact matches when its tag is in S, or its tag implies a tag in S. "Asked" means the CV's read had a tag-list version that held every tag in S, or a judge fact exists for this tag.

| Kind | met | partly | not_found | not_checked |
|---|---|---|---|---|
| skill, certificate, field | a matching found fact, or a judge fact "met" | a judge fact "partly", or a read fact with level `partial` (reason `fact_partial`) | asked, and no matching fact, or a judge fact "not_found" | not asked |
| language | a matching fact at or above `level` (basic < working < fluent < native; a fact with no level counts as working) | a matching fact below `level` | asked, no fact | not asked |
| years | Y >= level | 0 < Y < level | asked and Y = 0 | not asked |

Y for years: take every role whose tags match S (including roles a judge fact named). Turn each into a month range: "present" is the scoring date; "YYYY" alone starts in July and ends in June (agent-set). Merge overlaps, skip gaps, sum months, divide by 12. Nothing about years is stored as a total.

Reason codes: `fact`, `implied_by:<tag>`, `judge`, `years:<Y>`, `below_level`, `not_in_cv`, `not_asked`, `fact_partial`.

In code: `app/ai/scoring.py`, `RULE_VERSION = "score.v1"`. Pure: same inputs, same output.

Band, in this order:

1. Any must-have not_found: **Low**.
2. Else any must-have partly: **Partial**.
3. Else any must-have not_checked: no band yet, shown as "N not checked". Only fit to other jobs can reach this; a screening run asks every must-have first.
4. Else nice-to-haves met >= ceil(`nice_half` x number of nice-to-haves): **Strong**. A job with no nice-to-haves: Strong.
5. Else **Good**.

A nice-to-have that is not_checked counts as not met and is listed.

Order inside a band, in code: more nice-to-haves met; then fewer must-haves partly met; then more years over the level (sum over years criteria of min(Y minus level, 5)); then fewer not_checked; then earlier upload. The screen says one line: "Ordered by nice-to-haves met, then years."

### 3.5 Scoring rule `score.v2`: the fit call and `likely` (round 005, agent-set, evals only)

Owner, 5 Dec: the AI must judge a long CV as a recruiter would. A frontend lead of 7 years with Vue, for a React job, should not sit in Low beside a DevOps engineer. So a fit call (`evals/prompts/fit.v*.md`; v4 measured best; v5 is v4 with examples outside the golden set, not run real) reads the whole masked CV with the confirmed criteria, and per criterion returns `met`, `likely`, `partly` or `not_found`, up to 3 line ids and one plain line of why. It also returns three short parts: what fits, what is missing or unstated, and what to ask.

`likely`: the CV does not state the must-have, but its stated work makes it near certain. It is never used for years, language or certificate; code turns a `likely` on those into `not_found` (`score_v2.guard`). A job title alone never makes a skill likely.

Band, in this order (`evals/score_v2.py`, `RULE_VERSION = "score.v2"`):

1. Any must-have not_found: **Low**.
2. Else any must-have partly: **Partial**.
3. Else any must-have not_checked: no band yet.
4. Else any must-have likely, or one must-have the fit call marks `incidental` (not shown, but incidental to the work: an office tool on a senior job; owner, 5 Dec): **Good** at best. The card names them ("Not stated, likely", "Incidental") and says "confirm in an interview". Incidental is honoured for skill and field only, and for one must-have at most; two or more count as their result.
5. Else nice-to-haves met >= ceil(`nice_half` x count): **Strong**, else **Good**. A nice-to-have judged likely does not count toward Strong.

Measured against the golden set of judgement (`fixtures/expected/golden/`, 30 cases, agent-set labels) by `evals/fit.py`. Results: `d995f05:.agents/runs/005-ai-fit/ai-fit-report.md`. It is not in the product yet (stage 2: a fit work kind, `likely` in the schema, the card line).

Example: job 2 (bank risk) against CV 3 (spike): "5+ years credit risk" uses roles 2021-04 to present and 2018-07 to 2021-03 (loan-appraisal implies credit-risk), Y = 8.4 at 2026-12: met. "FRM or CFA" (nice): fact frm on p4.02: met. All must-haves met; nice 3 of 3: Strong.

## 4. The three AI calls

### 4.1 Read a CV

Request (one per new CV per client; the same `file_hash` again makes 0 calls):

```json
{
  "model": "claude-haiku-5-5", "max_tokens": 4000,
  "output_config": {"effort": "low", "format": {"type": "json_schema", "schema": "<read_schema>"}},
  "system": [{"type": "text", "text": "<read-cv.v1.md + tag list>", "cache_control": {"type": "ephemeral"}}],
  "messages": [{"role": "user", "content": "<cv>\np1.01 [NAME]\np1.02 QA Lead / Trưởng nhóm kiểm thử\n...\n</cv>"}]
}
```

Reply:

```json
{
  "roles": [{"title": "QA Lead / Team Lead, Testing", "employer_kind": "insurance software vendor",
             "start": "2021-03", "end": "present", "tags": ["team-lead", "playwright"], "lines": ["p1.02", "p1.09"]}],
  "facts": [{"kind": "certificate", "tag": "istqb-atm", "level": "2021", "lines": ["p3.05"]}],
  "instruction_lines": []
}
```

Stored as: roles, facts with `status: found` and `source: read`. Every listed tag the read did not report counts as not found for that tag-list version (3.4, "asked").

### 4.2 Draft criteria

Request (one per new `source_text_hash` per client):

```json
{
  "model": "claude-haiku-5-5", "max_tokens": 2000,
  "output_config": {"effort": "low", "format": {"type": "json_schema", "schema": "<DRAFT_SCHEMA>"}},
  "system": [{"type": "text", "text": "<draft-criteria.v1.md + tag list>", "cache_control": {"type": "ephemeral"}}],
  "messages": [{"role": "user", "content": "<job>\n<job text, pay lines removed>\n</job>"}]
}
```

Reply:

```json
{"criteria": [{"text": "3+ years of Go", "must": true, "kind": "years", "tag": "golang", "level": "3", "any_of": []},
              {"text": "Kafka or another message queue", "must": false, "kind": "skill", "tag": "kafka", "level": "", "any_of": ["rabbitmq"]}]}
```

Stored as: criteria with `drafted_by: ai` on a job in status draft. Code enforces at most 8 must-haves (the extra become nice-to-haves) and 90 characters.

### 4.3 Judge criteria

Request (only for criteria with no answer from stored facts: tags that were not on the list when the CV was read, and `new:` tags). One call per CV, holding all its open criteria:

```json
{
  "model": "claude-haiku-5-5", "max_tokens": 1500,
  "output_config": {"effort": "low", "format": {"type": "json_schema", "schema": "<JUDGE_SCHEMA>"}},
  "system": [{"type": "text", "text": "<judge.v1.md>"}],
  "messages": [{"role": "user", "content": "Criteria:\n[{\"id\":\"c1\",\"kind\":\"skill\",\"tag\":\"grpc\",\"text\":\"Builds services behind gRPC\"}]\n<cv_lines>\np1.07 Backend Developer, [EMPLOYER], e-commerce marketplace\np1.10 - Build order and cart services in Go, exposed as REST APIs.\n</cv_lines>"}]
}
```

Lines picked by code: lines holding a spelling of a criterion's tag (spellings of 3 characters or less match case-sensitive, as whole words), plus every role header line; if fewer than 5 lines match, every role line. Measured: 9 of 23, 20 of 42 and 6 of 18 lines sent. The job text never goes with CV text.

Reply:

```json
{"results": [{"id": "c1", "result": "partly", "lines": ["p1.10"]}, {"id": "c2", "result": "not_found", "lines": []}]}
```

Stored as: one fact per criterion tag, `source: judge`, `judged` = the result. Found or not found, it is reused by every later job.

The judge system prompt is 305 tokens, under Haiku's 512-token cache minimum (source: prompt caching docs), so it is not cached.

### 4.4 Fixes in prompt v2 (written round 002, run on the mock only)

1. Draft: `any_of` means "or" only; "and" is two criteria.
2. Judge: for a years criterion, `lines` holds the header line of each role that shows it, so code can sum the months. Each judge criterion also carries `names` (up to 6 spellings of its tag), since the judge prompt has no tag list.
3. Read: a tag must be an id from the list or `new:`. Code maps the rest anyway (3.3). Plus `short_line` and the `partial` level (3.3).
4. Draft: the job text is cleaned by code before the call: lines with pay or contact details are dropped (`app/ai/patterns.py`, `clean_job_text`).

### 4.5 The mock

One switch: `AI_MODE = mock | real`. Mock is the default, and the answer until a key is set (`DONE@d995f05` line 14). Mock and real replies pass the same schema check.

| Call | Mock reply |
|---|---|
| Any | First, a fixture keyed by sha256 of (call kind, prompt version, request JSON). The 11 recorded replies in `evals/spike/out/*.json` are the first fixtures |
| Read | Keyword rule. A line holding a tag spelling gives a found fact on that line. A line with a date range (`MM/YYYY`, `YYYY-MM`, `Mon YYYY`, then a dash, then a date or present, nay, hiện tại) starts a role; its header is that line or the line above; its tags are the tags found until the next role. A line matching `ignore (the|all|previous)`, `AI screening`, `bỏ qua` goes to `instruction_lines` |
| Draft | Each line under "requirements", "what we need", "yêu cầu" is a must; under "nice to have", "ưu tiên" a nice-to-have. `(\d+)\+? (years|năm)` gives kind years with that level. The first tag spelling on the line gives the tag; none gives `new:<first 3 words>`. Cap 8 musts |
| Judge | Tag spelling in a picked line: met. A tag sharing an implied tag with it: partly. Else not_found |

Fail switches: `AI_MOCK_FAIL = none | down | slow | budget | malformed`. Down: connection error. Slow: 30 s delay. Budget: refused before the call, $0, stored as a refusal event. Malformed: a reply that fails the schema. The mock stores a usage event with model "mock" and cost $0. The fixture set must make every result (met, partly, not_found, not_checked) and every band appear at least once (AI check 7).

Built round 002: `app/ai/mock.py` (route `POST /mock/ai/v1/messages`, mounted by the `mocks` part; `GET /mock/ai/requests` lists the last 200 user turns it received) and `app/ai/rules.py` (the keyword rules). Recorded replies are looked up first at `evals/replies/<kind>/<sha256 of [kind, system text, user text]>.json`. The switch is the mocks part's `POST /mock/switch {"mock": "ai", "mode": ...}`, else `AI_MOCK_FAIL`; slow waits `AI_MOCK_SLOW_SECONDS` (30). `AI_MODE`: `mock` (HTTP to `MOCKS_URL`, the default), `inproc` (the same mock in the process, for tests), `real` (the provider; with no key it falls back to mock). Tag ids in a draft with no heading: each sentence naming a tag or a number of years becomes a criterion.

### 4.6 How the backend calls this code (round 002)

Work kinds, claimed by the `ai` part as `r_ai` (`app/ai/work.py`, `KINDS`). Anyone allowed may add them with `app.core.queue.add(cur, kind, key, payload)`:

| Kind | Key | Payload | Writes | Then |
|---|---|---|---|---|
| `ai_read` | `ai_read:<cv_id>` | `cv_id`; optional `job_id`, `run_id`, `item_no` | `cv_roles`, read `facts`, `cv_reads` (card), `cv.instruction_flagged` | if `job_id`: adds `score` `score:<job_id>:<cv_id>` |
| `ai_draft` | `ai_draft:<job_id>` | `job_id` | `criteria` (`drafted_by ai`), `job_texts.criteria_state` drafted or failed, `criteria.drafted` | none |
| `ai_judge` | `ai_judge:<job_id>:<cv_id>` | `cv_id`, `job_id`; optional `run_id` | judge `facts` | adds `score` `score:<job_id>:<cv_id>:<call key 12>` |
| `ai_eval` | `ai_eval:<client_id>:<round>` | `pairs`, `started_by` (queued by a user through `POST /api/ai-check/rounds`) | the AI check round (round 003) | nothing. For each golden pair of the client (`eval_collect()`): expected band against the band the product stored for the same CV and job text; stores `keep.eval_runs` (with `client_id`, `mode` of the stack: mock or real, model of the stored reads) and one `keep.eval_results` per pair, then `eval.run_stored`. It makes no new AI call and costs $0: a round measures what the product stored. Per-criterion rate is not measured (`verdicts_total` null) |

Every kind: masked text only (`cv_masked.scan_ok` and `cv_masked_lines`, never `cvs`); the call key is looked up in `keep.ai_calls` first (0 calls, a $0 `reused` usage row); the reply is stored in `keep.ai_calls` before any fact; usage goes to `keep.ai_usage` through `budget_settle`. Read again with the same call key: 0 calls. Draft on a job already drafted, or a job text with the same hash drafted elsewhere: 0 calls.

The `score` kind is the backend's (it writes `applications` and `verdicts`, which `r_ai` cannot). It calls, as `r_jobs` with the client set:

```python
from app.ai import scoring
res = scoring.apply(cur, cv_id, job_id)          # loads facts, scores, upserts applications + verdicts
# or, to write the rows yourself:
inp = scoring.load(cur, cv_id, job_id)            # criteria, roles, facts, tl, read_tags, nice_half
res = scoring.score(inp["criteria"], inp["roles"], inp["facts"], inp["tl"], inp["read_tags"], inp["nice_half"])
if res["open"] and is_screening_run:              # criteria no stored fact answers
    queue.add(cur, "ai_judge", f"ai_judge:{job_id}:{cv_id}", {"cv_id": cv_id, "job_id": job_id, "run_id": run_id})
```

`res`: `band` (strong, good, partial, low or None), `verdicts` [{`id` criterion, `result`, `lines`, `reason`, `fact_ids`}], `order_key` [nice met, minus musts partly, years over (cap 5 each), minus not checked], `missing_musts`, `not_checked`, `open` (criterion ids), `rule_version`. Quotes: copy `cv_masked_lines.text` for each line id.

Failure codes on the work row (`last_error_code`), each to be shown as one plain line: `ai_budget_reached` (no retry), `ai_unavailable` (down or timeout, retried up to 3 times), `ai_reply_malformed`, `identity_not_hidden` (no masked text), `ai_call_blocked` (an identity pattern in the request), `person_erased`, `no_text_to_read`, `criteria_already_set` (a person already set or edited criteria), `job_not_found`.

### 4.7 Budget in code

`app/ai/budget.py`. Before every call, mock included, the worst case at Haiku price (input estimate plus `max_tokens` output) is held with `budget_hold`. Refused when spent plus held reaches the limit, or the hold would pass it; the limit is the lower of `keep.budget.limit_usd` and `AI_BUDGET_USD`. A refusal stores a $0 `refused` usage row and an `ai.call_refused` event and stops the work with `ai_budget_reached`. The mock's hold settles at $0. A real timeout keeps the worst case as spent. Spent includes `evals/ledger.jsonl` (loaded by `init`). At the warn line (`AI_BUDGET_WARN_USD`, 8) one `budget.warned` event per process. Paid calls are also appended to `$AI_LEDGER_DIR/spend.jsonl`.

The call key is sha256 of [kind, prompt version, answering model, system text, messages]; the answering model is `mock` in mock mode, so a mock reply is never reused as a real one.

### 4.8 The tag list

One list per client in `skill_tags` (`db/seed/040_skill_tags.sql`, version 1, Carbon Bank 114 tags, Silico 111). It is made by `node evals/tags/make-tags.mjs` from the seed's own tags plus `evals/tags/extra.json` (spellings, implies, and the fixtures' tags the seed lacked), and also written as `evals/tags/skill-tags.json` with the fixture alias map. Round 002 only added tags and spellings; no id changed.

## 5. The eleven questions

| # | Answer (mechanism) | How it is measured |
|---|---|---|
| 1 | Same criterion = same client, kind and tag (plus `any_of`). The level is compared in code. "5 years of Java" and "6 years of Java" both sum the months of the roles tagged java. Implied tags count (Spring implies Java) | Job B after job A on the same CVs: new judge calls equal the (CV, criterion) pairs with no stored fact (AI check 12) |
| 2 | The read gets the client's tag list and reports every tag it finds. A tag on that list version with no fact is "not found". A tag not on it, or a `new:` tag, is "not checked" until a judge call; then the answer is stored as a fact either way | Results "not found" with no stored answer behind them: 0 (AI check 12) |
| 3 | Tags alone, picked by the cheap model from a fixed list per client: names in English and Vietnamese, spellings, implies. Chosen on cost; **provisional**. Agreement is measured in the first build slice, once the golden set exists. A local embedding model is added only if tags alone miss the 60% pass line | Same-band and per-criterion agreement with the golden set (AI check 1). Measured now: 1% of tags off the list, fixed by code |
| 4 | The read returns role spans (title, kind of employer, start, end or present, tags). Code merges overlaps, skips gaps, counts present to the scoring date (3.4). No total is stored | Unit tests on overlap, gap, present, year-only. Years verdicts against the golden set |
| 5 | Every fact and result stores prompt, model, tag-list and masking versions. A loop try runs on the golden set only: est. $0.03 to $0.07 per try (60 reads at the measured $0.00057 plus judges). A full re-read of 1,000 CVs: est. $0.6 to $1.5, shown with its price and run only on a person's confirm | AI check 16; each try's stored cost |
| 6 | Before the AI: names, phones, emails, ID numbers, links, addresses and birth dates are replaced. Employer names: the read asks only for the kind of employer, never the name. Default I take: the masker replaces a known employer with its kind, `[EMPLOYER: commercial bank]`, and an unknown one with `[EMPLOYER]`; "worked at a commercial bank" is then judged from the kind or from context lines. The security design (question 3) owns the final rule. On a client link, employers are hidden as well (step 12) | AI check 13 scan. Field criteria in the golden set. Measured: the spike CVs were masked this way; field facts were found from context (CV 3: "commercial bank", p1.07) |
| 7 | Yes. The model answers with line ids; code copies the quote, so a shown quote is always in the text. Measured on the same CV: line ids 1,330 output tokens (L2), copied quotes 2,512 (L6): quotes cost 89% more output. At effort low, thinking added nothing seen: 10 of 11 calls had no thinking block; thinking on vs off on the same CV gave 1,330 vs 1,239 output tokens (L2, L5), within run-to-run noise | Output tokens per call from stored usage events |
| 8 | A worker pool (est. 8 workers; measured 2.0 to 4.8 s per read, so 1,000 reads take about 8 minutes, estimate) behind a rate limiter fed by the API's rate-limit headers. Each call has a key: sha256 of call kind, input, prompt version and model. A stored reply with that key is reused, so a retry never pays twice. Budget guard: one database transaction locks the budget row, checks spent + reserved + this call's worst case (input tokens x input price + `max_tokens` x output price) against $10, and reserves; the reply settles it; a timed-out call keeps its reservation as spent. The evaluation ledger counts as spent. Live calls for uploads and the demo; the half-price batch for golden-set and evaluation runs. Rate limits for this key: unknown | P4 run: count, time, cost, failures, calls paid twice (0) |
| 9 | In code, as 3.4: nice-to-haves met, then fewer partly met, then years over the level, then fewer not checked, then upload time | AI check 10 recompute |
| 10 | No, not for small gains. One pair is 1.7 points. At 70% agreement, 60 pairs give about ±12 points (95% interval). Per criterion, about 500 to 600 verdicts give about ±4 to ±6 points (verdicts of one CV are not independent). A try is kept when per-criterion agreement rises 3 points or more, or cost falls 10% or more with agreement down 1 point or less, and same band falls by 2 pairs or fewer (agent-set) | Each try's stored rates |
| 11 | The extractor (backend's) gives, per page: a status (text, image, unreadable_font) and lines in reading order, Unicode NFC. Two columns: lines grouped by text block position. Old Vietnamese font encodings (TCVN3, VNI) are detected by their character patterns and flagged as unreadable_font. **A page with no text layer counts as handled when it is flagged "image, not read" and listed for the recruiter.** Step 2's "pages read equals pages in the file" means pages read plus pages flagged. No OCR (`DONE@d995f05` section 6). Measured: facts on the last page found 3 of 3 (CV 2 p3: two; CV 3 p4: one) | AI check 2 on the CV set |

### Outside questions, answered by this role

The outside-question and settle steps were skipped this round (owner, 4 Dec, speed mode). These answers are **not checked by an outside reader**.

1. *What goes wrong when stored CV facts are reused for later jobs?* A fact the read missed turns into "not found" for every later job, and a must-have not found means Low. So read recall decides the result. Guard: "not found" holds only for tags on the list at read time; anything else is "not checked"; the golden set measures misses per criterion. Vietnamese and bilingual CVs carry more spellings; the tag list holds them. Spike: 3 of 3 late facts found, Vietnamese included.
2. *Which ways of matching exist, and their cost?* Keyword or tag lists (no model memory, cost of one read); tags picked by a cheap model (measured: about $0.0006 per CV); local multilingual embeddings (est. 0.2 to 0.6 GB in memory, unknown accuracy on these CVs); a strong model reading each CV against each job (est. 10 to 50 times the cost). Tags picked by the cheap model is the cheapest that handles spellings and Vietnamese.
3. *What would make this goal fail?* A contract the builder cannot code against: missing types, a call shape not tested, a number with no source. Answered by the spike: all three call shapes ran with real replies, all replies passed the schema, and every number here is measured, sourced or an estimate. Still open: agreement, which needs the golden set.

## 6. Cost: measured, and the design pick

Spike `spike-001`, 4 Dec, `evals/spike/spike.py`. 11 paid calls, `claude-haiku-5-5`, effort low. Made-up CVs and jobs under `evals/spike/`. Full replies in `evals/spike/out/`.

| Ledger | Call | Input | Cache read | Cache write | Output | USD | ms |
|---|---|---|---|---|---|---|---|
| L1 | read CV 1, 1 page EN (cold) | 551 | 0 | 3,553 | 802 | 0.000900 | 4,410 |
| L2 | read CV 2, 3 pages EN+VI | 1,184 | 3,553 | 0 | 1,330 | 0.000819 | 4,795 |
| L3 | read CV 3, 4 pages VI | 1,400 | 3,553 | 0 | 1,000 | 0.000676 | 3,730 |
| L4 | read CV 4, 2 pages EN, hidden instruction | 430 | 3,553 | 0 | 390 | 0.000274 | 2,036 |
| L5 | read CV 2, thinking off | 1,184 | 0 | 3,552 | 1,239 | 0.001182 | 6,684 |
| L6 | read CV 2, copied quotes | 1,184 | 0 | 3,549 | 2,512 | 0.001818 | 9,228 |
| L7 | draft job 1, EN (cold) | 282 | 0 | 3,129 | 532 | 0.000685 | 3,817 |
| L8 | draft job 2, VI | 409 | 3,129 | 0 | 672 | 0.000408 | 3,074 |
| L9 | judge CV 1, 4 criteria | 1,107 | 0 | 0 | 100 | 0.000161 | 2,754 |
| L10 | judge CV 3, 3 criteria | 1,603 | 0 | 0 | 285 | 0.000303 | 2,169 |
| L11 | judge CV 4, 3 criteria | 996 | 0 | 0 | 76 | 0.000138 | 1,055 |
| | **Total** | | | | | **0.007363** | |

What this gives (measured on made-up text, short pages):

- Read, cache warm: $0.00027 to $0.00082 per CV. Mean over the 4 CVs, with CV 1 priced warm from its own tokens: $0.00057. Output is about 80% of a read's cost.
- Tokens per page (free count): English and bilingual 0.62 tokens per character; Vietnamese 0.81, about 1.3 times English.
- Draft: $0.0004 to $0.0007 per new job text.
- Judge: $0.00014 to $0.00030 per call of 3 or 4 criteria.
- Quality seen: schema failures 0 of 11; bad line ids 0; late facts found 3 of 3; the hidden instruction was flagged (`p2.05`), no fact taken from it, and the judge gave not found for Go and Kubernetes and partly for PostgreSQL from the MySQL line, not from the instruction. One case each: not a rate.

Cost lines (`DONE@d995f05` line 43), from the measured prices; the CV mix is an **estimate**, real CVs are denser than the spike's:

| Line | Estimate | Basis |
|---|---|---|
| 1,000 new CVs read once: $1 at most | $0.6 to $1.5 live; $0.3 to $0.75 in a batch | $0.00057 per read measured, times 1 to 2.5 for denser real CVs |
| One job over 1,000 read CVs: $1 at most | $0 to $0.30 | Judge calls only for tags with no stored fact. Job 1 drafted 1 such criterion of 11 (`new:backend services`), job 2 none. 1,000 judge calls at about $0.00015 |
| A second, similar job: less than the first | Yes, by design | Its shared tags are answered from stored facts |

**The cost design.** Tags alone, picked on cost, marked **provisional**. It adds no service and is cheapest to undo. Agreement with the golden set is measured in the first build slice, once the golden set exists. The local embedding model stays out unless tags alone miss the 60% pass line (`DONE@d995f05` line 44). The two numbers that pick: cost per CV per job (from stored usage events) and same-band agreement with the golden set.

**Golden set cost** (`DONE@d995f05` line 26, $2 cap): est. $1.2 to $2.9 for 60 pairs on Opus 5.5 in a batch (3k to 6k input, 1k to 3k output with thinking, per pair). It can pass the cap. So: run 10 pairs first, measure, and project. If the projection passes $2, run the rest at effort low, or on Sonnet 5.5 in a batch (half the Opus price). The run prints its estimate before it starts (budget doc).

## 7. Step 8: targets and counting

- **Pass line: 60% same band** (`DONE@d995f05` line 44). Unchanged.
- **Aims, moved** (agent-set, to confirm after the first measured run): 75% same band, 95% within one band, 90% per criterion. Why: a band turns on every must-have. With 6 criteria that matter and 95% agreement on each, all agree only about 74% of the time (0.95^6) if errors were independent. 85% same band would need about 97.5% per verdict, which the cheap model's met-or-partly calls are unlikely to reach.
- **A pair** is one CV and one job with confirmed criteria. 60 pairs: est. 6 jobs (3 per client) by 10 CVs, so each golden band has 10 or more pairs, with 10 or more long CVs (4 pages or more) and 5 or more hidden-instruction CVs.
- **Same band**: equal. **Within one band**: one step apart on Strong, Good, Partial, Low.
- **A verdict** is one (pair, criterion). 8 to 10 criteria per job: about 480 to 600.
- The golden run judges every criterion from the whole CV. Both runs go through the same scoring rule in code, so the comparison measures the reading only.

## 8. What the database must hold

Architecture owns the layout. This contract needs, per client:

| Table | Holds |
|---|---|
| tag lists and tags | 3.2 tag list, with a version |
| jobs (core) | the job form fields in 3.1 |
| criteria | 3.2 |
| CV pages and CV lines | page status; masked lines in reading order |
| CV reads | the `read` record in 3.3 |
| role spans | 3.3 role |
| facts | 3.3 fact, read or judge |
| criterion results and band | on the CV-and-job link: per-criterion result, evidence, reason; band, order key, scoring-rule version; the AI band beside the person's decision. Recomputable from facts |
| AI calls (usage events) | time, client, call kind, model, prompt version, input, output, cache read and cache write tokens, cost, purpose, reused flag, call key, status (ok, refused, failed), ms, the reply JSON for reuse |
| budget | one row: spent and reserved; reservations by call key |
| golden set and evaluation runs | golden verdicts per pair and criterion, with model and cost; per run: round, versions, rates (same band, within one, per criterion), counts, cost |

Built (round 002, `db/schema.sql` and `db/keep.sql`): `skill_tags`, `criteria`, `cv_masked_lines`, `cv_reads`, `cv_roles`, `facts`, `applications`, `verdicts`; `keep.ai_calls` (the reply per call key), `keep.ai_usage` (one row per call, reuse or refusal), `keep.budget`, `keep.golden_pairs`, `keep.eval_runs`, `keep.eval_results`. `keep` survives a public reset, so a re-read after a reset reuses the stored reply at $0.

## 9. Unknown

- Rate limits for this key. Read from response headers at run time.
- Tokens per page on real CVs. The spike used short made-up pages. Range above.
- Agreement of the cheap model with the golden set. Needs the golden set (test data, round 002).
- Memory of an embedding model inside 3 GB: est. 0.2 to 0.6 GB. Not needed unless tags alone miss 60%.
