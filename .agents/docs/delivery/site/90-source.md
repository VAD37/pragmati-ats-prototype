Agent draft.
---
tab: Source
id: source
status: draft
lint: off
---

# Source

Every number on the other tabs has one row here. A number on a page opens its row. Four kinds of number:

- **Quoted**: copied from the course case (the Session 6 deck and handout, the data room). Session notes rank above the data room where they differ.
- **Measured**: read from the running prototype, or from the one real AI run. The row says the route or the record and the time.
- **Projected**: a target, or arithmetic on quoted figures. Never measured.
- **Set**: a pass line or weight set by the owner or an agent where no source gives one. The row says who.

Times are UTC. "Live" is the pilot site; "local" is a stack on the build machine.

## Numbers

| ID | Number | What it is | Source | Kind |
|---|---|---|---|---|
| SR-01 | 46 days to 24; 22 to cut | Carbon Bank time to offer, today and target | Session 6 handout, header and stage chart; data room 0.1, 2.2, 3.2, 4.2 (same value) | Quoted; 22 is projected arithmetic |
| SR-02 | 6 days to 2 | Carbon Bank stage "Manual CV Scan" | Session 6 handout, stage chart stage 3 and the Carbon Bank flow 4 card. Not in the data room at this stage | Quoted (today), target |
| SR-03 | 40 hours to 3.5; 36.5 to cut | Silico job description to shortlist | Session 6 handout chart (40.0 to 3.5) and header (under 4 hours); data room 0.1, 2.2, 3.2 (5 days, 40 working hours) | Quoted; 36.5 is projected arithmetic |
| SR-04 | 11.5 hours to 1.25 a batch | Silico stage "Bulk Ingest and AI Scan" | Session 6 handout, stage 3 and the Silico flow 4 card | Quoted (today), target |
| SR-05 | 7 days to 3 | Carbon Bank stage "Shortlist and Risk Gate" | Session 6 handout, stage 4 and the Carbon Bank flow 5 card; deck page 10, Example B (7 days) | Quoted (today), target |
| SR-06 | 5.5 hours a batch; 20 to 40 minutes a CV | Silico hand redaction in Word, 8 CVs | Deck page 10, Example A; handout Silico flow 5 card | Quoted |
| SR-07 | 4 hours; 9.5 to 0.25; minus 9.25 | Silico client packet; packet plus redaction, per shortlist | Deck page 10, Example A (5.5 + 4 = 9.5 to 0.25). The handout's stage 5 (7.5 hours) includes pod locks, left out, so it is not used | Quoted; 9.25 is projected |
| SR-08 | 2 to 4 days | Carbon Bank intake lag from job boards | Session 6 handout, Carbon Bank flow 3 card. Target not given | Quoted; target unknown |
| SR-09 | 2, 3, 3, 2 and 4 tool switches, each to 0 | Outside tools today: Carbon Bank screening 2 (PDF viewer, Excel); Silico screening 3 (local folders, PDF viewer, Excel); Carbon Bank intake 3; Carbon Bank review 2 (Outlook, Excel); Silico flows 5 and 7: 4 | Session 6 handout, each flow card's context-switch line; deck page 10, Example A | Quoted; "to 0" is the to-be design, not measured |
| SR-10 | 25 CVs; 4,096 characters | Old upload limit; old CV text cut | Handout Carbon Bank flow 3, Silico flow 4; data room 3.2, 3.3, 5.4 | Quoted |
| SR-11 | $4.12 a run | Old AI cost, one Silico batch run | Handout header and Silico flow 4; data room 3.2, 4.1. A per-run figure: never compared with a per-CV figure | Quoted |
| SR-12 | $0.08 an evaluation; 65.0% margin floor; 19.4% and 56.9% | AI cost line; gross margin floor; Silico margin and Carbon Bank uplift margin today | Session 6 deck, hard constraints (Week 3 brief) | Quoted |
| SR-13 | $285K; $135K; $1.8M | Carbon Bank renewal at risk; Silico deal; the pipeline it opens | Week 3 brief, the task paragraph; workspace problem statement | Quoted |
| SR-14 | 10 of 46 days; 64%; 12 of 40 hours | Carbon Bank approval stage; hiring requests tracked in Excel; Silico bench stage | Handout stage chart (stage 1, stage 2) and header; data room 3.3, 4.2, 5.1 (64%) | Quoted |
| SR-15 | 71% | Carbon Bank risk-committee clicks that fail today | Handout Carbon Bank flow 5, step 2 | Quoted |
| SR-16 | 72 hours; 5 tries | Guest link life; wrong passwords before it locks | 72 hours: data room 5.4 section 2, deck pages 5 and 10. 5 tries: the owner's default | Quoted; set (owner) |
| SR-17 | 35, 30, 20, 15 | Weights: AI cost and proof, hours and outside tools, security, shared between clients | The owner's order, 4 Dec; the numbers are an agent default | Set (agent, on the owner's order) |
| SR-18 | 5.00 and 5.00; 3.10 and 3.95; 3.80 and 3.65 | Impact score of each pick's two flows, 1 to 5 | Agent scores of all 20 flows, round 000 triage, with the weights above | Set (agent scores) |
| SR-19 | 10 calls; $0.007875; $0.000788 an evaluation ($0.0007875 unrounded); about 101 times under | The one real AI run through the product: 10 CVs against 4 jobs, cheapest model | AI spend ledger, run "pilot-003", 4 Dec 15:05 to 15:06. 0.007875 / 10 = 0.000788; 0.08 / 0.000788 = 101.5. The assignment check summed the same 10 stored rows on its stack: $0.007875, 0.08 / 0.0007875 = 101.6 (check 18) | Measured |
| SR-20 | 2.7 to 6.5 s, mean 4.0 s; 7 of 10 | Time per real AI call; calls that read the prompt cache | Same ledger lines (sum 39,996 ms) | Measured |
| SR-21 | 10 of 10; 95 of 96; 77 of 77 | Real run: same band as the expected answer; criteria matching; quotes found in the CV text | Real AI run report, 4 Dec, section 2 | Measured (10 pairs only) |
| SR-22 | $0.65 to $0.79 | Real AI cost to read 1,000 new CVs once | Extrapolated from the 10 measured calls | Projected |
| SR-23 | $10; $0.0152 | Whole AI budget; spent to date (the real run plus tests outside the product) | The owner's AI budget note; cost page on 4 Dec | Set (owner); measured |
| SR-24 | 15 of 23; 12 of 23 | Must steps passing for both clients: local stack (commit a9cad9f, mock AI, clean reset) and live (a34d92e) | Story run, round 003, 4 Dec, about 00:30 Vietnam time | Measured |
| SR-25 | 96.3%; 403 of 10,933 lines | Share of the back-end code in the shared core; lines in client modules | Gate 1 count of the build wave, 4 Dec | Measured |
| SR-26 | 100 CVs; 23 bilingual; 21 of 4 to 9 pages, 15 bilingual; 6 executive band; 1 copy and 2 same-person pairs; 3 bad files; 3 hidden instructions | The generated CV set, 50 per client | Fixture manifest, counted 5 Dec 01:25 | Measured (count of the set) |
| SR-27 | 18 pods; 42 branches, 6 main branches, 8 departments | Silico client pods; Carbon Bank units in the seed | Data room 0.1, 2.2 (18 pods); the owner's feedback row 3 for the bank's units | Quoted |
| SR-28 | 4.0 s for 3 CVs; 16.4 s for 10 CVs | Machine time of one upload run, upload received to finished, mock AI | Live, run-finished events and the numbers route, 4 Dec 17:45 (deployed 2e639e7) | Measured (test run, not a recruiter) |
| SR-29 | 5.5 s; 3.0 s; about 1.4 s | Link sent to the first answer (scripted reviewer); first shortlist change to link sent (script); upload to identity hidden, 3 CVs | Live, numbers route, 4 Dec 17:41 to 17:45 | Measured (script) |
| SR-30 | 0 | CV files opened as originals or sent by any route | Live, events "cv.original_opened" and "message.sent", 4 Dec 17:43. Holds because no route sends a file | Measured, with that limit |
| SR-31 | 4,055 events; 0 | Events the two sign-in users can read on live (2,162 and 1,893); email- or phone-shaped strings found | Telemetry drafter's scan, live, 4 Dec 17:45. Not the gate's own scan | Measured |
| SR-32 | 13 ms; 5, 5, 8, 8 and 5 clicks; 4 clicks; 3 clicks | Upload accepted; shortest clicks for clinic tasks Carbon Bank 1, 2, 3 and Silico 2, 3 walked on live (task 2 also needs a typed reason; tasks 3 count to the link sent); Carbon Bank route from the runs page to one AI call; an override from the list | Clinic walk by the drafter, live, 4 Dec 17:30 to 17:45, headless browser | Measured (floor, not a recruiter) |
| SR-33 | 8 clicks; 60%; 15 minutes; 20 characters; 3 probes | Clinic pass lines: task 1 clicks (guess); quotes judged right (owner: 10 to 40% wrong is fine on mock data); time to send a shortlist (0.25 hours); override reason length (agent); security probes | Validation plan, 5 Dec | Set (agent guess or owner) |
| SR-34 | 14 | The owner's feedback rows shipped before the clinic, with commits | Change log, section 2 | Measured (count) |
| SR-35 | 116 against 673 | AI calls listed for Carbon Bank on the calls page, against the count on the operations page, same time | Live, 4 Dec 17:44. A signal, not explained; server-fix-3 later changed operations to count what the caller may see | Measured |
| SR-36 | 12 of 14; 2 of 14 | Statement numbers that are projected; measured with a limit | Trace table, 5 Dec 00:45 | Count |
| SR-37 | 5 of 6 | Clinic tasks walked to the end on live | Clinic sheet, 5 Dec | Measured |
| SR-38 | 10 issues open | Story fails still open on 5 Dec (rows 28, 30, 31, 33 to 39 of the issue list; 27, 29, 32 closed) | Issue list, 5 Dec | Count |
| SR-39 | $0.001251 in 4.5 s; $0.000468 in 2.9 s; 9 of 9 | One CV followed per client on the real run: Carbon Bank pair "P08" (risk job, strong), Silico pair "P39" (React job, strong); criteria as expected for the bank CV | Real AI run report, 4 Dec, section 2 table; events counted in its section 3 | Measured (local stack) |
| SR-40 | 14 rows, commits 42f58dd, a8d1e96, a4c32b3, 88639ff, 268d570, 8009833, 4e09e2a | Commits that shipped the owner's feedback rows on the Validation tab: sign-in cards (42f58dd, a8d1e96, a4c32b3, 88639ff, 268d570, 8009833); logo and text size, motion (42f58dd); seed and general schema, one user per client (8009833); one staff kind (88639ff, 8009833); no "demo" (a8d1e96); tags, bell, same-name cards, themes, CV in the page (4e09e2a) | Change log section 2, copied from the owner-feedback tracker | Record |
| SR-41 | 682 in, 1,397 out, 4,707 cached; $0.000814; 6,003 ms | One real AI call: a CV read on the cheapest model | AI spend ledger, line 19 of 21, run "pilot-003", 4 Dec 15:05:56 | Measured |
| SR-42 | 4031 | The stored event shown on the Telemetry tab: end of a 3-CV upload run | Live, events route, event 4031, read 4 Dec 17:45 (deployed 2e639e7) | Record |
| SR-43 | 4 to 5 tabs; 48 hours; 10 to 15; 5 to 10; 5 to 8 | Today side only: Silico browser tabs per upload; Carbon Bank job-board ZIP files expire; Carbon Bank CVs per chunked upload; PDFs in a Carbon Bank shortlist email; Silico finalists per shortlist | Session 6 handout: Silico flow 4 and the matrix row (tabs); Carbon Bank flow 3 (48 hours, 10 to 15); Carbon Bank flow 5, Silico flows 5 and 7 (shortlist sizes); data room 3.2 "small chunks" | Quoted |
| SR-44 | 14 of 23; 18 of 23; 15 of 23; 9 steps | Must steps passing for both clients; for Carbon Bank; for Silico; steps failing for either (AI check, override list wait on Silico, note and tags on a job, pod wall, employer in the anonymous view, erase, activity log filter, operations against cost, numbers panel) | Assignment check (gate 4), run 4 Dec 17:30 to 19:00 UTC, cold, on its own stack at commit efead90, mock AI. The live half was not run | Measured |
| SR-45 | 95.8%; 411 of 9,844 lines; 20 of 23 | Back-end code outside client modules; lines in modules; steps failing for the plain third client | Assignment check (gate 4), run 4 Dec 17:30 to 19:00 UTC, cold, on its own stack at commit efead90, mock AI, check 6 | Measured |
| SR-46 | 13 ms, 9 s, 10 events, 76 ms; 7 ms, 3 s | One CV followed per client by its id: Carbon Bank (5-page bilingual CV) accepted, run done, events of the run, the mock AI call; Silico (6-page bilingual CV) accepted, run done | Assignment check (gate 4), run 4 Dec 17:30 to 19:00 UTC, cold, on its own stack at commit efead90, mock AI, check 2, examples A and B | Measured |
| SR-47 | 72 characters | Reason length stored on the override event (the text itself sits apart) | Assignment check (gate 4), run 4 Dec 17:30 to 19:00 UTC, cold, on its own stack at commit efead90, mock AI, check 7, example E, event 452 | Measured |
| SR-48 | 12 characters; 72 hours; 2 people | Guest link password; link life; people on the opened masked shortlist | Assignment check (gate 4), run 4 Dec 17:30 to 19:00 UTC, cold, on its own stack at commit efead90, mock AI, check 4, example H, events 485 to 488 | Measured |
| SR-49 | 0 rows | A branch manager's search for an executive-pay-band CV; a direct read answered "Nothing found" | Assignment check (gate 4), run 4 Dec 17:30 to 19:00 UTC, cold, on its own stack at commit efead90, mock AI, check 8, example I, events 474 and 475 | Measured |
| SR-50 | 25 s | Time watched with the AI switched off: the run page said only "Running" | Assignment check (gate 4), run 4 Dec 17:30 to 19:00 UTC, cold, on its own stack at commit efead90, mock AI, check 9, example L | Measured |
| SR-51 | 0 hits; 515, 3,302 and 2,313 rows; 144 | Personal-data scan of stored events, AI usage rows and AI call rows (with request text); stored AI request texts holding a seeded employer name | Assignment check (gate 4), run 4 Dec 17:30 to 19:00 UTC, cold, on its own stack at commit efead90, mock AI, check 15, example N | Measured |
| SR-52 | 1.4 s; 1.1 s | Live site: from a click to its line on the activity log, Carbon Bank and Silico | Assignment check (gate 4), run 4 Dec 17:30 to 19:00 UTC, cold, on its own stack at commit efead90, mock AI, check 17, example P | Measured |
| SR-53 | 13 of 18; 4; 1 | Assignment check lines passed (3 of them with a limit); failed (story run, shared core with the third client, the vetoes, the recovery path); not run in part (clinic walks) | Assignment check (gate 4), run 4 Dec 17:30 to 19:00 UTC, cold, on its own stack at commit efead90, mock AI, Part 1 | Count |
| SR-54 | 5 clicks; 6 clicks | Carbon Bank clinic tasks 1 and 2 walked by the assignment check on its stack (task 3 not finished by its walker; Silico not walked) | Assignment check (gate 4), run 4 Dec 17:30 to 19:00 UTC, cold, on its own stack at commit efead90, mock AI, check 13, example R | Measured (a script) |
| SR-55 | 4 of 22; 8 of 22; 10.25 of 36.5; 9.25 of 36.5; 19.5 of 36.5; 5 to 0 | Each statement's share of the time to cut, and the Carbon Bank switch total | Arithmetic on the quoted rows: 6 − 2 = 4 (SR-02) of 46 − 24 = 22 (SR-01); 7 − 3 = 4 (SR-05), 4 + 4 = 8; 11.5 − 1.25 = 10.25 (SR-04) of 40 − 3.5 = 36.5 (SR-03); 5.5 + 4 − 0.25 = 9.25 (SR-07); 9.25 + 10.25 = 19.5; 3 + 2 = 5 switches (SR-09) | Projected |
| SR-56 | 80% | Shared code line: one shared core with 80% or more code reuse, zero client forks | Session 6 deck, hard constraints (Week 3 brief) | Quoted |
