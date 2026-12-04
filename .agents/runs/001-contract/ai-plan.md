# Plan: AI evaluation, round 001

Plan step, 4 Dec. No AI calls made. Numbers marked "est." are estimates from the price table in `docs/ai-model-budget.md` ($0.10 in, $0.50 out per million tokens on `claude-haiku-5-5`; Opus 5.5 $4 / $20, half in a batch). The build step checks that table against the live pricing page first.

## Do my checks still fit?

No. They were written at round 0 and named no must step. Since then: `DONE.md` fourth version (23 must steps, renumbered); reuse by fact and criterion, not by job (lines 41 to 43); fit to other jobs with no AI call (line 42); the golden set as proof (line 26); data-room AI numbers reference only (line 31); 60% tolerance on data sets (line 44); the evaluation ledger counts as money spent (brief). Rewritten in `checks/ai.md`. Every check now ends with "Guards:" and its must step ids.

| # | Old | New | Cause |
|---|---|---|---|
| 1 | 60% same band, aims 85% and 97% | Same, plus agreement per criterion (about 600 verdicts); data-room cases reference only. Guards 8 | Lines 26, 31, 44 |
| 2 | Long CVs read in full; late fact found: all | Every page with text read in order; two columns and Vietnamese accents kept; image pages flagged; planted late facts 60% over the set, the demo CV always. Guards 2, 5 | Question 11; line 44; section 6 (no image reading) |
| 3 | Claim, page, what is missing | Per criterion: result (met, partly met, not found, not checked), page, quoted line; a shown quote is always in the stored text. Guards 5 | Lines 2, 36, 42; step 5 |
| 4 | Cost measured; filter and repeat make 0 calls | Cost measured and inside the cost lines ($1 per 1,000 reads; $1 per job over 1,000 read CVs; second job cheaper). The zero-call part moved to 11. Guards 6, P4 | Line 43 |
| 5 | AI only suggests | Adds: nothing screened before the criteria are confirmed; AI value and person's value both kept. Guards 1, 9, 16 | Step 1; line 2 |
| 6 | AI down: carry on by hand | Adds the budget-reached path, refused at $0. Guards 6 | Step 6; budget rules |
| 7 | Mock answers from the 30 test cases | Three calls, one schema each; mock from fixtures plus a keyword rule, gives every result and band. Guards 1, 5, P4 | Line 31 |
| 8 | Haiku only; under $10 | Adds one usage event per call with set fields, and the evaluation ledger inside the $10. Guards 6, P2 | Brief; budget rules |
| 9 | Fit call carries criteria and matching profile parts | Judge call carries only criteria with no stored fact and the CV lines picked for them. Guards 5, 6 | Line 41 |
| 10 | Band in code | Adds the order inside a band; no overall AI score. Guards 5, 7 | Question 9 |
| 11 to 16 | none | 11 repeat work makes 0 calls (1, 3, 7). 12 fact reuse; "not checked" never shown as "not found" (5). 13 nothing personal, no notes or pay band reach the AI (4, 10, 12). 14 hidden instruction keeps the golden band (8). 15 drafted criteria fit the form (1). 16 every stored result names its versions (8) | Lines 33, 41, 42; steps 4, 8, 10, 12; question 5 |

Check shifts go into my report at the build step; the orchestrator copies them to `decisions.md` (`plan.md`, hand-off 2).

On paper at the build step: 3, 5, 9, 10, 12, 15 and 16 can pass on paper (the contract fixes each). 4 can be partly measured by the spike. 1, 2, 6, 7, 8, 11, 13, 14 wait for code or the golden set.

## What I will change

- `.agents/docs/ai/CLAUDE.md`: index, first line `Agent draft.` Serves AI check 7.
- `.agents/docs/ai/ai-contract.md`: the eleven answers, four contracts, three call shapes and the mock, the cost design, the step 8 targets, the spike's numbers. Serves AI checks 1 to 16.
- `evals/CLAUDE.md`, `evals/spike/` (script, made-up CV and job texts), `evals/ledger.jsonl`. Serves AI checks 4 and 8.
- `.agents/runs/001-contract/ai-report.md`: decisions, check shifts, `DONE.md` lines to change, needs from other roles, spend.

### The eleven questions: my leaning

