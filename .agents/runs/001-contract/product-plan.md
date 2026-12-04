# Plan: product, round 001

## Do my checks still fit?

No. They date from round 0. What changed, and what I rewrote:

| Check | Old | New | Cause |
|---|---|---|---|
| 1 | Every flow names its user, steps today, steps after, and what happens when a step fails | The selection sheet and the 3 flow sheets hold every part `DONE.md` section 4 lists, including one Impact Statement per client with the step maths | `DONE.md` section 4 now lists the parts of each sheet. The transcript (line 464) asks for one statement per client. The old check missed the selection sheet, the parts table, events and Impact Statements |
| 2 | Every criterion is one given, when, then with a test behind it | Every must step, out of 23, has a criterion in the hand-off shape, with a proof a script can read, a pass line and where it came from | No test exists yet, so "a test behind it" could not be counted. `STAGES.md` stage 1 exit lines 1 and 2 ask for a proof and a pass line. `plan.md` hand-off 1 fixes the shape |
| 3 | Every number points to a data-room file, or is "unknown" with a range | Every number has a row in `number-check.md` with its data-room and session-notes values; the session-notes value is used where they differ; Impact Statement numbers recompute; no margin-floor claim | Guide section 1 and the owner's `docs/guide.md`: session notes overrule the data room. `STAGES.md` exit line 9. Deck page 6: numbers must add up from the step deltas |
| 4 | Every feature traces to a pain or rule in the data room | Every feature traces to a must step or default in `DONE.md`, and from there to the owner, the session notes or the data room | Notes and tags, the home page and the protected link come from the owner, not the data room. Under the old check they would fail |

Each check now names the must steps it guards in a new last column. Checks 1 and 4 guard none. Check 2 guards all 23. Check 3 guards steps 6 and P3, which show the handout's numbers on screen.

## What I will change

All files under `.agents/docs/product/` start with `Agent draft.`

- `.agents/docs/product/CLAUDE.md`: index of the folder, one line per file. Serves architecture check 7 (index per folder).
- `.agents/docs/product/criteria.md`: 23 `## Step <id>` headings (1 to 18, P1 to P5) with the 8 bold fields from `plan.md` hand-off 1, then one `## Done line 5` heading in the same shape. Pass lines as in the table below. Serves product check 2.
- `.agents/docs/product/selection-sheet.md`: weights 35, 30, 20, 15 (`DONE.md` section 2, agent default); all 20 flows with A to D scores, impact, effort, days and quadrant, copied from `runs/000-flow-triage/review-report.md` section 3; the matrix as a table of the four quadrants; the 3 picks in the deck page 6 shape (slot, rule, pick, scores, quadrant); a runner-up per slot, taken as the highest-scoring flow not in the set that fits the slot (anchor: a shared pair; Carbon Bank: CB-F1 at 3.10; Silico: SI-F10 at 3.30), with its score; "What this set gives up" copied word for word from `DONE.md` section 2. Serves product checks 1 and 4.
- `.agents/docs/product/flow-1-screening.md` (CB-F4 + SI-F4), `flow-2-bank-intake-and-review.md` (CB-F3 + CB-F5), `flow-3-silico-anonymous-shortlist.md` (SI-F5 + SI-F7). Each holds, in this order: user; steps today from the handout's step tables, each detour to Excel, Word, Outlook, Slack, ChatGPT or a local folder marked; steps after, mapped to the must steps they use; the exact mechanism; what fails and how it recovers (should steps 5 and 6 for the anchor, link lock, end and take-back for flows 2 and 3); a parts table (shared, bank-only, Silico-only); events in plain words; the Impact Statement(s) with the step maths; the numbers it uses, each pointing to its `number-check.md` row. Serves product checks 1, 3 and 4.
- `.agents/docs/product/number-check.md`: one row per number or rule in `DONE.md` that came from the data room or the handout. Columns: number; where `DONE.md` uses it; data-room value and place; session-notes value and place; same or different; value to use; note (earlier-assignment figures and owner overrides go here). Serves product check 3.
- `.agents/checks/product.md`: done in this step.
- `product-report.md`: decisions, check shifts, the `DONE.md` lines that should change, what other roles need.

### Impact Statements: four, with their step maths

Course wording (deck page 6): "By implementing [feature] for [persona, client], we eliminate [bottleneck or switch], improving [leading metric] from [baseline] to [target], driving [outcome]." One per client (transcript line 464; Gemini notes, next steps). The anchor gets two. Flows 2 and 3 get one each. None names the margin floor. Days and hours are projections, labelled so (`DONE.md` default 16).

