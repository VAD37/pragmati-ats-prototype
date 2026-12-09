Agent draft.

# Validation plan (Artifact 11)

Written 5 Dec, the day of the clinic. It answers the brief's first two lines for Artifact 11: a plan for two audiences, and hypotheses with a pass or fail number and what changes if one fails (`sources/session6/week3-delivery-brief.md:88-89`). The tasks and questions are in [clinic-hands-on.md](clinic-hands-on.md) and [clinic-questions.md](clinic-questions.md). What came out of the clinic goes in [change-log.md](change-log.md).

How to read the numbers. A pass line marked "source" comes from the course files or the owner. A pass line marked "guess" is the drafter's: no source gives it, so it is a starting point the owner may move. Nothing here is a result. No recruiter has seen the product yet.

## 1. Two audiences

The brief splits them: decision stakeholders (ROI, CISO or CTO) and daily recruiters (UX, speed, trust) (`sources/session6/week3-delivery-brief.md:88`).

| | Decision makers | Daily recruiters |
|---|---|---|
| Who | Thao Vu (Carbon Bank HR, the buyer), Hoang Le (Carbon Bank CISO, veto), Mai Truong (Silico talent, the buyer), Jason Dang (Silico CTO, veto) (`sources/workspace/00-problem.md:16`) | One Carbon Bank recruiter or recruitment-operations power user, one Silico offshore technical recruiter (`sources/session6/week3-delivery-brief.md:102-105`) |
| When | Not stated. The brief fixes the Saturday clinic for the two recruiters (line 10) and a live review on Monday 7 Dec (line 13). Whether the four decision makers are in a session at all, and who plays them, is open | Saturday 5 Dec, morning (line 10) |
| What they must see | The hard vetoes the brief names: the CISO's row-level security, the CTO's HTTP 422 (uploads that fail), the ChatGPT ban and `v14.xlsm` (`sources/session6/week3-delivery-brief.md:43`); the AI frozen after executive pay leaked to branch managers (`sources/session6/flows-handout-text.md:258`). In product terms: no identifying detail and no executive pay band reach the AI, no read crosses a unit wall, big uploads do not fail, and Silico runs with no HR system. The cost per evaluation against $0.08. Each Impact Statement number traced to a step and a stored event. Which numbers are measured and which are projected | Their own daily steps done on the product: upload CVs, read the AI's band and its quoted evidence, change a band, send a shortlist, read the log |
| What we validate with them | Whether the evidence answers their veto and their money question; whether they accept the projected numbers as projected; whether they ask for a next step | Whether they finish the tasks unaided, how many clicks and seconds, whether they reach for Excel, Outlook, Word or Slack, whether they trust the quotes, whether they can override |
| What we show | [demo-sheet.md](../demo/demo-sheet.md): the log, the numbers panel, the AI cost and AI check pages, the blocked read, the refused links. The trace table [trace.md](../telemetry/trace.md) | The live site, signed in as their client's user, doing the tasks in [clinic-hands-on.md](clinic-hands-on.md) |
| What they will test (brief) | Carbon Bank: does the prototype stop them opening Excel; can they trust the AI's citations; does the committee review work without a 403. Silico: find a rolling-off engineer in seconds; does one-click anonymization beat Word editing; are multi-pod locks impossible to miss (`sources/session6/week3-delivery-brief.md:104-105`) | (same lines: those are the recruiters' tests) |

Two of Silico's three tests cannot be run, because the work is left out on purpose: the bench roll-off search and the pod locks (`d995f05:.agents/DONE.md`, section 6; `.agents/docs/product/selection-sheet.md`, "What this set gives up"). The plan does not pretend otherwise. They stay in the questions sheet as questions about the last time, so the answer still tells us whether they matter.

The clinic format is not known. The teacher called Saturday a "deep dive", which may mean questions only (`d995f05:.agents/DONE.md`, default 19). Both sheets are ready. Agent personas may be run for rehearsal only; anything they say is labelled simulated and is never counted as a result.

## 2. Hypotheses: daily recruiters