| # | Question | Leaning (mechanism) | How it is measured |
|---|---|---|---|
| 1 | Same criterion | A criterion is (kind, tag, level). Two criteria share a stored fact when kind and tag match; level is compared in code. "5 years of Java" and "6 years of Java" both read the role spans tagged `java`. A tag's "implies" list counts too (Spring Boot implies Java) | Job B after job A on the same CVs: new judge calls equal pairs with no stored fact (check 12) |
| 2 | Not in the CV vs never asked | The read call gets the client's tag list and is told to report every tag it finds. A tag that was in that list version and has no fact is stored as "not found". A tag not in that version, or a criterion of a kind not read, is "not checked" until a judge call asks it; the answer is stored as a fact, found or not found | Results labelled "not found" with no stored answer: 0 (check 12) |
| 3 | The tag list | One list per client: tag id, kind, English name, Vietnamese names, other spellings, implies. Seeded by hand from the roles in the CV plan (about 150 to 300 tags, est.). The cheap model picks tags from the list; a skill not on it comes back as a new tag text for a person to add. A small local embedding model is the challenger, measured in the loop, not built now | Agreement with the golden set, tags alone vs tags plus embeddings (check 1); memory of the model in the 3 GB |
| 4 | Years | The read call returns role spans: title, kind of employer, start and end as year-month or "present", tags. Code merges overlapping spans per tag, sums months, counts "present" to the scoring date, skips gaps. Year with no month: counted from mid-year (agent-set). Nothing about years is stored as a total, so a profile never goes stale | Unit tests on overlap, gap, present, year-only. On the golden set: years verdicts agreeing with the golden verdict |
| 5 | Versions and re-run cost | Every stored fact and result names prompt version, model, tag-list version, masking version. The loop runs on the golden set only: about $0.05 a try, est. A full re-read of 1,000 CVs is about $0.8, est., shown with its price and run only on a person's confirm | Check 16; each loop try's stored cost |
| 6 | Two levels of hiding | Before the AI: identity hidden (names, phones, emails, ID numbers, links, addresses, birth dates). Employer names are not on the data room's pre-AI list (5.4, section 3), so they reach the AI and "worked at a commercial bank" can be judged; the fact stores the kind of employer, not its name. On a client link, employers are hidden too (step 12). The security design decides; I need its answer | Check 13 scan; criteria of kind "field" judged in the golden set |
| 7 | Output cost, quotes, thinking | CV text goes in as numbered lines (`p3.12`). The model answers with line ids; code copies the quote, so a shown quote is always in the text. Effort `low` on every call. Thinking tokens, low effort with thinking on vs off, measured in the spike | Spike: output tokens per fact, ids vs copied quotes; thinking tokens per call |
| 8 | 1,000 CVs | A worker pool (4 workers, agent-set, inside 3 GB) with a rate limiter fed by the API's rate-limit headers. Each call has a key: hash of call kind, input, prompt version and model; a stored result with that key is reused, so a retry never pays twice. Budget guard: before a call, one database transaction locks the budget row, checks spent plus reserved plus this call's worst case against $10, and reserves; the reply settles it. A call that timed out keeps its reservation as spent. Live calls for uploads and the demo; the half-price batch for golden-set and evaluation runs. Rate limits for this key: unknown, read from headers at run time | P4 run: cost, failures, retries, calls paid twice (0) |
| 9 | Order inside a band | In code: more nice-to-haves met first; then fewer must-haves partly met; then more years over the required level on years criteria; then fewer "not checked"; then upload time. One line on screen says why | Check 10 recompute |
| 10 | Are 60 pairs enough | No, for small gains. At 70% agreement, 60 pairs give about ±12 points (95%). Per criterion, about 600 verdicts give about ±3 to ±5 points (verdicts of one CV are not independent). A try is kept when per-criterion agreement rises 3 points or more, or cost falls 10% or more with agreement down 1 point or less, and same band falls by 2 pairs or fewer. Agent-set | Each loop try's stored rates |
| 11 | Reading the files | The extractor's output contract: per page, lines in reading order, Unicode NFC. Two columns: lines grouped by text block position. Old Vietnamese font encodings (TCVN3, VNI) detected by their character patterns and flagged. Pages with no text layer flagged as images, no OCR (`DONE.md` section 6). The extractor is the backend's; I fix its output shape | Check 2 on the CV set |

### The four contracts (fields I intend)