| Statement | Baseline to target | Step maths, and where it comes from |
|---|---|---|
| Anchor, Carbon Bank | Screening 6 days to 2 | Handout chart, stage 3 "Manual CV Scan". The removed steps are CB-F4 steps 3 and 4 (hand scan of every PDF, Excel notes). Said as "4 of the 22 days needed to reach 24" |
| Anchor, Silico | 11.5 hours a batch to 1.25 | Handout chart, stage 3 "Bulk Ingest and AI Scan". Removed: SI-F4 step 4 (hand ranking in Excel) and the split uploads of step 1. "10.25 of the 36.5 hours needed" |
| Carbon Bank, flows 3 and 5 | Review 7 days to 3; intake switches 3 to 0 | Days: handout chart stage 4 and CB-F5, the one stage this flow fully covers. Switches: CB-F3 "context switches" line (board, VDI folder, personal Excel, chunked upload). The 2 to 4 days of intake lag have no target in any source I found: shown as unknown, range 0 to 4 days saved, unless the outside answer gives one. The handout's stage 2 (5 days to 2) also covers job posting, which is not built, so it is not used |
| Silico, flows 5 and 7 | 9.5 hours to 0.25 a shortlist; switches 4 to 0 | Deck page 10, Example A: 5.5 hours of redaction plus 4 hours of packet work. Not the handout's stage 5 (7.5 hours to 1.25), which includes pod locks that this set gives up |

### Criteria: proof and pass line per must step

Clients are "both" unless named. "DR" is the data room. Sources are checked again in the build against `number-check.md`.

| Step | Proof a script reads | Pass line | From |
|---|---|---|---|
| 1 | Screening runs on a job whose criteria are not confirmed; AI calls for the same job text again; Silico job with no HR position saved with no error | 0; 0; yes | `DONE.md` step 1, defaults 4, 32 and 34 |
| 2 | Accept time at the server per batch; pages read equal to pages in the file, per CV read; source and consent time present; while the run is in progress, server time of other page requests | 250 ms or less for every batch; 100% of CVs read; 125 of 125; 95% of requests at 450 ms or less and none over 1,200 ms | 250 ms: DR 3.3 and deck page 5, same in both. Latency: DR 3.3 and 5.4 section 5. This replaces the agent-set "2 seconds" in `STAGES.md` if the outside answer supports it; otherwise the 2 seconds stays, agent-set |
| 3 | AI calls for duplicates; skipped files equal planted repeats; one person record with both sources; split works | 0; equal; yes; yes | `DONE.md` default 3. Handout CB-F3 (duplicates) |
| 4 | Planted names, phones, emails and ID numbers found in anything sent to the AI; one event per CV | 0; equal to CVs | `DONE.md` step 4. Real-CV miss rate is shown, measured, and not a gate (default 12) |
| 5 | Shown quotes found in the CV text; AI rejects; long senior CV quoted from page 3 or later; usage events equal CVs scored | 100%; 0; yes; equal | `DONE.md` step 5 and default 2. Handout 4,096 slice. Quotes can be checked by code, so no tolerance |
| 6 | Shown cost minus the sum of stored usage events; call refused at the budget limit; handout figure labelled "quoted" | $0.00 to the cent; yes; yes | `docs/ai-model-budget.md`. $4.12 from the handout, quoted only |
| 7 | Filter events; new AI calls; added cost | 5; 0; $0 | `docs/ai-model-budget.md`, "Ways to spend less" |
| 8 | Same band as the golden set; a stored evaluation run per round; CVs with a hidden instruction whose band differs from golden | 60% or more; yes; 0 | `DONE.md` lines 26 and 44 (agent-set 60%). The hidden-instruction line is the must step's own wording |
| 9 | Decision saved with a reason under 20 characters; rows changed by an edit to a stored decision | 0; 0 | 20 characters: no source found, agent-set. Override with a log: Gemini notes, next steps |
| 10 | Note text in anything sent to the AI; on a guest link page; tag filter returns only tagged items | 0; 0; yes | `DONE.md` default 39 |
| 11 | Rows returned; blocked-access events | 0; 1 each | `DONE.md` line 44, no tolerance |
| 12 | Planted details left after hiding; AI calls; events | 0; 0; 5 | `DONE.md` step 12 |
| 13 | Link codes or passwords stored in plain text; files exported or emailed; link-made event with level and end time | 0; 0; yes | `DONE.md` default 23 |
| 14 | Original-CV content returned through an anonymous-level link; decision events equal people decided; opened event | 0; equal; 1 | `DONE.md` default 24 |
| 15 | Refusals, each with its event (locked, ended, taken back); rows returned | 3 of 3; 0 | 72 hours: DR 5.4 section 2, deck page 5, handout, all the same. 5 tries: owner default, no data-room source |
| 16 | Status changes with no recruiter click; CV rows changed; duplicate checks run; Silico: other pods that still find the accepted person | 0; 0; 0; 0 | `DONE.md` step 16, architecture rules |
| 17 | Rows left for the person, per table; receipts with no personal field | 0 in every table; 1 | `DONE.md` default 9 |
| 18 | Shown numbers that differ from a database count | 0 | `docs/features.md` |
| P1 | Events holding personal data; steps with no log line; lines from another client or pod | 0; 0; 0 | Deck page 12, "zero raw PII" |
| P2 | Metric counts that differ from stored events for the last run | 0 | `DONE.md` default 29 |
| P3 | Shown numbers that differ from a recompute; projections labelled measured | 0; 0 | `DONE.md` default 16 |
| P4 | Accept time; run finished; share of CVs read; failed CVs listed against failed CVs counted; other page requests during the run; run time; AI cost of the real run | 250 ms or less; yes; 60% or more; equal; as step 2; see below; $1 or less | 60%: `DONE.md` line 44. $1: line 43 (owner estimate). Run time: the throughput the outside answer finds (DR 3.4a gives 250 CVs a minute, DR 5.4 section 4 gives 500), checked against the 3 GB stack. If no source fits, the guide's baseline rule: the first working run's time, never worse after, agent-set |
| P5 | Reset is one command with exit code 0 and no redeploy; rows left from the last run | yes; 0 | `DONE.md` step P5 |
| Done line 5 | Failing checks in the check command output that guard a must step | 0 | `DONE.md` section 1 line 5. The guard list is kept by the test owner (`STAGES.md` section 2) |

