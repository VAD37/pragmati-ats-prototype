# Working checks: Product owner

Guidelines drafted by agents. They are not rules and they are expected to shift. This role rewrites them when the goals, the project or the data room change (`../GUIDE.md`, section 3).

Last reviewed: round 001, plan step, 4 Dec. Rewritten for the fourth `DONE.md` (23 must steps, new picks, no old system) and for the trust ranking that puts session notes above the data room.

## Checks

"Guards" names the must steps in `../DONE.md` section 3 whose pass depends on the check, or "none".

| # | Check | How it is measured | From | Guards |
|---|---|---|---|---|
| 1 | The selection sheet and each of the 3 flow sheets hold every part `DONE.md` section 4 lists for them. Flow sheet: user; steps today, each outside-tool detour marked; steps after, with none left; the exact mechanism; what fails and how it recovers; a table of shared, bank-only and Silico-only parts; events; one Impact Statement per client in the course wording, with the step maths. Selection sheet: criteria and weights; all 20 flows scored; the impact and effort matrix; the 3 picks in the deck's shape; a runner-up per slot; what the set gives up, as written in `DONE.md` section 2 | Count missing parts over the 4 sheets. Target 0 | Owner (`DONE.md` section 4). Deck pages 6 and 10. Transcript: one statement per client | none (written parts: `DONE.md` section 1 line 3, stage 1 exit lines 3 and 8) |
| 2 | Every must step has one criterion in the shape fixed in `runs/001-contract/plan.md`, hand-off 1: clients; one given, when, then; a proof that is a number or a yes or no a script can read; a pass line; where the pass line came from (a named source, or "agent-set" by the guide, section 3); the events, in plain words | Count must steps, out of 23, missing any field, or whose proof needs a person's opinion. Target 0 | Owner (`STAGES.md` stage 1 exit lines 1 and 2) | 1 to 18, P1 to P5 |
| 3 | Every number in the sheets and the criteria has a row in `.agents/docs/product/number-check.md` with its data-room value, its session-notes value and the value used. Where the two differ, the session-notes value is used. A number no source gives is "unknown" with a range, or marked agent-set. Every Impact Statement number recomputes from its step rows. No statement claims the 65% margin floor | Count, target 0 each: numbers with no row; rows where the value used is not the session-notes value and no reason is written; Impact Statement numbers that do not recompute; claims of the margin floor | Guide section 1 and owner's `docs/guide.md` (session notes overrule the data room). `STAGES.md` stage 1 exit line 9. Deck page 6, "no invented percentages" | 6, P3 |
| 4 | Every feature in the sheets and the criteria traces to a must step or a default in `DONE.md`, and from there to its origin: the owner (a message or `docs/`), the session notes, or a pain or rule in the data room | Count features with no trace. Target 0. Features that trace to no `DONE.md` line are listed and not built | Owner (`DONE.md` section 2; guide section 3, "No check, or no number", line 1) | none |

## Watch for

- A data-room number used before it is compared with the session notes. The session notes win.
- A handout stage figure that covers work this set gives up. Silico's "Locks and client packet" stage (7.5 hours) includes the pod locks. The deck's own example for Silico flows 5 and 7 uses 4 hours of packet work.
- A deck example that counts a flow we do not build. The Carbon Bank "minus 12 days" example needs the approval flow, which is out.
- The 65% margin floor. This set alone does not reach it. Never claim it.
- Criteria that need a person's opinion to judge ("easy to use"). Turn them into a count, or into a yes-or-no question two fresh agents answer.
- A flow written for one client and assumed to fit the other. The two clients are set up differently (data room 5.4, section 1). Each criterion names its clients.
- Features nobody asked for. Every feature needs a `DONE.md` line.
- The criteria headings and field names are read by the check command. Copy them exactly from `runs/001-contract/plan.md`, hand-off 1.
- Every file under `docs/` starts with the line `Agent draft.`
- "What fails and how it recovers" rows slip in features nobody listed (a preview before sending). Each recovery names its must or should step.
- Numbers on the "today" side (ZIP expiry, chunk sizes, pod counts) need number-check rows too. Cite each as a row id (N1, N2...) so a script can find rows with no match.