Each is measured in the clinic by the facilitator unless it says "stored events". Clicks and seconds are written on the sheet by hand. Stored events can be read from the log page after the session, which also fixes the true time between two actions.

| # | We assume | Pass | Fail | How it is measured | Reading today | If it fails, we change |
|---|---|---|---|---|---|---|
| R1 | A recruiter can upload CVs to a job and see who fits, with no help | Task 1 finished unaided by both recruiters, in 8 clicks or fewer (guess; the drafter's own walk took 5) | Anyone needs a hint, or goes above 8 clicks | Facilitator counts clicks, notes seconds, notes where they stopped, tally of hints given | Walked once on the Carbon Bank site: 5 clicks, 9.5 s script-paced | The upload page and the step after it (where the recruiter stopped) |
| R2 | The product stops the detours | 0 times a recruiter reaches for Excel, Outlook, Word or Slack across the 3 tasks (source: the brief's question, "does the prototype actually stop them opening Excel", `week3-delivery-brief.md:104`) | 1 or more | Facilitator writes each reach, with the step | Not measured | The step where they reached out: add the missing thing or move it |
| R3 | The recruiter trusts the AI's quotes | The recruiter judges 60% or more of the quotes they check (up to 3 per CV, 2 CVs) as the right line for the criterion (source for 60%: `d995f05:.agents/DONE.md`, default 44; the owner accepts 10 to 40% wrong on mock data) | Under 60%, or they say they would not use the band without opening the CV every time and do open it | Facilitator tallies "right", "wrong", "cannot tell" for each quote | On 10 real-AI pairs, 77 of 77 quotes were found in the CV text and 95 of 96 criteria matched the expected answer (`d995f05:.agents/runs/003-build-all/ai-pilot-report.md`, section 2). That counts text found, not the recruiter's agreement | What the AI quotes (more lines, or the line with its neighbours), or how the quote is shown |
| R4 | The recruiter can override the AI and the product logs who did it | Task 2 override done unaided in 4 clicks or fewer, with a reason of 20 characters or more; and the stored event names the user (source: `sources/workspace/03-traps.md`, trap 6; `DONE@d995f05` default 44 for the 20 characters) | Needs help, or the event has no user | Facilitator counts clicks; after the session read `application.decided` on the log: `actor_user_id` set, reason text not in the event | Walked once: 3 clicks from the list plus the typed reason. The stored event holds the user id and the reason length only | The Actions menu or the reason box |
| R5 | Sending a shortlist is quick | From the first person added to the link sent: 15 minutes or fewer (source: the statements' 0.25 hours, `.agents/docs/product/flow-3-silico-anonymous-shortlist.md`, line 88) | Over 15 minutes | Facilitator's clock, and the stored events: `shortlist.changed` to `link.made` | Walked: 8 clicks, 6.4 s script-paced. Stored: 3.0 s | The send dialog or the hide-identity step |
| R6 | Silico: one click hides everything that identifies a person | The recruiter finds 0 names, phones, emails, profile links or employers in the anonymous view of 3 people (source: no tolerance for a link showing more than its level, `DONE@d995f05` default 44) | 1 or more found | The recruiter reads the "before and after" view and the guest page; facilitator tallies what they find | The story run scans for planted details and finds 0 (not re-run by this drafter). The measured miss rate on real CVs is on the page, not read here | The anonymizer lists |
| R7 | Carbon Bank: the reviewer opens the masked link without a refusal | 0 refused opens when the password is right, across all opens at the clinic (source: today 71% of committee clicks fail, N26 in `.agents/docs/product/number-check.md`) | Any refusal with the right password | Stored events: `link.opened` against `link.refused` for that link | Walked: the guest opened, answered 3 people, 0 refused | The link and password handling |
| R8 | The recruiter finds the AI run when something looks wrong | Task 3 finished unaided: the recruiter names the model, tokens and cost of one CV's AI call, from the product alone | Cannot find it, or needs a hint | Facilitator counts clicks and hints | Walked: 4 clicks from the Runs page on the Carbon Bank site | The route from a CV or a run to its AI calls |
| R9 | Silico: bench roll-off search and pod locks matter more than what we built | Not testable. Left out | None | Question only (see [clinic-questions.md](clinic-questions.md)): did they search for a rolling-off engineer in the last month, and what did they do | None | If the answer shows a weekly use, the owner reopens the selection |

## 3. Hypotheses: decision makers

| # | We assume | Pass | Fail | How it is measured | Reading today | If it fails, we change |
|---|---|---|---|---|---|---|
| D1 | The security vetoes are cleared by what the product does | Every probe the CISO or CTO chooses is refused or hidden. At least 3 probes: a branch manager looking for executive pay (Carbon Bank), a recruiter in one pod looking for a person fenced to another (Silico), a wrong password five times. No tolerance (`DONE@d995f05` default 44) | One probe gets through | Facilitator logs each probe and the answer; stored events `access.blocked`, `link.refused` | The story run steps 11 and 15 exist for these. Not re-run by this drafter | The row filter or the link rule, before anything else |
| D2 | The AI costs far under the line | Cost per evaluation at or under $0.08 (source: `week3-delivery-brief.md:24`) on the real run | Above $0.08 | `evals/ledger.jsonl`: 10 calls, $0.007875, $0.000788 each; arithmetic in [trace.md](../telemetry/trace.md), section 4 | $0.000788 per evaluation, about 101 times under. Ten pairs, reads only | The model, the prompt cache, or the number of calls |
| D3 | Each number can be traced | The presenter finds, for 3 numbers the decision maker picks at random from [trace.md](../telemetry/trace.md), the step, the stored events and the route, in 1 minute each (guess; source for the rule: the brief's "live audit test", `week3-delivery-brief.md:72`) | Fewer than 3 of 3 | Stopwatch | Not measured | The trace table or the log page filters |
| D4 | Projections are never shown as measured | 0 numbers on screen labelled "measured" that the trace table marks projected (source: `sources/workspace/03-traps.md`, trap 5) | 1 or more | The numbers panel against the trace table, row by row | The route labels each figure quoted, target, measured or projection (read 4 Dec 17:41 UTC). 12 of 14 statement numbers are projected | The label on the page |
| D5 | The cheap model agrees with the best model often enough | Same band as the golden set in 60% or more of pairs (source: `DONE@d995f05` default 44) | Under 60% | The AI check page | 10 of 10 same band on the 10-pair real run. The AI check page on live shows "No check has run yet" (read 4 Dec 17:41 UTC); the 60-pair golden set is not run | The prompt, the tags, or the criteria design |
| D6 | The buyer wants the next step | At least 1 request that costs them something (a date for a pilot, a sample of their own data, an introduction to their CISO or CTO) per decision maker present. Compliments do not count (Mom Test; `week3-delivery-brief.md:90`) | Only compliments or no request | Facilitator writes each request word for word | None | The pitch and the ask, not the product |

## 4. What each result changes next

The change log ([change-log.md](change-log.md)) holds each remark and its decision. A hypothesis that fails goes in the "If it fails" column of its row; a pass changes nothing. The drafter does not decide which failures to adopt. That is the owner's, with the real remarks in hand.

## 5. Order on the day

1. Decision makers first, if they come: D1 to D4 on the demo sheet.
2. Each recruiter alone, on their own client: the three tasks in [clinic-hands-on.md](clinic-hands-on.md), then the questions. Do the questions before the tasks if the recruiter is shy of the screen: what they did last time is not shaped by the product.
3. After: read the log for the stored times and counts, fill in the "Reading" cells, then the change log.

## 6. Limits of this plan

- The brief gives no thresholds. Every pass line marked guess is the drafter's.
- All times and clicks measured so far are the drafter's own, script-paced, on mock AI data. A recruiter will be slower.
- The live AI is a mock. A recruiter sees ready-made replies, so R3 is a test of how the evidence is shown, not of the real model's quality. The real-model result is the 10-pair pilot only.
- Two recruiters are two data points. A pass or fail here is a signal, not a rate.