### Numbers to put in `number-check.md`

From `DONE.md`: 6 days to 2; 11.5 hours to 1.25; upload fails above 25 CVs; 4,096 characters; $4.12 a run; 2 to 4 days of intake lag; 7 days to 3; 5.5 hours to 0.25; 7.5 hours to 1.25; 10 of 46 days; 64% of hiring requests; 65% margin floor; 12 of 40 hours; 72 hours; 250 ms; 5 wrong tries; 20 characters; $0.08; 85% reuse; cut-offs 0.80, 0.55, 0.30; 30 test cases; 60 pairs; 60%, 85%, 97%; 125 CVs; 1,000 CVs; 25 real and 100 mock; $10; $1 cost lines; 3 GB. Owner numbers get a row that says "owner", with no data-room comparison needed.

For each: the handout and deck lines (session notes, rank 3) against the data-room file and section (rank 5). Earlier-assignment figures go in the note column, for example the 28 Nov clinic's "12 to 16 days of hand review" for Carbon Bank (`02-viability-brief/submission.md` section 4). Session 6 is newer and ranks above it.

Already seen to differ, to confirm in the build:

- Silico packet work: deck page 10 says 4 hours; the handout stage 5 says 7.5, but that stage includes pod locks. Use 4. `DONE.md` section 2 should change.
- 5 wrong tries: `DONE.md` default 23 cites data room 5.4 section 2, which gives the 72-hour limit but no try count. Source is the owner's default.
- 20 characters for a reason: no source. Agent-set.
- Upload fails above 25 CVs: `DONE.md` puts it under Carbon Bank only; the handout gives it for both clients.

### How the open proofs in `STAGES.md` section 2 close

- Step 2, "the recruiter keeps working": a sourced server-time line replaces the agent-set 2 seconds, if the outside answer confirms the data-room latency budget applies. Else 2 seconds stays, agent-set.
- Step P4: run time, failed CVs and "the site stays usable" each get a number in the table above.
- `DONE.md` section 1 line 5: its own criterion under `## Done line 5`.

## What this plan rests on

| # | Assumption | Outside question (neutral, no hint of the plan) |
|---|---|---|
| 1 | The Silico and Carbon Bank Impact Statements can use figures from the Session 6 deck and handout that cover only the work these flows remove | In the Session 6 sources (deck, handout, transcript, Gemini notes) and the data room, what as-is and target figures are given for Carbon Bank flows 3 and 5 and for Silico flows 5 and 7? For each figure, which work does it cover, and where do the sources disagree? |
| 2 | The data room's response-time and throughput figures can serve as pass lines for a bulk upload on this project's single 3 GB stack | What response-time, throughput or completion-time figures do the data room, the Session 6 sources and the owner's files in `docs/` give for a bulk CV upload, and for the rest of the application while such an upload runs? For each, what scale, setup or stage does it assume? |
| 3 | The plan reaches the goal | What would make this goal fail: the selection sheet, the 3 flow sheets and one testable criterion per must step (as `.agents/DONE.md` sections 3 and 4 describe them) exist, and every number in them has been compared with the session notes? |

## Outside answers

Added by the orchestrator. The role does not edit this part.

| # | Answer | Source |
|---|---|---|

## Settled plan

| # | Answer agrees with the plan? | What I changed, or why I kept it (with source) |
|---|---|---|

Final list of changes, for the builder:

- 