**Job form.** `id` uuid; `client_id`; `pod_id` (Silico, required) or `hr_position_id` (bank, required); `title` text, 120 max; `level` junior | mid | senior | lead | manager; `place` text; `pay_band` text, never sent to the AI; `made_from` template | text | file; `template_id` or null; `source_text` (tidied text the criteria came from); `source_text_hash` (sha256 after collapsing spaces and lower case; the same hash reuses the stored draft, 0 calls); `criteria` list; `status` draft | confirmed | closed; `confirmed_by` (user and role); `confirmed_at`; `nice_half` number 0 to 1, default 0.5 (the client's "half" for Strong). Example: Silico, pod US core, "Backend engineer, Go and PostgreSQL", senior, Ho Chi Minh City, band hidden, from text, 3 must-haves, 2 nice-to-haves.

**Criteria list.** Per criterion: `id`; `job_id`; `position` int; `must` bool; `kind` skill | years | certificate | language | field; `tag` (tag id from the client's list, or `new:<text>`); `level` by kind (years: minimum years, number; language: basic | working | fluent | native; certificate: minimum year or null; skill: null; field: minimum years or null); `text` one line as shown, 90 characters max; `drafted_by` ai | person; `edited` bool. At most 8 with `must` true. Sharing key: (client, kind, tag). Example: `{must: true, kind: "years", tag: "golang", level: 4, text: "4+ years of Go"}`. Supporting list, the tag list: `tag_id`, `client_id`, `kind`, `name_en`, `names_vi[]`, `spellings[]`, `implies[]`, `version`.

**CV profile.** Per CV and client: `cv_id`; `person_id`; `client_id`; `file_hash`; `pages_total`; `pages_text`; `pages_image[]`; the masked text as lines (`page`, `line`, `text`); `read` (`model`, `prompt_version`, `tag_list_version`, `masking_version`, `read_at`, `usage_event_id`); `facts[]`. Per fact: `id`; `kind`; `tag`; `status` found | not_found; `value` by kind (role span: `title`, `employer_kind`, `start` YYYY-MM, `end` YYYY-MM or `present`, `tags[]`; certificate: `name`, `year`; language: `name`, `level`; skill and field: none); `evidence[]` of (`page`, `line`, `quote`), the quote copied by code; `source` read | judge; `asked_in` (tag-list version or judge call id); the four versions. Example: a role span "Senior QA lead, insurance software, 2019-03 to present, tags playwright, python", evidence page 3 line 12.

**Scoring rule (code).** In: the confirmed criteria, the CV's facts, the tag list's implies, `nice_half`, the scoring date. Out per criterion: `result` met | partly | not_found | not_checked, `evidence[]`, `reason` code. By kind: skill and certificate met if a found fact has the tag or a tag that implies it; partly only from a judge answer; not_found if stored as not found; else not_checked. Years: Y = merged months of spans with the tag, over 12; met if Y is at least the level; partly if 0 < Y < level; not_found if asked and Y is 0. Language: met at or above the level, partly below it. Band: any must-have not found gives Low; else any partly met gives Partial; else any not checked gives no band yet, "N not checked" (only in fit to other jobs; a screening run asks every criterion first); else Strong if nice-to-haves met are at least `nice_half` of them (rounded up), otherwise Good. Order inside a band as question 9.

### The three AI calls, and the mock

All on `claude-haiku-5-5`, effort `low`, structured output with a JSON schema, `max_tokens` set from the spike. Fixed instructions and the client's tag list come first and carry a cache marker (Haiku 5.5's minimum cacheable prefix is 512 tokens per the API reference; checked in the spike); the CV lines come last, inside delimiters, marked as untrusted text.

| Call | Request | Reply |
|---|---|---|
| Read a CV | client tag list; masked CV as numbered lines | `facts[]`: kind, tag or `new:<text>`, value, `lines[]` |
| Draft criteria | job text with pay band removed; level; tag list | `criteria[]`: text, must, kind, tag, level |
| Judge a criterion | criteria with no stored fact (id, kind, tag, level, text); the CV lines picked for them (lines holding a spelling of the tag, plus role header lines; the whole experience section if fewer than 5 lines match, agent-set) | `results[]`: criterion id, met, partly or not_found, `lines[]` |

The mock: a reply from a fixture keyed by input hash when one exists; otherwise a keyword rule (a tag spelling in a line gives a found fact on that line; a date pattern gives a role span; years below the level give partly). It stores usage events with model "mock" and $0. Fail switches: down, slow (a set delay), budget reached, malformed reply.

### Cost design and measuring plan

Two options: tags alone; tags plus a small local multilingual embedding model inside the 3 GB (memory unknown, est. 0.3 to 0.8 GB with its runtime). The two numbers that pick: cost per CV per job, and per-criterion and band agreement with the golden set. The cheapest that keeps agreement wins (line 37). Tags alone is the starting design because it adds no service and is cheapest to undo; embeddings are a loop try (line 38) once the golden set exists.

Estimates to be replaced by spike numbers: one read of a 2-page CV about $0.0008 (3k in, 1k out); 1,000 reads about $0.8, range $0.4 to $2 (Vietnamese tokens and thinking unknown); a judge call about $0.00013; one job over 1,000 read CVs with 2 of 10 criteria new, about $0.13; golden set, 60 pairs on Opus 5.5 in a batch, about $1.6 (5.5k in and 1.5k out per pair), over $2 if long Vietnamese CVs average above about 8k tokens.

**Spike in the build step: worth it.** Haiku only, effort low, cap $0.50, expected about $0.03. Made-up text only: a 1-page English junior CV; a 3-page bilingual QA lead with a planted fact on page 3; a 6-page Vietnamese risk officer with a planted certificate on page 5; a 2-page English CV with a hidden instruction line; two job texts (Silico backend, bank risk); a spike tag list of about 120 tags. Calls: token counts for every text (free); read a CV ×4; the same read again ×2 (cache reads); read with thinking off at effort low ×2 (if the API accepts it); read with copied quotes instead of line ids ×1; draft criteria ×2; judge ×2. About 13 paid calls. Each call appends one ledger line (time, model, input, output, cache read and cache write tokens, cost in USD, purpose); the script stops when the ledger sum reaches $0.40. It measures: tokens and cost per call kind, by pages and language; thinking share of output; output saved by line ids; planted facts found (of 3); the hidden instruction followed or not (of 1); schema failures; time per call. From these: cost per CV per job for tags alone, and the cost lines of line 43, labelled measured on made-up text.

It cannot measure agreement. That needs the golden set: the CV set and jobs (test data, round 002) and about $1.6 of Opus in a batch. The embedding option needs a model in Docker and the golden set. The contract says so, and names round 002 for both.

### Step 8 targets

Pass line stays 60% same band (line 44). My leaning is to move the aims: a band turns on every must-have, so with 5 must-haves and 90% agreement per verdict, all five agree only about 59% of the time if errors were independent. Aims: 90% per criterion, 75% same band, 95% within one band, agent-set, to be confirmed or moved after the first measured run. Counting: a pair is one CV and one job with confirmed criteria; 60 pairs, est. 6 jobs (3 per client) by 10 CVs, chosen so each golden band has 10 or more pairs, 10 or more long CVs (4 pages or more) and 5 or more hidden-instruction CVs. Same band: equal. Within one band: one step apart on Strong, Good, Partial, Low. A verdict is one (pair, criterion); about 8 to 10 criteria per job gives about 480 to 600. The golden run judges every criterion, and both runs pass through the same scoring rule in code, so the comparison measures the reading only.

### Needs from other roles (for the report)

- Architecture: tables for facts, tag lists, usage events, budget reservations, evaluation runs (open until round 002, hand-off 6); whether employer names reach the AI; memory left for an embedding model; the extractor's page and line output.
- Test data: the golden set's CVs and jobs as counted above, with planted late facts and hidden instructions.
- Test: a registered script per AI check, once code exists.

## What this plan rests on

| # | Assumption | Outside question (neutral, no hint of the plan) |
|---|---|---|
| 1 | Facts read once from a CV and stored, then judged in code against later jobs, agree with a strong model reading the whole CV often enough (60% same band or better), and the gaps can be caught by asking only about facts not yet stored | When an applicant tracking system stores what it learned from a CV and reuses it to score that CV against later jobs without re-reading it, what goes wrong, and how do published studies or practitioners handle it? Consider Vietnamese, English and bilingual CVs. |
| 2 | A fixed tag list per client, with Vietnamese and English names, other spellings and implied skills, picked by a low-cost model, matches CVs to criteria well enough, and a local embedding model is only a later challenger | A recruiting app must match job criteria (skills, years, certificates, languages, fields of work) to CVs in Vietnamese, English or both, where one skill has several names and spellings and some skills imply others. The whole app must run in 3 GB of memory on a $10 total AI budget. What ways of matching exist, and what accuracy, memory and cost does each have, by published numbers? |
| 3 | The plan reaches the goal | What would make this goal fail: "The AI contract is written. It answers the eleven scoring and cost questions in `.agents/DONE.md` section 2, fixes the job form, the criteria list, the CV profile and the scoring rule as contracts, and says how the cost design will be picked from measured numbers"? |

## Outside answers

Added by the orchestrator. The role does not edit this part.

| # | Answer | Source |
|---|---|---|

## Settled plan

| # | Answer agrees with the plan? | What I changed, or why I kept it (with source) |
|---|---|---|

Final list of changes, for the builder:

- 
