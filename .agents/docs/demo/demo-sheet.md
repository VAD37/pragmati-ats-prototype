Agent draft.

# Demo sheet: the short path a presenter walks live

For the owner on Monday 7 Dec, and for the clinic if a screen walk is wanted. Each step names the screen, what to do, and one line to say. The steps follow the story order of `tests/story/steps.ts` (the must steps of `d995f05:.agents/DONE.md`, section 3). It is not the whole story: the full run is `node tests/story/run.ts <base URL>`, and a filmed walk of the screens, 3 minutes at most, is `node tests/story/present.ts <base URL> --client carbon` (it changes nothing).

Written 5 Dec, 00:55 Vietnam time. The live site was `https://pragmati-demo.vad37.com` on commit `2e639e7`. The AI there is a mock: replies are ready-made and cost nothing. Say so first, then show the real-run figure in step 6.

## Before you start

| Check | How | Today (5 Dec, 00:44) |
|---|---|---|
| The site is up and on the pushed commit | `node scripts/deploy-check.ts --path /api/health` | Health answers, commit `2e639e7` |
| Both AI limits are above $0 | The AI cost page, each client | Carbon Bank $10.00. **Silico $0.00**: uploads of new CVs fail with "The AI budget is used up". Set it back on the AI cost page before showing Silico |
| Seeded data is there | The Jobs list is not empty for both clients | Carbon Bank 13 jobs, Silico 11 |
| Rehearsal leftovers | Jobs named "Clinic rehearsal ..." exist on both clients (made 5 Dec for the clinic walk) | Show or ignore; do not delete |

## Reset and seed commands

| What | Command | Notes |
|---|---|---|
| Reset, local | `docker compose run --rm init reset` | Empties the tables, loads the seed again. Keeps AI spend, stored AI replies and the golden set. Source: `.agents/docs/architecture/system-map.md`, section 8 |
| Reset, live | `docker compose --env-file .env -f deploy/compose.yml -p pragmati run --rm init reset`, on the node over ssh | Not a route; nobody on the public site can wipe it. Do not run during a clinic. A push that changes `db/schema.sql` also wipes the live data |
| Seed jobs and CVs through the product's own routes | `node scripts/seed-demo.mjs http://localhost:8080` | Per client: 2 jobs, 20 CVs, the first run |
| Real volumes | `node scripts/seed-volume.ts [base URL] --client carbon --count 125` | Never against the live site with the volume set (`tests/story/CLAUDE.md`) |

## The walk

Signed in as each client's one user: Carbon Bank (Khanh Bui) or Silico (Huy Tran). Do the Carbon Bank pass first, then repeat the steps marked both on Silico.

| # | Story step | Screen and action | Say (one line) | What is stored, to point at |
|---|---|---|---|---|
| 1 | Sign in | The two client cards: "Open Carbon Bank" or "Open Silico" | "One core, two clients. Each has its own logo, words and rules." | A session; the client's own settings |
| 2 | Step 1, both | Jobs, New job, pasted text, Create job; the drafted criteria; Confirm criteria | "The AI drafts, you confirm. Nothing is screened before you do." | `job.made`, `criteria.drafted`, `criteria.confirmed` with the user |
| 3 | Steps 2 and 3, both | The job, Upload CVs, choose files, Upload; Watch this run | "Accepted in milliseconds. Five stages, and the recruiter keeps working." | `run.received`, stage events; accept time on the page (13 ms on 5 Dec). Repeats are skipped: the run page counts them |
| 4 | Step 4, both | Activity log: the "Hidden before the AI" lines, click one | "Names, phones, emails and employers are replaced before any AI call, and the log says how many." | `cv.identity_hidden`, a count by kind. No text of a person |
| 5 | Step 5, both | Open the job's list; click a CV; Read the CV | "Four bands, a quoted line for each criterion, and the line is highlighted in the CV. The AI never rejects." | `cv.scored`: band, model, tokens, cost, reused. Quotes are copied from the CV text |
| 6 | Step 6, both | AI cost page; See every AI call | "Cost per CV and per run, measured. The old system's $4.12 a run is quoted from the handout, not measured here." | The AI usage rows. Say: "Live is a mock. The one real run, 10 CVs on the cheapest model, cost $0.000788 each, about 100 times under the $0.08 line" ([trace.md](../telemetry/trace.md), section 4) |
| 7 | Step 7, both | Change filters; Screen again | "Filters and a repeat run cost nothing: stored results are reused." | `list.filtered` and `run.repeated` with 0 new calls |
| 8 | Step 8 | AI check page | "How often the cheap model gives the same band as the best model." | On live it says no check has run yet. The 10-pair real run gave 10 of 10 same band (`d995f05:.agents/runs/003-build-all/ai-pilot-report.md`). Say that, not a live figure |
| 9 | Step 9 | A CV's Actions, Move up, a reason of 20 characters or more | "The recruiter can overrule the AI. Both values show, and the log names who." | `application.decided`: user id, old, new, reason length. The reason text sits apart |
| 10 | Step 11 | Not by sign-in. The sign-in lists one user per client, so no narrow user can be shown live | "A person who should not see gets nothing and a stored refusal." Show the stored `access.blocked` lines on the Activity log or run the story step 11 | `access.blocked` (2 on each client today) |
| 11 | Steps 12 to 14, both | The list: Add to the shortlist 3 times; Hide identity; Send for review; Send to 1 person; open the link in a private window, password, answer 3 | "One click hides identity at the client's level. The link and the password go in two separate messages. The reviewer needs no account." | `shortlist.changed`, `share.view_made`, `link.made`, `message.sent`, `link.opened`, `review.answered` |
| 12 | Step 15 | Open a link with a wrong password 5 times | "Five tries locks it. An ended or taken-back link is refused too." | `link.wrong_password`, `link.refused` (locked, ended, taken back) |
| 13 | Step 16, both | Home, the answer line, Confirm | "Nothing moves until the recruiter clicks. Carbon Bank goes to Ready for HR, Silico to Interview. Those stages are named, not built." | `review.confirmed`, `application.status_changed` |
| 14 | Steps P1 to P3 | Activity log (click a line for every stored field); Operations; Numbers | "Every number here is read from stored rows. A projection is labelled as one." | The route behind each: `GET /api/events`, `GET /api/ops`, `GET /api/numbers` |

