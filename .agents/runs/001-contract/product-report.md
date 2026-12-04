# Report: product, round 001

Build step. Speed mode (owner, 4 Dec): outside questions and the settle step were skipped this round. I answered the plan's three questions from the sources while writing `number-check.md` (see "Decisions").

## Check results

Script: a scan of `.agents/docs/product/` (headings, fields, row ids, parts, margin-floor claims). Kept in the session scratchpad, not in the repo. Output:

```
files without "Agent draft." first line: 0
## Step headings: 23; ids match DONE.md: true
blocks: 24; missing or empty fields: 0
proof lines needing opinion: 0
steps with an agent-set pass line: Step 2, Step 8, Step 9, Step P4
number-check rows: 51; N refs in sheets with no row: 0
margin floor claims: 0
Impact Statements per flow sheet: 2, 1, 1
sheet parts missing: 0
flows scored in selection sheet: 20
```

- Check 1 (sheet parts): pass. Missing parts over 4 sheets: 0. 20 flows scored. 4 Impact Statements (anchor 2, flows 2 and 3 one each).
- Check 2 (criteria shape): pass. 23 `## Step` blocks plus `## Done line 5`, all 8 fields each. Must steps with no proof or no pass line: 0. Proofs needing an opinion: 0.
- Check 3 (numbers): pass. Numbers in the sheets with no row: 0 (script for cited ids, then a hand pass over every number in the 4 sheets and the criteria). Rows using a value other than the session-notes value with no reason: 0. Impact Statement numbers that do not recompute: 0. Margin-floor claims: 0.
- Check 4 (features trace): pass by hand count. Features with no `DONE.md` line: 0. One recovery row that invented a preview was removed before the count.

## Checks I shifted

None in this step. The four shifts were made at the plan step (`product-plan.md`, "Do my checks still fit?"). Two "Watch for" lines added.

## What changed

- `.agents/docs/product/criteria.md`: 23 step criteria and `## Done line 5`, in the hand-off 1 shape.
- `.agents/docs/product/number-check.md`: 51 rows, data room against session notes, value used.
- `.agents/docs/product/selection-sheet.md`: weights, 20 flows, matrix, 3 picks, runners-up, what the set gives up.
- `.agents/docs/product/flow-1-screening.md`, `flow-2-bank-intake-and-review.md`, `flow-3-silico-anonymous-shortlist.md`: user, today, after, mechanism, failures, parts, events, Impact Statements with step maths.
- `.agents/docs/product/CLAUDE.md`: folder index.
- `.agents/checks/product.md`: two "Watch for" lines.

## Decisions I made

- Pass lines from 4 Dec kept and marked agent-set: 2 seconds (steps 2, P4), 60% (steps 2, 8, P4). 250 ms is sourced (data room 3.3, deck page 5). I met the data room's 450 ms / 1,200 ms line (3.2, 5.4). Not used: it measures server time on a stack that scales out, for up to 250 CVs. Logged as reference in number-check N30. Undo: swap the step 2 line.
- Step P4 run time: no slower than the first working run (guide, baseline rule), agent-set. The data room's 250 or 500 CVs a minute assume autoscaling. Reference only (N31).
- Step P4 AI cost: $1 or less, from `DONE.md` line 43 (owner estimate).
- Step 2, pages read: 60% of CVs, by `DONE.md` line 44. The must step says "every CV"; line 44 is the owner's tolerance for "CVs read in a bulk run". Undo: set (c) to 125 of 125.
- Silico packet: deck page 10's 4 hours, not the handout's 7.5 (orchestrator ruling).
- Carbon Bank intake lag: no target in any source. Shown as unknown, 0 to 4 days saved, and left out of the Impact Statement.
- Runners-up: anchor CB-F10 + SI-F10 (highest shared pair outside the set); Carbon Bank CB-F1; Silico SI-F10. The review's anchor runner-up (CB-F5 + SI-F7) is already in the set.
- Silico statement does not claim "unlocks the under-4-hours target" (deck page 10 does). 40 hours minus every hour in the set still leaves more than 4.
- Plan question answers, from the sources: (1) figures per flow: number-check N2 to N9. (2) Latency and throughput: N29 to N31. (3) What would make the goal fail: a number used without comparison, or a criterion a script cannot read. Both are counted by the checks above, at 0.

## `DONE.md` lines to change

| Line | Old | New | Source |
|---|---|---|---|
| Section 2, "Numbers today, then target", Silico row | "Client packet: 7.5 hours to 1.25" | "Client packet: 4 hours. With redaction: 9.5 hours to 0.25 a shortlist" | Deck page 10, Example A. Handout stage 5 includes the pod locks, which this set gives up |
| Section 2, same table, anchor row | "Upload fails above 25 CVs" under Carbon Bank only; "Long CVs cut at 4,096 characters" under Silico only | Both facts under both clients | Handout CB-F3, CB-F4, SI-F4 and the matrix row |
| Section 5, default 23, "From" | "Owner, 4 Dec. Data room 5.4, section 2" | "Owner, 4 Dec (5 tries). Data room 5.4, section 2 (72 hours)" | Data room 5.4 section 2 gives the 72 hours and no try count |

## Pushback

None. One risk to watch, not a clash: step 8 (c) asks that every hidden-instruction CV keeps its golden band exactly (the must step's wording). Ordinary band noise on those CVs fails it as well as an injection does. I kept the wording; agents may not weaken a must step.

## Needs from other roles

- Architecture: final event names for the plain-word events in `criteria.md` (round 002, hand-off 5). The fields and block shape are fixed now.
- Test: the check command reads `.agents/docs/product/criteria.md` by the 8 bold field names, plus the `## Done line 5` block. It keeps the list of which checks guard which must steps (needed for Done line 5).
- Test data: plants for steps 3, 4, 12 and P1 (repeated file, one person from two sources, planted names, phones, emails, ID numbers, profile links, employers), one long senior CV with evidence on page 3 or later, hidden-instruction CVs, a pay-band CV for the bank and a US-pod-fenced person for Silico.
- AI evaluation: the golden set and evaluation runs as stored rows, so step 8 can be read by a script.

## For the owner's inbox

None.
