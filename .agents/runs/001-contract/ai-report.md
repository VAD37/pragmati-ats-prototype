# Report: AI evaluation, round 001

Build step, 4 Dec. Speed mode: the outside-question and settle steps were skipped (orchestrator's ruling). My three outside questions are answered in the contract, section 5, marked "not checked by an outside reader".

## Check results

Check command, `node tests/checks/run.mjs --role ai`:

```
Build | AI evaluation | 1 | fail | guards 8 | missing: no script
Build | AI evaluation | 2 | fail | guards 2,5 | missing: no script
...  (3 to 15 the same)
Build | AI evaluation | 16 | fail | guards 8 | missing: no script
Totals: 16 checks, 0 pass, 16 fail, 0 parked
```

No script is registered for any AI check yet, so all 16 fail by rule. By hand, against the contract and the spike:

| # | Status | Evidence |
|---|---|---|
| 1 | waits for the golden set | Agreement cannot be measured before it exists |
| 2 | partly, on the spike | Late facts found 3 of 3 (CV 2 p3 twice, CV 3 p4). One case each: not a rate. Extractor waits for code |
| 3 | pass on paper | Line ids only; code copies the quote. Spike: bad line ids 0 in 11 replies |
| 4 | prints "estimate" | Per-call cost measured (L1 to L11); the cost lines stay estimates until P4 |
| 5 | pass on paper | Job status draft blocks screening; AI band and the person's decision both stored |
| 6 | waits for code | Fail switches defined (contract 4.5) |
| 7 | waits for the mock | Schema passed 11 of 11 real replies; recorded replies are the first fixtures |
| 8 | pass for the spike | Ledger: 11 lines, 11 of 11 `claude-haiku-5-5`. Product waits for code |
| 9 | pass on paper | Judge requests hold criteria and picked lines only (9 of 23, 20 of 42, 6 of 18 lines) |
| 10 | pass on paper | Band and order in code (contract 3.4) |
| 11 | waits for code | |
| 12 | pass on paper | "not found" only for tags on the list at read time |
| 13 | waits for code | Spike text was masked by hand |
| 14 | partly, on the spike | 1 of 1 hidden instruction flagged, not followed. Not a rate |
| 15 | pass on paper | Spike drafts: 2 of 2 fit the form, 8 must-haves each |
| 16 | pass on paper | Versions on every fact and read (contract 3.3) |

Brief's "done when", by hand on `.agents/docs/ai/ai-contract.md`: first line `Agent draft.`; questions answered 11 of 11 (section 5 rows counted); four contracts with fields, types and an example each (3.1 to 3.4); 6 JSON shapes (request and reply for each call) plus the mock table (4.5); numbers measured with ledger lines L1 to L11, or sourced, or "est."; spend $0.007363.

## Checks I shifted

Made at the plan step (`ai-plan.md`, table "Do my checks still fit?"). For the orchestrator to copy to `decisions.md`:

- All 16: rewritten for the fourth `DONE.md`, each ends with "Guards:" and must step ids, because the step numbers, reuse by fact (lines 41 to 43), the golden set (26) and the 60% line (44) changed.
- 1: adds per-criterion agreement; data-room cases reference only (lines 26, 31, 44).
- 2: every text page read, image pages flagged; late facts 60% over the set (line 44, section 6).
- 4: cost lines of line 43 added; the zero-call part moved to 11.
- 9: the judge call carries only criteria with no stored fact (line 41).
- 11 to 16: new (lines 33, 41, 42; steps 4, 8, 10, 12; question 5).

Proposed for the next plan step, if the orchestrator adopts the `DONE.md` line 26 change below: check 1's aims become 75% same band, 95% within one band, 90% per criterion. Not edited now (this step may touch only "Watch for"). Nothing cost a retry, so "Watch for" is unchanged.

## What changed

- `.agents/docs/ai/ai-contract.md`: the contract (four contracts, three call shapes and the mock, eleven answers, measured cost, step 8, tables needed).
- `.agents/docs/ai/CLAUDE.md`: index.
- `evals/CLAUDE.md`: index.
- `evals/prompts/read-cv.v1.md`, `draft-criteria.v1.md`, `judge.v1.md`: the prompts the spike ran.
- `evals/spike/spike.py`, `tags.json`, `cvs/` (4 made-up CVs), `jobs/` (2 made-up jobs), `out/` (11 replies, `results.json`).
- `evals/ledger.jsonl`: 11 lines.

## Decisions I made

- Tags alone, provisional, picked on cost; embeddings only if tags miss 60% (orchestrator's ruling). Undo: add the embedding try to the loop.
- Line ids, code copies quotes: measured 1,330 vs 2,512 output tokens on one CV. Undo: the quotes schema in `spike.py`.
- Effort low, thinking left adaptive: disabling it saved nothing seen (no thinking block in 10 of 11 calls) and broke the cache. Undo: one constant.
- One judge call per CV, for all its open criteria. Undo: one call per criterion.
- Judge line picking: tag spellings (3 characters or less case-sensitive) plus role headers; fewer than 5 matches, all role lines. Agent-set.
- Year-only dates: start July, end June. Language fact with no level counts as working. A nice-to-have not checked counts as not met. Agent-set.
- Employers: masked to their kind (`[EMPLOYER: commercial bank]`) until the security design rules. Undo: follow the design.
- Golden set: 10-pair pilot first; if the projection passes $2, effort low or Sonnet 5.5 batch.
- Settings named `AI_MODE` and `AI_MOCK_FAIL`. Architecture may rename.
- Order inside a band (contract 3.4). Agent-set.

## `DONE.md` lines to change

- **Line 26:** "The improvement loop aims at 85% and 97%" becomes "aims at 75% same band, 95% within one band, 90% per criterion (agent-set, AI contract section 7)". Add: "A 10-pair pilot runs first; if it projects past $2, the rest runs at effort low or on Sonnet 5.5 in a batch." Why: 85% same band needs about 97.5% agreement per verdict.
- **Line 37:** add "Tags alone first, picked on cost and provisional. Agreement is measured in the first build slice. The embedding model is added only if tags alone miss the 60% pass line."
- **Line 43:** "not yet measured" becomes "per-call prices measured in the round 001 spike on made-up text ($0.00057 per read, about $0.00015 per judge call); the totals stay estimates until steps 6 and P4".
- **Line 5:** "Once per CV and job, for the fit, on cut-down text (line 37)" becomes "Only for criteria that no stored fact answers, with the CV lines picked for them (lines 37, 41)". It contradicts line 41 as written.
- **Line 2:** "met, partly met or not found" becomes "met, partly met, not found, or not checked (line 42)".
- **Step 2, stored proof:** "Pages read equals pages in the file, for every CV" becomes "Pages read plus pages flagged 'image, not read' equals pages in the file, for every CV. Flagged pages are listed for the recruiter."

## Pushback

None. Nothing in the brief or the rulings breaks an AI check.

## Needs from other roles

- Architecture: the tables in contract section 8 (blocks checks 4, 8, 11, 12, 16); the employer rule (security design question 3; blocks 13 and field criteria); the extractor's page status and line output (blocks 2); memory headroom only if embeddings are ever needed.
- Test data: the golden set's CVs and jobs as counted in contract section 7, with planted late facts and hidden instructions (blocks 1, 2, 14). Roles for seeding each client's tag list; I seed the lists in round 002.
- Test: a script per AI check (all 16 report "missing"). Stage 1 exit line 5 can read `.agents/docs/ai/ai-contract.md`: 11 rows in section 5, sections 3.1 to 3.4.
- Backend: build from the contract and start from `evals/prompts/` plus the v2 fixes in contract 4.4.

## For the owner's inbox

None.

## AI spend so far

$0.007363, 11 calls, all `claude-haiku-5-5`, effort low (`evals/ledger.jsonl`). Product spend: $0. Spike cap was $0.50.
