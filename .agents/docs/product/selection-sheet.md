Agent draft.

# Selection sheet: which 3 flows we build

Artifact 10. The task (deck page 6): pick 3 of the 20 handout flows as a balanced set. One shared anchor for both clients, one Carbon Bank priority, one Silico priority. Picks: the owner, 4 Dec. Scores: agent scores from `d995f05:.agents/runs/000-flow-triage/review-report.md`, section 3 (number-check N47, N48).

## Criteria and weights

Weights follow the owner's order. The numbers are an agent default (`DONE@d995f05` section 2).

| Letter | Criterion | Weight | 5 means |
|---|---|---|---|
| A | AI cost and proof | 35 | The flow makes the AI call, cuts its cost and measures its accuracy |
| B | Hours and outside tools removed | 30 | Days or hours of hand work and every outside-tool detour go |
| C | Security | 20 | It clears a named security veto |
| D | Shared between clients | 15 | One fix serves both clients |

Impact = 0.35 A + 0.30 B + 0.20 C + 0.15 D. Effort is 1 to 5, higher is more work. Days are agent-days after the shared platform (about 3.25 days, paid once).

## All 20 flows scored

| Flow | A | B | C | D | Impact | Effort | Days | Quadrant |
|---|---|---|---|---|---|---|---|---|
| CB-F4 CV screening | 5 | 5 | 5 | 5 | 5.00 | 4.5 | 3 (pair) | Focus |
| SI-F4 Bulk CV AI screen | 5 | 5 | 5 | 5 | 5.00 | 4.5 | (pair) | Focus |
| CB-F5 Risk shortlist review | 2 | 5 | 5 | 5 | 3.95 | 2.5 | 1.25 | Easy Win |
| SI-F5 Anonymizer | 2 | 5 | 5 | 4 | 3.80 | 3 | 1.75 | Easy Win |
| SI-F7 Client guest shortlist | 2 | 4 | 5 | 5 | 3.65 | 2.5 | 1.25 (0.5 after CB-F5) | Easy Win |
| SI-F10 Pool governance | 2 | 4 | 4 | 4 | 3.30 | 3 | 2 | Easy Win |
| CB-F1 Dual approval | 1 | 5 | 4 | 3 | 3.10 | 3 | 2 | Easy Win |
| CB-F3 Board import | 2 | 4 | 3 | 4 | 3.10 | 3 | 2 | Easy Win |
| CB-F10 Pipeline and privacy | 2 | 3 | 4 | 4 | 3.00 | 3 | 2 | Easy Win (on the line) |
| SI-F3 Cross-pod pool | 2 | 4 | 2 | 4 | 2.90 | 3 | 2 | Delegate |
| CB-F9 Payroll handoff | 1 | 4 | 2 | 3 | 2.40 | 4 | 3 | Pivot |
| SI-F1 Standalone job request | 1 | 4 | 2 | 3 | 2.40 | 1.5 | 0.5 | Delegate |
| CB-F7 Interview feedback | 1 | 3 | 2 | 3 | 2.10 | 3 | 2 | Delegate |
| SI-F9 Placement hand-off | 1 | 3 | 2 | 3 | 2.10 | 3 | 2 | Delegate |
| CB-F8 Offer | 1 | 3 | 2 | 2 | 1.95 | 4 | 3 | Pivot |
| SI-F6 Multi-pod locks | 1 | 3 | 2 | 2 | 1.95 | 3.5 | 2.5 | Pivot |
| SI-F8 Three-party scheduling | 1 | 3 | 1 | 3 | 1.90 | 3 | 2 | Delegate |
| CB-F2 Job posting | 1 | 3 | 1 | 2 | 1.75 | 2 | 1.5 | Delegate |
| CB-F6 Interview scheduling | 1 | 3 | 1 | 2 | 1.75 | 3 | 2.5 | Delegate |
| SI-F2 Bench roll-off | 1 | 3 | 1 | 2 | 1.75 | 3 | 2 | Delegate |

## Impact and effort matrix

High impact: 3.00 or more. High effort: 3.5 or more.

| | High impact | Low impact |
|---|---|---|
| **High effort** | Focus: CB-F4, SI-F4 | Pivot: CB-F9, CB-F8, SI-F6 |
| **Low effort** | Easy Win: CB-F5, SI-F5, SI-F7, SI-F10, CB-F1, CB-F3, CB-F10 | Delegate: SI-F3, SI-F1, CB-F7, SI-F9, SI-F8, CB-F2, CB-F6, SI-F2 |

## The 3 picks

| Pick | What it does | Flows | Impact | Quadrant | Runner-up |
|---|---|---|---|---|---|
| 1. Shared anchor | Bulk upload that does not time out. The AI reads the whole CV, quotes its evidence and costs little. Identity is hidden before the AI call. Nobody sees another pod's or pay band's data | CB-F4 + SI-F4 | 5.00 and 5.00 | Focus | CB-F10 + SI-F10, pool governance (3.00 and 3.30): the highest shared pair not in the set |
| 2. Carbon Bank priority | CVs come in from several sources into one place, each with its source. Notes and tags sit next to every CV and job. The shortlist goes to the bank manager by a protected link, and the answer is tracked | CB-F3 + CB-F5 | 3.10 and 3.95 | Easy Win | CB-F1 dual approval (3.10) |
| 3. Silico priority | One-click anonymous CVs. The shortlist goes to the client by a protected link. The client decides on the page | SI-F5 + SI-F7 | 3.80 and 3.65 | Easy Win | SI-F10 pool governance (3.30) |

A pair of twin flows counts as one pick (deck page 6, transcript). Two neighbour flows in one client slot follow the deck's own example (page 10, Example A: Silico flows 5 and 7).

## What this set gives up

Copied from `DONE@d995f05` section 2.

- Carbon Bank: the approval tracker in Excel stays. It is the largest stage (10 of 46 days), it holds 64% of hiring requests, and the deck names it as a veto. The Friday rescue work by account managers stays too. So this set alone does not bring Carbon Bank back to the 65% margin floor, and no Impact Statement may claim it does.
- Silico: bench roll-off and the cross-pod search stay. That is the largest Silico stage, 12 of 40 hours. Pod locks stay.

Numbers: number-check N10, N11, N12, N28.
