Agent draft.
---
tab: Prototype
id: a10
status: draft
---

# 10 Prototype: three flows, built and running

The task: pick 3 of the 20 hiring flows in the Session 6 handout as a balanced set (one shared by both clients, one for Carbon Bank, one for Silico), redesign each, write one Impact Statement per flow and per client, and build the three as a working prototype with a real back end and mocked outside systems.

## The three picks

All 20 flows were scored on four criteria, each 1 to 5. Impact = 0.35 × AI cost and proof + 0.30 × hours and outside tools removed + 0.20 × security + 0.15 × shared between clients ([weights](#ref-SR-17)). The weights follow the owner's order; the numbers are an agent default.

| Pick | What it fixes | Flows | Impact score | Runner-up |
|---|---|---|---|---|
| 1. Shared anchor | Bulk upload that does not time out. The AI reads the whole CV, quotes its evidence and costs little. Identity is hidden before the AI call. Nobody sees another pod's or pay band's data | Carbon Bank flow 4 and Silico flow 4, CV screening | [5.00 and 5.00](#ref-SR-18) | Pool governance, the highest shared pair not picked |
| 2. Carbon Bank | CVs from several sources in one place, each with its source. Notes and tags next to every CV and job. The shortlist goes to the bank manager by a protected link and the answer is tracked | Carbon Bank flows 3 (intake) and 5 (review) | [3.10 and 3.95](#ref-SR-18) | Dual approval |
| 3. Silico | One-click anonymous CVs. The shortlist goes to the client by a protected link. The client decides on the page | Silico flows 5 (anonymizer) and 7 (client shortlist) | [3.80 and 3.65](#ref-SR-18) | Pool governance |

**Why this set.** Pick 1 is the only pair that scores top on all four criteria, and it carries both security vetoes (pay bands leaking to branch managers; data crossing pods). Picks 2 and 3 reuse its upload, identity hiding and link, so the shared core is proved twice. A pair of twin flows counts as one pick, and two neighbour flows in one slot follow the deck's own worked example (Silico flows 5 and 7).

**What the set gives up.** Carbon Bank's approval tracker in Excel stays: the largest stage ([10 of 46 days](#ref-SR-14)), and a named veto. Silico's bench roll-off and cross-pod search stay: its largest stage ([12 of 40 hours](#ref-SR-14)). Pod locks stay. So no statement claims the [65% margin floor](#ref-SR-12).

## The flows

Each flow: the steps today with every detour to an outside tool struck through, the steps after, the mechanism, and what happens when it fails. Days and hours are the handout's figures.

### Flow 1, shared: bulk upload and AI screening

| Today, Carbon Bank | Today, Silico |
|---|---|
| The AI cuts each CV at [4,096 characters](#ref-SR-10); senior CVs lose pages 2 to 4 | Uploads above [25 CVs](#ref-SR-10) time out |
| The security chief froze AI screening after pay bands leaked to branch managers | <del>Split uploads across [4 to 5 browser tabs](#ref-SR-43) and local folders</del> |
| <del>Open every PDF one by one</del> | Filter re-runs cost [$4.12 a run](#ref-SR-11); notes leak across pods |
| <del>Type pass, hold or reject into an Excel sheet</del> | <del>Ignore the scores, read every PDF, rank by hand in Excel</del> |

**After.** The recruiter makes a job and confirms the criteria the AI drafted. Uploads CVs in batches or one ZIP; they are accepted at once and a run inbox shows each stage. Repeated files are skipped; one person from two sources is one record. Identity is hidden before any AI call. The AI reads each whole CV once; each CV gets a band and, per criterion, met, partly met or not found, with a quoted line. Cost shows per CV and per run. Filters and repeat runs re-sort with no new AI cost. The recruiter moves or rejects a CV with a reason; the AI never rejects. A user outside the client, pod or pay band finds nothing. Outside tools after: 0.

| Mechanism | What it does |
|---|---|
| Background queue | The upload answers at once (HTTP 202); workers read, hide, score and store each CV |
| Whole-CV reading | No character cut; pages read are counted against pages in the file |
| Identity hiding | Rules and lists replace names, phones, emails and ID numbers before any AI call. No AI call is used to hide |
| Profile and facts | Each CV is read once into a profile, stored per client and reused for every job |
| Fit per criterion | The cheap model answers met, partly met or not found, with a quote; code works out the band |
| Budget guard | Every call is priced and stored; at the budget limit the call is refused |
| Fence | Client, pod and pay band are enforced in the database on every query |

| Failure | What the user sees | Recovery |
|---|---|---|
| Part of a CV cannot be read | Pages read out of pages in the file | The recruiter opens that CV by hand |
| One person merged wrongly | One record with two sources | The recruiter splits it |
| The AI budget is used up | "The AI budget is used up. Screen this CV by hand." | The recruiter carries on by hand |
| The AI service fails mid-run | Designed: the run shows the failure. Checked on an earlier version: the screen said only "Running"; not re-checked on live (the switch cannot be reached there) | The run waits and carries on (checked: it does) |

**Leading indicator:** screening time per batch.

### Flow 2, Carbon Bank: intake from many sources, and the bank manager's review

| Today |
|---|
| <del>Log into each job board daily, download ZIP files that [expire in 48 hours](#ref-SR-43)</del> |
| <del>Keep CVs in a local folder on the remote desktop; lost when it resets</del> |
| <del>Type names, phones and sources into a personal Excel sheet; find duplicates by eye</del> |
| <del>Upload [10 to 15 at a time](#ref-SR-43), because [more than 25](#ref-SR-10) times out</del> |
| The share link gives the risk committee "access denied": [71% of clicks fail](#ref-SR-15) |
| <del>Email [5 to 10 unredacted PDFs](#ref-SR-43) with ID numbers, phones and pay, plus an Excel shortlist</del> |
| <del>Copy the answers from separate email threads back into Excel</del> |

**After.** The recruiter uploads batches from two job boards and referrals; each batch carries its source and each CV its consent time. One person from two boards is one record. Notes and tags sit on CVs and jobs, with a filter by tag. The recruiter adds 5 people to the shortlist and hides ID number, phone and pay with one click; the name shows. A masked link goes to the bank manager; the short link and the password go out in two separate messages. The manager answers yes, hold or no per person, with no account. The answer shows in "Needs you"; the recruiter confirms; accepted people move to "Ready for HR", which is named and not built. Outside tools after: 0.

| Mechanism | What it does |
|---|---|
| Source label | A label on each upload batch, from a list per client |
| Duplicate check | Same file: skipped. Same person by email or phone: one record, every source kept |
| Notes and tags | On a CV, a job and the link between them. Never sent to the AI, never shown on a link |
| Masked view | Name, role history and certificates show; ID number, phone and pay are hidden |
| Protected link | Random link code and password, stored as hashes. [5 wrong tries lock it; it ends at 72 hours](#ref-SR-16). The recruiter can take it back. Every open is logged |

| Failure | What the user sees | Recovery |
|---|---|---|
| Wrong password 5 times | "This link is locked" | The recruiter sends a new link |
| Link older than 72 hours | "This link has ended" | The recruiter sends a new link |
| Link sent to the wrong person | The recruiter takes it back; it is refused | The recruiter sends a new link |
| One person merged wrongly from two boards | One record with two sources | The recruiter splits it |

**Leading indicator:** shortlist review time, and tool switches.

### Flow 3, Silico: one-click anonymous CVs, and the client's review

| Today |
|---|
| <del>Gather [5 to 8 raw finalist PDFs](#ref-SR-43) in local files</del> |
| Public ChatGPT is banned for CVs, and nothing in the product replaces it |
| <del>Copy skills into a Word template and delete personal details by hand: [20 to 40 minutes a CV, 5.5 hours a batch](#ref-SR-06)</del> |
| <del>Save the anonymous PDFs locally with no check; phones and GitHub links slip through</del> |
| The share link gives the client "access denied" |
| <del>Attach the PDFs in client Slack or email across [18 client channels](#ref-SR-27)</del> |
| <del>Collect the client's answer from Slack or email; the PDFs are never taken back</del> |

**After.** The recruiter adds 5 people to the job's shortlist. One click hides names, phones, ID numbers, emails, profile links and employer names; the original stays stored. The link goes to the client manager at the anonymous level only, with the password in a second message. The client answers yes, hold or no per person on the page. The answer shows in "Needs you"; the recruiter confirms; accepted people move to "Interview", named and not built, and a Silico module hides them from other pods. Outside tools after: 0.

| Mechanism | What it does |
|---|---|
| Anonymizer | Rules and lists replace the six kinds of detail. No AI call |
| Anonymous level only | A Silico client link can show only the anonymous version |
| Pod fence | Each link and shortlist belongs to one pod; other pods cannot open it |
| Silico module | Listens for "accepted" and hides that person from other pods |

| Failure | What the user sees | Recovery |
|---|---|---|
| A detail is missed by the anonymizer | The measured miss rate on the page | The recruiter takes the link back |
| Wrong password, ended or taken-back link | A plain refusal | The recruiter sends a new link |

**Leading indicator:** time to send a shortlist, and tool switches.

## Impact Statements

In the course wording. Every days or hours figure is the case's own figure and target, so each statement ends "projection". What the prototype measures beside each is on the Telemetry tab.

**Flow 1, Carbon Bank.** By implementing bulk upload with whole-CV AI screening, quoted evidence and identity hidden before the AI call for the Carbon Bank recruiter, we eliminate the hand scan of every PDF and the Excel shortlist sheet, improving screening time from [6 days to 2](#ref-SR-02), driving [4 of the 22 days](#ref-SR-55) Carbon Bank must cut to bring time-to-offer from [46 days to 24](#ref-SR-01) (projection).

| Step maths | Value |
|---|---|
| Removed: the hand PDF scan and the Excel notes | [2 outside tools to 0](#ref-SR-09) |
| Stage "Manual CV Scan" | [6 days to 2](#ref-SR-02): minus 4 days |
| Days to cut in all | [46 minus 24 = 22](#ref-SR-01) |
| Share this flow gives | [4 of 22](#ref-SR-55) |

**Flow 1, Silico.** By implementing bulk upload with whole-CV AI screening, quoted evidence and stored results for the Silico offshore recruiter, we eliminate split uploads across browser tabs and hand ranking in Excel, improving bulk ingest and screening time from [11.5 hours a batch to 1.25](#ref-SR-04), driving [10.25 of the 36.5 hours](#ref-SR-55) Silico must cut to bring JD-to-shortlist from [40 hours to 3.5](#ref-SR-03) (projection).

| Step maths | Value |
|---|---|
| Removed: split uploads and hand ranking | [3 outside tools to 0](#ref-SR-09) |
| Stage "Bulk Ingest and AI Scan" | [11.5 hours to 1.25](#ref-SR-04): minus 10.25 hours |
| Hours to cut in all | [40 minus 3.5 = 36.5](#ref-SR-03) |
| Share this flow gives | [10.25 of 36.5](#ref-SR-55) |

**Flow 2, Carbon Bank.** By implementing sourced bulk intake with one record per person, notes and tags in the product, and a protected masked shortlist link for the Carbon Bank recruiter and bank manager, we eliminate the local folder, the personal Excel sheet, chunked uploads and the Outlook packet of unredacted CVs, improving shortlist review time from [7 days to 3](#ref-SR-05) and tool switches from [5 to 0](#ref-SR-55), driving [4 more of the 22 days](#ref-SR-55) Carbon Bank must cut to bring time-to-offer from [46 days to 24](#ref-SR-01) (projection), with [0 CV files sent by email](#ref-SR-30).

| Step maths | Value |
|---|---|
| Removed at intake: local folder, personal Excel, chunked uploads | [3 switches to 0](#ref-SR-09) |
| Removed at review: Outlook packet, Excel answers | [2 outside tools to 0](#ref-SR-09) |
| Switches in all | [3 + 2 = 5, to 0](#ref-SR-55) |
| Stage "Shortlist and Risk Gate" | [7 days to 3](#ref-SR-05): minus 4 days |
| Share this flow gives | [4 of 22; with flow 1, 8 of 22](#ref-SR-55) |
| Intake lag | [2 to 4 days](#ref-SR-08) today; days saved unknown, so not in the statement |
| CV files sent by email | Measured: [0 files](#ref-SR-30), because no route sends a file |

**Flow 3, Silico.** By implementing one-click anonymous CVs and a protected anonymous shortlist link for the Silico recruiter and the client manager, we eliminate hand redaction in Word and the PDF packet sent over Slack and email, improving time to send a shortlist from [9.5 hours to 0.25](#ref-SR-07) and tool switches from [4 to 0](#ref-SR-09), driving [9.25 of the 36.5 hours](#ref-SR-55) Silico must cut to bring JD-to-shortlist from [40 hours to 3.5](#ref-SR-03) (projection), with [0 CV files sent outside the product](#ref-SR-30).

| Step maths | Value |
|---|---|
| Removed: Word redaction and local PDFs | [5.5 hours](#ref-SR-06) |
| Removed: the Slack and email packet | [4 hours](#ref-SR-07) |
| Today in all; after | [5.5 + 4 = 9.5 hours; 0.25 hours](#ref-SR-07) |
| Saved | [9.5 minus 0.25 = 9.25 hours](#ref-SR-55) |
| Switches | [4 to 0](#ref-SR-09) |
| Share this flow gives | [9.25 of 36.5; with flow 1, 19.5 of 36.5](#ref-SR-55) |

The handout's stage 5 figure for Silico (7.5 hours) is not used: it includes pod locks, which this set gives up. No statement claims the under-4-hours target or the 65% margin floor: 40 hours minus every hour in this set still leaves more than 4.

## What is built

One web app for both clients and a plain third client, on the same screens. The front end, back end and database are real; only outside systems are mocked.

| Part | Real or mocked | What it is |
|---|---|---|
| Screens | Real | React and TypeScript, served as static files |
| Back end | Real | Python and FastAPI: one image started as the web API, the background workers and the AI caller |
| Database | Real | PostgreSQL 15. The queue, the reuse store, the budget and the CV files are tables. Row filters enforce client, pod and pay band |
| Upload queue | Real | The upload answers HTTP 202 at once; workers take the files from a table. Accepted in [13 ms](#ref-SR-32) on the clinic walk |
| Guest link | Real | A short link plus a random password, in place of a guest token. Hashes only are stored |
| Sign-in | Mocked | The client's sign-in service: one user per client on the sign-in page |
| HR positions | Mocked | Carbon Bank's HR system: budgeted positions a bank job is tied to. Silico never calls it |
| Message box | Mocked | Mail to a person with no account: the link and the password, in two messages |
| AI | Mocked on live, real once | Same request and reply shape as the real model. Live runs the mock; [one real run of 10 CVs](#ref-SR-19) used the cheapest model |
| Bench system, payroll | Left out | Named on screen as the next stage, not built |

Each mock has fail switches (down, slow, and for the AI, budget and malformed reply), and the screen says what failed in plain words.

**Seeded data.** A generator makes [100 CVs, 50 per client](#ref-SR-26), from data-room facts: 23 bilingual, 21 of 4 to 9 pages (15 of them bilingual), 6 in the executive pay band, 1 byte copy and 2 people in two files, 3 bad files, 3 with a hidden instruction to the AI. Carbon Bank is seeded with its [42 branches under 6 main branches and 8 departments](#ref-SR-27); Silico with [18 client pods](#ref-SR-27), one CV fenced to one pod. No real person is in any file.

**Shared core and client modules.** The core names no client. Client behaviour is a module that listens to events, or a row of settings.

| Shared core | Carbon Bank module and settings | Silico module and settings |
|---|---|---|
| Jobs and criteria, upload queue, reading, identity hiding, scoring and bands, stored results, budget guard, decisions, notes and tags, shortlist, protected link, guest page, "Needs you" and "Waiting", erase, activity log | A job is tied to a budgeted HR position. Pay-band fence. Link level: masked. Reviewer: bank manager. Next stage: "Ready for HR" | No HR system. Pod fence. Link level: anonymous only, employers hidden. Reviewer: client manager. Next stage: "Interview". Module hides an accepted person from other pods |

Share of the back-end code outside client modules: [95.9% (411 of 10,139 lines in modules)](#ref-SR-58), against a line of [80%](#ref-SR-56), and no client name in the core. The plain third client, with no module, makes a job, has a golden set and a round on its AI check page, and passes [20 of its 23 steps on live; 1 fails, 2 skip](#ref-SR-68). The one fail is the story's own text check on that page, held until after the clinic.

**The screens.** Taken from the live site on 5 Dec at about 01:28 Vietnam time, read only, right after a reset and seed; synthetic data and a mock AI.

![The sign-in page: one card per client, the plain third client included](img/sign-in.jpg)

*Sign-in · three clients on one core, one card each*

![Carbon Bank's home page: counts, answers waiting, fit across jobs](img/carbon-home.jpg)

*Carbon Bank home · the client's own name, units and colour on the shared screens*

![Silico's jobs list: each job tied to a client pod, with its fit bar](img/silico-jobs.jpg)

*Silico jobs · each job belongs to a client pod*

## End-to-end proof

The assignment check ran the whole story cold **on the live site**, at 04:00 on 5 Dec, after a clean reset and the documented seed, with a mock AI. Two narrow reruns followed on live after the morning's fixes: the story for all three clients and the data scan [on one version](#ref-SR-68), then Carbon Bank's story and the scan again [on the next](#ref-SR-69); Silico was not rerun on the last. A first run on an earlier version, before the evening's fixes, passed [14 of 23](#ref-SR-57).

| What was checked | Result on live |
|---|---|
| The 23 must steps, both pilot clients | **Pass, 22 of 23.** Carbon Bank [on the last version](#ref-SR-69) and Silico [on the one before](#ref-SR-68) pass every must step that runs on live; the 23rd, the 1,000-CV volume run, is skipped on live by rule. 502 answers from the proxy: [not seen again in 4 story runs](#ref-SR-70); the cause is not found, so not called fixed |
| The plain third client | **Pass, but for one step.** It makes a job and passes [20 steps; 1 fails, 2 skip](#ref-SR-68). The fail is the story's own text check: the AI check page shows the golden set and round 1, and the story looks for wording the page does not use. Before the fixes: [14 pass, 7 fail](#ref-SR-57) |
| Mocks, the 202 queue, the guest link | **Pass.** Upload accepted in [10 ms](#ref-SR-59); the HR mock and the message box answered. The fail switches are internal only and were not flipped on live |
| Seeded data | **Pass.** 20 CVs per client after the seed, 56 bank units, 18 Silico pods; the executive-pay and fenced-person probes pass |
| The AI never rejects; a recruiter overrides | **Pass.** AI rejects 0; the override event names the user and stores the [reason's length](#ref-SR-60), not its text |
| The vetoes | **Pass.** The pod wall and the pay-band wall hold; Silico runs with no HR module; names, emails, phones, ID numbers and referees are masked. The scan of [10,188 stored rows finds 0 hits](#ref-SR-69). In the second run [one stored AI request kept a referee's name](#ref-SR-61) (made up, from the test data); fixed and re-proved, example below |
| The recovery path | **Pass, with limits.** An empty file is refused with a plain line; an unreadable file fails with a plain line and a "Save the name" control; a part-image PDF reads; at the AI budget limit the CV says "The AI budget is used up. Screen this CV by hand." The AI really down was not forced on live; on the earlier version the screen said only "Running" |

**One CV followed per client, by its id, on live.**

| Step | Carbon Bank: a branch-manager CV | Silico: a one-page DevOps CV |
|---|---|---|
| Upload | Accepted at once, [10 ms](#ref-SR-59); a repeated file in the same upload was skipped | Accepted at once |
| Run | Received, read, identity hidden, screened, done in [4 s](#ref-SR-59) | Done in [8.7 s](#ref-SR-59) |
| Band and evidence | Low fit, one must-have missing; a met criterion quoted from page 3 (a line on English, IELTS 7.8, in Vietnamese) | Partial fit; one criterion met and one partly met, each with its quoted line |
| Activity log | [12 events](#ref-SR-59) for the run, ending in "run finished" | Events of the run, ending in "run finished" |
| AI calls | One mock call row with model, tokens, cost $0 and [74 ms](#ref-SR-59); one stored reply reused | Two mock read rows, [57 and 43 ms](#ref-SR-59), cost $0 |

**What the AI receives.** A made-up test CV with the line "Good at English and skilled at Python", sent through the upload:

```
p1.01 [NAME]
p1.02 Email: [EMAIL]
p1.03 Phone: [PHONE]
p1.05 Good at English and skilled at Python. 6 years in payments operations.
p1.07 2019 - now Operations Analyst, Acme Synthetic Ltd
p1.11 Python, SQL, English
```

Name, email and phone are hidden; the skills stay, and the criterion is met with the quoted line. The employer stays in the AI text by a logged decision; the anonymous view a client sees hides it, with [0 hits across the 100 test CVs](#ref-SR-67). A Carbon Bank CV also hides its address, ID number and birth date.

**A referee, as the AI receives it.** One CV with a references section, as stored after the mask on live ([third run](#ref-SR-68)), lines picked from the CV:

```
p1.01 [NAME]
p1.03 Phone: [PHONE]
p1.04 Email: [EMAIL]
p1.13 Teller - Ngan hang TMCP Tay Ho
p1.29 - English: working proficiency, TOEIC 686
p1.36 REFERENCES
p1.37 Referee: [NAME], [PHONE]
```

The referee's name and phone are hidden; the employer and the language score stay. The fix first stopped one Carbon Bank CV: a references heading at the foot of a page made the last scan take the next page's job title for a referee, and the CV was stopped before the AI, not sent ([28 of 29](#ref-SR-71)). The scan now runs page by page, and the next run read [224 of 224](#ref-SR-69).

**The guest link, opened.** On live, a Silico link at the anonymous level opened with no account and showed [2 people](#ref-SR-67), title and years only. On the earlier version the Carbon Bank sequence was checked in full ([12-character password, 72 hours](#ref-SR-48)): a wrong password refused, the right one opened, the original CV refused, a taken-back link refused.

**A blocked read.** On live, a Silico recruiter in a European pod searched for a person fenced to a US pod: 0 rows, where the lead recruiter finds one, and one "access blocked" event, reason person scope, with no name in it. A Carbon Bank branch manager gets 0 rows for an executive-pay CV.

**The real AI, separately** (10 CVs, local stack): [10 of 10 bands as expected; 77 of 77 quotes found in the CV text](#ref-SR-21). One Carbon Bank CV: [one call costing $0.001251 in 4.5 seconds](#ref-SR-39); one Silico CV: [$0.000468 in 2.9 seconds](#ref-SR-39).

## Left out, and assumptions

**Left out on purpose:** running the old system (the "today" steps quote the handout); approving a hiring request and the Excel tracker; more than one approver and a risk-committee step (the bank manager answers for the committee); job-board connections (a source is a label on the upload); bench roll-off, cross-pod search and pod locks; scheduling, offers, payroll and bench hand-off; dashboards for managers; reading scanned images; the data room's production controls no step needs (chained event hashes, a key per client, storage pinned to Vietnam, seven-year audit keeping, signed calls between services, several zones).

**Differences from the data room and the Week 2 design**, each with a decision note: no Redis (tables in PostgreSQL); CV files stored in the database; one image started three ways; metrics without a hosted dashboard; a short link with a password instead of a guest token; facts and tags instead of vector search; mock sign-in; the security items left out; and the differences from the Week 2 pictures.

**Assumptions**, each to be checked by the owner:

- The masked level for the bank shows the name and hides email, phone, ID number, links and pay.
- The bank manager is the bank's only reviewer.
- Five wrong passwords lock a link (the owner's default; the data room gives only the 72 hours).
- A reason of 20 characters or more is needed to override the AI (agent-set).
- Results on mock data may be 10 to 40% wrong, as long as the rate is shown (the owner).
- Days and hours saved are projections; no statement is measured until a recruiter's own time is stored.
