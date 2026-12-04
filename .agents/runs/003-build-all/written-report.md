# Written parts report (demo and validation owner), 5 Dec 00:58 Vietnam time

Files, all under `.agents/docs/`, each starting "Agent draft.":
- `telemetry/trace.md`, `telemetry/CLAUDE.md` (commit d4eae98)
- `validation/plan.md` (745de4c, 2f774f1), `validation/clinic-hands-on.md` (b82d10a), `validation/clinic-questions.md` (f819961), `validation/change-log.md` (d69cee3), `validation/CLAUDE.md`
- `demo/demo-sheet.md` (7dd7e3e), `demo/CLAUDE.md`; index lines in `.agents/docs/CLAUDE.md` (9c17b32)

Trace table: 4 statements, 14 statement numbers. Projected 12. Measured with a limit 2 (zero CV files sent: no route can send one). Extra measured rows beside statements: batch time, redaction time, link to first answer, first add to link sent, cost per CV. No value typed in: each has a route or event query beside it, read live at 17:41 to 17:45 UTC.
Cost per evaluation: $0.007875 over 10 pairs = $0.000788, about 101 times under $0.08 (`evals/ledger.jsonl`, run pilot-003; reads only, 0 judge calls; a judge call would add about $0.0002, a guess).
Event scan: 4,055 live events (details and name), 0 email or phone hits. Not the gate's own scan; AI call rows not scanned.

Clinic tasks walked once on live (clicks counted by a headless browser; script speed, so a floor):
- C1 Carbon upload and screen: 5 clicks (+ file picker counted), 9.5 s. Done.
- C2 Carbon check the AI, override: evidence 2 clicks, override 3 clicks plus a reason. Done.
- C3 Carbon send to bank manager: 8 clicks to link sent, +1 Links page; reviewer 7 clicks, 0 refusals; confirm 3 clicks. Done.
- S1 Silico upload and screen: BLOCKED. Silico AI limit on live is $0.00 (`budget.changed` 4 Dec 17:05 UTC set 10 to 0; nothing set it back). 3 new CVs fail "The AI budget is used up". 4 clicks to the failure screen. I did not set it back (read-only rule).
- S2 Silico one-click anonymous and send: 8 clicks to link sent; reviewer 7 clicks, 0 refusals; confirm 3 clicks. Done.
- S3 Silico find what the AI did: evidence 2 clicks, AI call row 3 clicks (Activity log route 2). Done.
- Silico bench roll-off search and pod locks: not built, listed as the part of Silico's test with no task. Stand-in CV library search walked (3 clicks), offered, not a task.
Tasks blocked: 1 (S1). Tasks that cannot finish once the limit is back: 0 expected, not re-walked.

Live changes made: 2 jobs ("Clinic rehearsal Carbon Bank ..." and "Clinic rehearsal Silico ..."), 3 uploaded CVs each (Carbon 3 screened; Silico 3 failed), one shortlist and link each, one band override on Carbon, answers by a scripted reviewer. Nothing else. Other runs by the Silico user landed on my Silico job at 17:32 to 17:34 UTC (39 CVs listed); not mine, cause not looked for.

Choices to log (orchestrator):
1. Files under `.agents/docs/` not `docs/` (as told).
2. Pass lines with no source are marked "guess" in `plan.md` (R1 8 clicks, R5 15 min is sourced from the statement, D3 1 minute).
3. Change log: owner's rows with state "fixed" and a commit in `.agents/owner-feedback.md`, decision written "adopt" (the owner's file does not carry an adopt column; I read shipped as adopted). Rows 3 and 12 marked "in part". No clinic rows, no simulated rows, no personas.
4. Measured vs projected: the handout today and target figures are "quoted" and "target", days and hours saved are "projected"; machine times are "measured" and labelled as test runs, not recruiter times.
5. "Zero files emailed" is "measured with a limit", not "projected".
6. Step 11 (blocked read) cannot be shown by sign-in on live (one user per client); the demo sheet says to show the stored refusal events or the story step.
7. Used sets of CV files for the clinic that the rehearsal did not use (named in the hands-on sheet).

Signals for the owner (readings, not conclusions):
- Silico live AI limit $0 (above).
- Gaps against the brief: no `ui_trigger` field; no collision-block event (pod locks left out).
- `GET /api/ai/calls` totals 116 calls for Carbon Bank; `GET /api/ops` ai.calls 673 for the same client at the same time.
- Numbers panel rounds to 4 decimals in days: a 4-second run reads 0.0.
- Silico library cards show "[EMPLOYER]" inside some job titles.
- `app/core/ops/numbers.py` has uncommitted edits by another agent changing the batch-time formula to start at the first `run.received`; trace.md describes the deployed formula.
- AI check page on live: "No check has run yet".

Left: clinic rows in the change log (after the clinic); S1 walk after the Silico limit is restored; the real-recruiter seconds; gate 4 own scan of events and AI call rows.