Steps 10, 17 (erase a person), P4 (1,000 CVs) and P5 (the reset) are not on this path. Step 17's menu line reads "Erase this person, Later" on the Carbon Bank CV menu on 5 Dec; say nothing about it unless asked.

## One number per Impact Statement, with its source and step

Say the statement number and, in the same breath, say which kind it is. The rows are in [trace.md](../telemetry/trace.md), section 2, with the formula and the route.

| Statement | Say aloud | Kind | Source | Step |
|---|---|---|---|---|
| Flow 1, Carbon Bank | "Screening from 6 days to 2: that is the handout's figure and our target. What we measured is the machine: 3 CVs read, hidden, scored in 4 seconds." | 6 to 2: projected. 4 seconds: measured, mock AI | `.agents/docs/product/number-check.md` N2; `GET /api/numbers`, `cb_screening_time` | Story steps 2 to 5 |
| Flow 1, Silico | "Screening from 11.5 hours a batch to 1.25: the handout and our target. Measured on 5 Dec, 10 CVs in 16 seconds." | 11.5 to 1.25: projected. 16.4 seconds: measured, mock AI | N4; `si_screening_time` | Steps 2 to 5 |
| Flow 2, Carbon Bank | "Shortlist review from 7 days to 3: the handout and our target. We cannot measure a bank manager's days today. A scripted reviewer answered 5.5 seconds after the send." | 7 to 3: projected. 5.5 seconds: measured on a script | N6; `cb_shortlist_review` | Steps 13 to 16 |
| Flow 3, Silico | "Sending a shortlist from 9.5 hours to 0.25: the deck's figure and our target. From the first person added to the link sent took 3 seconds on a script." | 9.5 to 0.25: projected. 3.0 seconds: measured on a script | N9; `si_packet_time` | Steps 12 to 13 |

Never say a days-saved or hours-saved figure is measured, and never say the margin floor of 65% is reached (`.agents/docs/product/flow-2-bank-intake-and-review.md`, last line). Two figures are measured by a real run and may be said as measured: the cost per evaluation ($0.000788 on 10 pairs, `evals/ledger.jsonl`) and, if asked, the count of CV files that left the product through a download: 0, with the limit that no route can send one ([trace.md](../telemetry/trace.md), rows 2.CB.4 and 3.SI.4).

## What is left out, and said so

From `d995f05:.agents/DONE.md`, section 6 (line 288), say these before anyone asks:

- Running or showing the old system. The flow sheets quote the handout for "today".
- Approving a hiring request and the Excel tracker it replaces: the largest Carbon Bank stage (10 of 46 days) stays. So this set alone does not bring Carbon Bank back to the 65% margin floor, and no statement claims it does.
- More than one approver, and any step for the risk committee. The bank manager answers for the committee.
- Job-board connections: a source is a label on the upload. The mock import modules stand in.
- Bench roll-off, the cross-pod search and pod locks. This is the largest Silico stage (12 of 40 hours). Silico's recruiter will ask for it first.
- Interview scheduling, offers, payroll and the bench system. "Ready for HR" and "Interview" are named, not built.
- Dashboards for managers, and reading scanned images.
- The production controls of the data room that no step needs (`.agents/docs/decisions/008-data-room-security-items-left-out.md`).
- Real AI on live: the live AI is a mock, and a real run is made once per data set. The real result is the 10-pair pilot.

## Signals found while writing this sheet

These are readings, not conclusions, from the walks on 5 Dec:

- Silico's AI limit on live is $0.00 (see "Before you start").
- The Silico library cards show "[EMPLOYER]" in some job titles.
- The numbers panel shows 0.0 days for a run of a few seconds, because it rounds to four decimals in days.
- The calls count on `GET /api/ai/calls` (116 for Carbon Bank) and on `GET /api/ops` (673) differ; the first lists what the user may see.
- No event stores the screen action (`ui_trigger`) or a collision block. Both are fields the brief names.
