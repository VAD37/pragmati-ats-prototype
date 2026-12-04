# Done: what the finished work is

Agent draft, 4 Dec, fourth version. Sections 2 and 3 follow the owner's messages of 4 Dec and deck page 6. The owner's messages and `docs/` overrule any line here. To change a line, the owner edits it, or writes the new rule in `docs/`.

This file says what to deliver. [STAGES.md](STAGES.md) says in what order, and how the loop knows it is finished.

## 1. Finished means

**What success is (owner, 4 Dec).** A demo that proves the workflows work.

1. Each workflow runs end to end. A user who sees only the screen finishes it and has no complaint about using it.
2. The screen reads like a person wrote it: short, plain and useful. The user knows what to look at and what to click. No AI filler, and no flood of AI text.

Everything else can be improved later. Results on mock data need not be perfect: 10 to 40% wrong is acceptable, as long as the measured rate is shown. The pass lines are in section 5, line 44. A step the user cannot finish is never acceptable.

All five are true. There is no clock deadline: the owner dropped it on 4 Dec. For reference, the course hand-in closes Sun 6 Dec, 23:59, Vietnam time.

| # | Result | Proof |
|---|---|---|
| 1 | The demo story in section 3 runs on the live site, for both clients | The scripted run passes 3 times in a row from a clean reset (test check 3) |
| 2 | Every number the product shows about a flow comes from stored events | Recomputed from the database, it equals the shown number (telemetry check 2, demo check 2) |
| 3 | The written parts in section 4 exist | Each file is there and passes the reviewer's checks |
| 4 | The clinic feedback, once the owner brings it, is in the feedback log. Each line is decided. Adopted lines are shipped | Demo check 5. Each adopted line has a passing check |
| 5 | No working check that guards a must step fails | Check command output. Other checks may be parked under the stuck rule. Checks may shift for the reasons in the guide, section 3 |

## 2. What we build, and which flows

**The product (owner, 4 Dec).** One simple web app. A recruiter keeps job descriptions and a CV library, uploads many CVs at once, matches CVs to a job, builds a shortlist, sends it to someone to check, sees what is waiting, and acts on the answer. Carbon Bank and Silico use the same screens. Each gets its own small differences.

**The assignment (deck page 6).** Pick 3 of the 20 flows in the handout as a balanced set: one shared anchor that fixes a painful flow for both clients on one engine, one Carbon Bank priority, one Silico priority. For each pick, show the flow today and after: every detour to Excel, Word, email or chat removed, the exact mechanism, and what happens when it fails. Write one Impact Statement per pick in the course wording, with numbers that add up from the steps.

**The demo rule (owner, 4 Dec).** A real, live product. The demo shows the new workflow and the proof that it works. The old system is not run or shown. The flow sheets describe it from the handout.

**The picks (owner, 4 Dec).**

| Slot | Flows | What the demo fixes | Impact, place on the matrix |
|---|---|---|---|
| 1. Shared anchor | CB-F4 + SI-F4 | Bulk upload that does not time out. The AI reads the whole CV, quotes its evidence and costs little. Identity is hidden before the AI call. Nobody sees another pod's or pay band's data | 5.00 and 5.00, Focus |
| 2. Carbon Bank | CB-F3 + CB-F5 | CVs come in from several sources into one place, each with its source. Notes and tags sit next to every CV and job, so no outside tracker is needed. The shortlist goes to the bank manager by a protected link, and the answer is tracked | 3.10 and 3.95, Easy Win |
| 3. Silico | SI-F5 + SI-F7 | One-click anonymous CVs. The shortlist goes to the client by a protected link. The client decides on the page | 3.80 and 3.65, Easy Win |

A pair of twin flows counts as one pick (deck page 6, transcript). Two neighbour flows in one client slot follow the deck's own example (page 10, Example A: Silico flows 5 and 7).

All 20 flows are scored in [runs/000-flow-triage/review-report.md](runs/000-flow-triage/review-report.md), with the matrix, the number checks and the case against this set. Weights follow the owner's order: AI cost and proof 35, hours and outside tools 30, security 20, shared between clients 15. The weights are an agent default.

**The owner's rules for these picks (4 Dec).**

- Carbon Bank has one approver: the bank manager. The risk committee works through the manager and has no step of its own. A committee notice and the handover to HR are should steps.
- Carbon Bank's problem underneath is import from many sources, tracked in Excel. The fix is sources, notes and tags inside the product.
- Notes and tags: a recruiter can write a note and set tags next to any CV and any job, and filter by tag.
- The protected link is a must: a short link plus a random password. It opens one shortlist at one level: the anonymous version, the masked version, or the original CV.
- Silico's key features are the anonymizer and sending the shortlist.
- Bulk upload must cope with more than 1,000 CVs.
- AI calls are real, on the cheapest model, inside a $10 budget: [docs/ai-model-budget.md](../docs/ai-model-budget.md).
- The CV set is about 25 real CVs and 100 mock CVs across roles. Real CVs come from public posts: GitHub résumé repos, Reddit, blogs. They are used as they are, so the anonymizer is tested on real data (inbox answer, 4 Dec).
- Proof that the AI works: the best model scores mock CVs against mock jobs once. That is the golden set. The cheap model is measured against it. The AI owner then loops on the prompt and on the design (tags, embeddings) to raise the match.
- The whole stack may use up to 3 GB of memory. That is the running stack; the build container (768 MB, only during a deploy) is extra. Planned limits: 1,920 MB, or 2,304 MB with the spare slot (`.agents/docs/architecture/system-map.md`).
- Three views of what is happening: an activity log per stage, real operations metrics, and an in-app inbox of the latest runs with their status.
- A home page of numbers and charts (`docs/features.md`).

**Product parts.** The steps in section 3 need all of these. Each has an owner role.

| Part | What it covers | Steps |
|---|---|---|
| Core ATS | Jobs, people, CVs, the link between one CV and one job with its status, shortlists, notes and tags | 1, 2, 3, 9, 10, 12 |
| Jobs and criteria | Make a job from a template, text or a file. The AI drafts criteria. The recruiter confirms | 1 |
| AI scoring | Read a CV once into a profile. Score many CVs against a job. Store and reuse every result. The golden set and the check page | 4 to 8 |
| Sharing | Hide identity, protected link, guest page | 12 to 15 |
| Notification box | "Needs you" and "Waiting" lists, the run inbox | 2, 13, 16 |
| Home page and UI | Home page of numbers, one look per screen (user tester check 10) | 18, all |
| Client modules | Silico and bank behaviour on top of the core, driven by events | 11, 12, 16 |
| Privacy | Isolation, erasing a person, events with no personal data | 4, 11, 17 |
| Infra and settings | Deploy, reset, operations metrics, seeded settings per client | P1 to P5 |

**Architecture rules (owner, 4 Dec).**

- The core is general: a person has CVs, a CV can be on many jobs, a job takes many CVs. The link between one CV and one job holds the status, the band, the decision and the shortlist flag.
- A status change on a job changes that link only. It never copies the CV and never runs the duplicate check. Duplicates are checked at upload.
- Personal data is linked to one person record, so one sweep can erase it.
- Client behaviour is an add-on module, not a branch in the core. A module listens to events and adds or overrides logic. Example: when a client accepts a shortlist, a Silico module hides that person from other pods.
- Nothing is locked in. The database may be wiped and the tables changed at any time (`docs/guide.md`).

**Security design, settled before the build (owner, 4 Dec).** The architecture owner, on Fable, writes `.agents/docs/architecture/security-design.md` with the table layout. The security owner, on Fable, attacks it on paper. Both happen in stage 1. The note answers at least these:

1. Where is the split by client, pod and pay band enforced, and how is it tested straight in the database?
2. Which tables and stores hold personal data? Which single action erases a person from all of them: file, read text, profile, AI results, notes, links, search data? What cannot be reached, such as text already sent to the AI, and backups?
3. What exactly is sent to the AI? How are Vietnamese names and employer names found without an AI call? What is the miss rate on the real CVs?
4. Are stored AI results kept per client, so the same CV at two clients leaks nothing?
5. The link: how long the code and the password are, how they are stored, how many tries, which levels, what a forwarded link can do.
6. The public site: who may upload and spend AI budget, upload limits, unsafe files.
7. A hidden instruction inside a CV.
8. Logs, events and metrics hold no personal data. Notes are free text: they are erased with the person, never sent to the AI and never shown on a link.
9. Can a client module read more than its own client's data?

**Scoring and cost design, settled before the build (owner, 4 Dec).** Similar jobs must not make the AI read the same CVs again, and a CV should show which other jobs it fits. The AI owner and the architecture owner answer these in the AI contract, in stage 1. Starting defaults are lines 41 to 43 in section 5.

1. What makes two criteria the same, so two jobs share the stored result? "5 years of Java" and "6 years of Java" rest on one fact.
2. How does the product tell "not in the CV" from "never asked"? A CV is read once, before later jobs and their criteria exist.
3. The tag list: other spellings, Vietnamese and English names for one thing, a skill that implies another. Tags set by the cheap model from a fixed list, or a small local embedding model?
4. Years of experience: overlapping jobs, gaps, "to present". The AI reads dates. Code does the sums, at scoring time, so a stored profile does not go out of date.
5. Every stored result names its prompt, model, tag list and masking version. What does a prompt change cost to re-run? The improvement loop runs on the golden set only; a full re-read is a priced, deliberate act.
6. Two levels of hiding. Before the AI call: the person's identity. On a client link: employers too. If employer names are hidden from the AI, a criterion such as "worked at a commercial bank" cannot be judged.
7. Output costs five times input. Can the AI answer with line numbers instead of copying quotes? How much does thinking add?
8. Running 1,000 CVs: rate limits, workers in parallel, retries that never pay twice, the budget guard when 20 workers ask at once, and live calls against the half-price batch that answers later.
9. The order inside one band, when 300 CVs share it.
10. Are 60 pairs enough to see a gain? One pair is 1.7 points. Count agreement per criterion as well: about 600 verdicts.
11. Reading the files: two columns, Vietnamese fonts, CVs posted as images.

**Numbers today, then target.** From the handout. The product owner checks each one before it goes into an Impact Statement.

| Pick | Carbon Bank | Silico |
|---|---|---|
| Anchor | Screening: 6 days to 2. Upload fails above 25 CVs. Long CVs cut at 4,096 characters | 11.5 hours a batch to 1.25. Upload fails above 25 CVs. Long CVs cut at 4,096 characters |
| Anchor, cost | Old system: $4.12 a run (handout). Ours: measured per CV | Same |
| Carbon Bank | Intake from job boards: 2 to 4 days of lag, duplicates found by eye in Excel. Shortlist review: 7 days to 3 | |
| Silico | | Redaction: 5.5 hours a batch to 0.25. Client packet: 4 hours a shortlist; with redaction, 9.5 hours to 0.25 a shortlist (deck page 10). The 7.5 hours in the handout includes pod locks, which this set gives up |

**What this set gives up.** Said on the demo sheet.

- Carbon Bank: the approval tracker in Excel stays. It is the largest stage (10 of 46 days), it holds 64% of hiring requests, and the deck names it as a veto. The Friday rescue work by account managers stays too. So this set alone does not bring Carbon Bank back to the 65% margin floor, and no Impact Statement may claim it does.
- Silico: bench roll-off and the cross-pod search stay. That is the largest Silico stage, 12 of 40 hours. Pod locks stay.

## 3. The demo story

This is the acceptance test. The demo owner turns each step into script lines (screen, action, result). The test owner automates them. Each step runs once per client on the same screens, unless it names one client. The main progress number is **must steps passing for both clients, out of 23**.

Steps 2 to 11 are the shared anchor, with the bank's sources, notes and tags. Steps 12 to 16 are sharing a shortlist, for the bank manager and for the Silico client.

| Step | Who | Does | Must see | Stored proof | Level |
|---|---|---|---|---|---|
| 1 | Recruiter | Makes a job from a template, from pasted text, or from an uploaded PDF or Word file. Checks the criteria the AI drew from it, edits them and confirms | A list of must-have and nice-to-have criteria, one line each. Nothing is screened until the recruiter confirms the list. Bank: the job is tied to a budgeted position from the mock HR system. Silico: the job is tied to a client pod and needs no HR system | The job row and the confirmed criteria, with who confirmed. One AI call per new job text. The same text again: 0 calls. Silico: no HR position, no error | must |
| 2 | Recruiter | Uploads 125 CVs onto the job in three batches, as files or one ZIP, from three sources: two job boards and referrals. Each CV carries where it came from and when the person agreed | Accepted at once. Each run shows in the run inbox with its stage: received, read, identity hidden, screened, done. The recruiter keeps working. The job shows a count per source | Accept time 250 ms or less, measured at the server from the last byte arriving to the answer leaving. One run row with a status per stage. Pages read plus pages flagged (an image, or an unreadable font) equals pages in the file, for every CV. Flagged pages are listed for the recruiter. Source and consent time on every CV | must |
| 3 | Recruiter | The upload holds one file twice, and one person from two sources | The repeated file is skipped. The person is one record with both sources. A count shows. The recruiter can split a wrong merge | AI calls made for the duplicates: 0 | must |
| 4 | The product | Hides identity before any AI call | The activity log says, for each CV, which kinds of detail were replaced before the AI saw it | One event per CV with counts by kind. A scan of everything sent to the AI finds 0 of the planted names, phones, emails and ID numbers | must |
| 5 | Recruiter | Opens the screened list | Four bands. Each CV shows its band, and for each criterion: met, partly met or not found, with the line quoted from the CV. Missing must-haves come first. The long senior CV is quoted from page 3 or later. The AI never rejects | One event per CV: model, tokens, cost, and whether a stored result was reused. Every quoted line is found in the CV text | must |
| 6 | Presenter | Opens the cost panel | Measured cost per CV and per run, beside the handout's figure for the old system, labelled as quoted. Total spent against the $10 budget | The shown cost equals the sum of stored usage events. At the budget limit the AI call is refused and the recruiter carries on by hand | must |
| 7 | Recruiter | Changes the filters 5 times, then runs the same job again | The list re-sorts at once. Added AI cost shows $0 | 5 filter events. New AI calls: 0 | must |
| 8 | Presenter | Opens the AI check page | How often the cheap model gives the same band as the golden set, and how often it is within one band. The golden set is the best model's result for the same CV and job. The rate for each round, so the gain from each prompt or design change shows. CVs that carry a hidden instruction keep their golden band | A stored evaluation run per round. The golden set is stored once, with its model and cost | must |
| 9 | Recruiter | Moves one CV up with a reason. Rejects one with a reason | The AI band and the person's decision both show. A reason of 20 characters or more is needed | A decision event with role, old value and new value, and no free text. The reason is stored on an add-only row tied to the person, so it is erased with them. Neither can be changed | must |
| 10 | Recruiter | Writes a note and sets tags on a CV and on a job. Filters the list by tag | The note and tags show next to the CV and the job, on every list. No outside sheet is needed to remember them | Note and tag events with the writer's role. Notes are never sent to the AI and never shown on a link | must |
| 11 | Someone who should not see | Bank: a branch manager searches for executive pay. Silico: a recruiter in the EU pod looks for a person fenced to the US pod | Nothing found, with a plain message | Rows returned: 0. One blocked-access event | must |
| 12 | Recruiter | Adds 5 people to the job's shortlist. Hides identity with one click | The job shows its shortlist count. Silico: names, phones, ID numbers, emails, profile links and employer names are replaced, and the original stays stored. Bank: ID number, phone and pay are hidden, the name shows | No AI call. A scan finds 0 planted details left. One event per CV | must |
| 13 | Recruiter | Picks who checks the shortlist and what the link shows. Sends it | Bank: the bank manager, masked version. Silico: the client manager, anonymous version only. A short link and a random password, shown once, go out in two separate mock messages. A "Waiting" list shows, per reviewer: sent, opened, decided, and when the link ends | A link-made event with its level and end time. Only hashes of the link code and the password are stored. Neither is ever in the queue. The two messages go to the sender's own message box. Files exported or emailed: 0 | must |
| 14 | Reviewer with no account | Opens the short link and types the password. Records yes, hold or no for each person, with a comment | The shortlist at the link's level, with no sign-in. Nothing above that level can be reached | An opened event. One decision event per person, with the reviewer's role. The comment is stored on a row tied to the person, not in the event. Asking for an original CV through an anonymous-level link is refused. A second answer on the same person is refused | must |
| 15 | Anyone with a bad link | Types a wrong password 5 times. Opens a link after 72 hours. Opens a link the recruiter took back | Refused each time, with a plain message | One refusal event each: locked, ended, taken back. Rows returned: 0 | must |
| 16 | Recruiter | Sees the answer in a "Needs you" list. Checks it and confirms | Nothing moves without the recruiter's click. The accepted people move to the next stage: interview for Silico, ready for HR for the bank. The screen names that stage, which is not built. Silico: a module hides an accepted person from other pods | A status event with the recruiter's role, on the link between that CV and that job. The CV itself is unchanged, and no duplicate check ran | must |
| 17 | Admin | Erases one person, on that person's request | The CV file, the read text, the search data and the stored AI results are gone. Open links no longer show the person. A receipt remains with no personal detail | Rows left for that person: 0, in every table. The person's name left in other people's notes, reasons and comments: 0. One erasure receipt | must |
| 18 | Recruiter | Opens the home page | Numbers and charts: CVs held, jobs open, runs in progress, links waiting, answers that need them. The UI owner and the reviewer pass the layout before it is built (`docs/features.md`) | Each number equals a count from the database | must |
| P1 | Presenter | Opens the activity log | Each step above adds a line as it happens, by run and by stage. Only the current client and pod show | Events are stored. No personal data in any | must |
| P2 | Presenter | Opens the operations page | Real metrics from the running services: runs waiting, run time, AI calls, cost, errors, memory | For the last run, the metrics show the same counts as the stored events | must |
| P3 | Presenter | Opens the numbers panel | For each pick and client: today's number, the target, and what this run measured. A projection is never labelled measured | Recomputed from stored events, it equals the shown number | must |
| P4 | Presenter | Uploads 1,000 CVs in one go, made as variants of the CV set | Accepted at once. The run finishes. The site stays usable meanwhile | A stored run: count, time, cost, failures. Real AI once on the live site. Automated tests use the AI mock | must |
| P5 | Presenter | Runs the reset | The story can start again from step 1 | One command on the node, no redeploy. It keeps AI spend, stored AI replies and the golden set. It is not a route: nobody on the public site can wipe the demo | must |

**Should steps, built only after all 23 must steps pass, in this order.**

1. A reviewer asks for an original CV from the link. The recruiter approves or refuses. Both are logged.
2. A person withdraws from a job. They leave the shortlist. An open link shows the current list.
3. Silico: a client accepts an engineer in one pod. Other pods no longer find that person. A shortlist that held them marks "no longer available" and never names the other client. That recruiter gets a notice.
4. A small edit to the job text reuses stored AI results.
5. One bad file in a batch is refused and the rest go on.
6. The AI service fails in the middle of a run: the run shows it, waits and carries on.
7. A job is closed or deleted: its shortlist links stop, and the people stay in the library.
8. Sample export files from three job boards are read on upload, with the board as the source.
9. A sheet with one job per row makes many jobs at once.
10. Bank: after the recruiter confirms, the risk committee gets one notice in a mock channel with no personal detail, and the accepted people are handed to the mock HR system.
11. A panel of what the agents cost to build this project, from a `ccusage` run, refreshed on each deploy (`docs/features.md`).
12. A settings page per client: sources, tags, link lifetime and level, and how many nice-to-haves make a strong fit. Until then these are seeded values in a table.

**Level rule.** Agents never park, drop or weaken a must step. Agents may park a should step under the stuck rule.

## 4. Written parts

Each agent-written file under `docs/` starts with the line `Agent draft.` The owner removes that line to adopt the file. Agents do not edit an adopted file.

| Part | Artifact | Must hold | Where |
|---|---|---|---|
| Selection sheet | 10 | The criteria and weights from section 2. All 20 flows scored. The impact and effort matrix. The 3 picks in the deck's shape, the runner-up for each slot, and what the set gives up | `.agents/docs/product/` |
| Flow sheet, one per pick | 10 | User. Steps today, with each detour to an outside tool marked. Steps after, with none left. The exact mechanism. What fails and how it recovers. A table of shared, bank-only and Silico-only parts. Events. One Impact Statement per client, in the course wording, with the step maths | `.agents/docs/product/` |
| System map, mocks page, decision notes | 10 | Every part and what it talks to. Each mock, its contract and its fail switch. A note for each choice that differs from the data-room stack | `.agents/docs/architecture/`, `.agents/docs/decisions/` |
| Validation plan | 11 | Two audiences. Each thing to learn has a pass or fail number and the change if it fails. 3 hands-on tasks. Questions about what people did. One sheet for a questions-only clinic, one for a hands-on clinic | `docs/validation/` |
| Feedback log | 11 | Each line: the feedback, who said it, real or simulated, adopt, park or reject, the reason, what shipped | `docs/validation/` |
| Event list and trace table | 12 | Each Impact Statement number, its events, its formula, and whether it is measured or projected | `docs/telemetry/` |
| Demo sheet for the owner | all | The short path a presenter walks live: which steps, in order, and one line to say at each. The reset command. What is left out. One number to say aloud per Impact Statement, with its source and its step | `docs/demo/` |
| Recording | all | The scripted run of the story, 3 minutes or less, saved by the test run | `docs/demo/` |

## 5. Defaults taken

Each open choice has a default here. Agents use the default and do not ask. The owner changes a line to overrule it.

| # | Choice | Default | From |
|---|---|---|---|
| 1 | Which 3 flows | Anchor: CB-F4 + SI-F4. Carbon Bank: CB-F3 + CB-F5. Silico: SI-F5 + SI-F7 | Owner, 4 Dec. Scores in `runs/000-flow-triage/review-report.md` |
| 2 | AI output | For each criterion: met, partly met, not found, or not checked (line 42), with the quoted line. Four bands, worked out in code from those results (line 36). The AI never rejects. A person decides pass, hold or reject. Both values are stored. The data-room cut-offs (0.80, 0.55, 0.30) are reference only | Owner, 4 Dec. Line 31 |
| 3 | What counts as the same CV | The same file: skipped, never scored twice. The same person, by email or phone: one record, every source kept, and the recruiter can split it. The same person on two jobs: one person, one application per job | Handout stage 03. Test data check 6 |
| 4 | What counts as the same job text | Jobs are never merged. A job whose text is unchanged, after tidying spaces and letter case, reuses stored AI results | Sandbox safety rules, section 5 |
| 5 | When the AI is called | Once per new CV, to read it into a profile. Once per new job text, to draft its criteria. For the fit, only for criteria that no stored fact answers, with the CV lines picked for them (lines 37 and 41). Each result is stored and reused. Filters, sorting and repeat runs never call it. The cheapest model only. Stronger models run only for the golden set (line 26) and a flagged benchmark on 30 cases | `docs/ai-model-budget.md` |
| 6 | Who owns a person's record | The client. Nothing is shared between clients. Inside Silico, one person record serves all pods. The job, the application, the notes, the scores and the client's answers belong to one pod. A person fenced to one pod is hidden from the others. Inside the bank, a user below the top pay rank sees only people who are on a job that user can see, or on no job yet | Sandbox safety rules, section 2. Data room 5.4, section 2.2 |
| 7 | After the reviewer answers | A recruiter's click moves the person on. The demo ends at "moved to interview". Interviews, offers, payroll and the bench system are named and not built | Data room 5.4, section 3.1: a person signs off every AI-led step |
| 8 | Notices | One "Needs you" list in the app, filtered by job and by kind. One mock message for people with no account. The bank's committee notice is should step 10 | Owner, 4 Dec. Replaces the email chase in handout CB-F5 |
| 9 | Erasing a person | In. Consent time is stored at upload. Erasing removes the file, the read text, the search data and the stored AI results, and leaves a receipt | Data room 5.4, section 3.1. Owner's criterion 3 |
| 10 | Access rules in the demo | In. Filter by client, pod and pay band, with a stored event for each refusal | Data room 5.4. Security checks 1 and 5 |
| 11 | Guest link | Built for real, with a password: lines 23 and 24. Only sign-in is mocked | Owner, 4 Dec. Working agreements |
| 12 | Hiding identity | No outside AI call. Rules and lists are the starting point. The cold review found they miss names and employers, so the security design (section 2, question 3) settles how those are found. The miss rate on the real CVs is measured and shown. Employers are replaced before the AI by their kind where known (for example "a commercial bank"), best effort, and hidden fully on a client link | Silico's ChatGPT ban. Data room 5.4, section 3.2. `runs/000-flow-triage/review-report.md`, section 1, row 7 |
| 13 | What the bank manager sees | Name, role history, certificates. Hidden: ID number, phone, pay. Shown on the page as an assumption | Cold review. Not confirmed by a person |
| 14 | AI in the demo | Real calls on the live site and in evaluation runs. Automated tests use the AI mock. The mock also answers until a key is set | `docs/ai-model-budget.md` |
| 15 | Cost unit | One evaluation is one CV against one job. Show measured cost per CV and per run. The data-room target of $0.08 is shown for reference and is not a rule | `docs/ai-model-budget.md`. The sources use four different units |
| 16 | Days and hours saved | Three rows: today, target, measured in this run. Days and hours saved are projections and are labelled so | Cold review, issue 10 |
| 17 | Numbers that conflict between sources | Use the right-hand column of "Number conflicts" in `sources/workspace/reference/review-fable.md`. Check each against the data room first | Guide, section 1 |
| 18 | CV files | 125 CVs. 25 real, from public posts (line 25). 100 generated across both clients' roles: long bilingual senior CVs, short junior CVs, duplicates, hidden instructions. The 1,000-CV run uses generated variants. The mix of the 100 follows `runs/000-flow-triage/cv-sources.md`. Its advice against real CVs is overruled by line 25 | Owner, 4 Dec |
| 19 | Clinic format | Unknown. Prepare both sheets. Run both with agent personas, labelled simulated | Cold review, issue 1 |
| 20 | Stack | React 18 with TypeScript and Vite. FastAPI on Python 3.11, one image started as api, jobs, ai and mocks. PostgreSQL 15. No Redis: the queue, the reuse store and the budget are tables. CV files are rows in PostgreSQL. Prometheus only, with our own operations page. The running stack stays inside 3 GB; the build container is extra. Each difference from the data-room stack has a note in `.agents/docs/decisions/` (001 to 008) | Architecture, round 001. Data room 5.1. Owner, 4 Dec |
| 21 | Hand-in form | The live site, the repo, the written parts, the recording | `docs/deploy.md` |
| 22 | Team or solo, time zone | Solo. Vietnam time | Not stated in the course files |
| 23 | Short link and password | The server makes a random link code and a random password. The password is shown once and sent apart from the link. Both are stored as hashes. 5 wrong tries lock the link. It ends at 72 hours. The recruiter can take it back. Every open is logged. The link holds no personal detail. The link code is 10 characters and rides after `#`, so it reaches no server log. The password is 12 characters. Wrong tries count per link and never reset. A guest session ends after 60 idle minutes (security design, question 5). The level is checked in the database when the link is made and on every guest request. The part that makes the link sends the two messages itself | Owner, 4 Dec (password, 5 tries, take back). Data room 5.4, section 2 (72 hours only) |
| 24 | What a link may show | One shortlist, at one level the recruiter sets. Silico client: the anonymous version only. Bank manager: the masked version. An original CV needs the recruiter's approval each time (should step 1). The anonymous level is the short CV with quotes, never the CV text. The masked level is the full text with ID number, phone and pay hidden. The original level is offered to nobody until should step 1 | Owner, 4 Dec. The levels are an agent default |
| 25 | Real CVs | Used as they are, so the anonymizer is tested on real data. Only CVs their authors posted in public: GitHub résumé repos, Reddit, blogs. Each is listed with its link. The files stay in a folder outside git and enter the product through the upload screen. Nothing unmasked goes into events, logs, metrics or the recording | Owner's inbox answer, 4 Dec. Keeping them out of git is an agent default |
| 26 | Golden set | 60 pairs of one CV and one job, spread over roles, bands and long CVs. The best model reads the whole CV against the confirmed criteria, once, in one half-price batch, for $2 at most. Stored and reused. Run again only when the CV set or the criteria change. The cheap model is measured against it: same band, and within one band. Pass line: 60% same band (line 44). The improvement loop aims at 75% same band, 95% within one band and 90% per criterion (agent-set, AI contract section 7; 85% same band would need about 97.5% agreement per verdict). A 10-pair pilot runs first; if it projects past $2, the rest runs at effort low or on Sonnet 5.5 in a batch. Agreement is also counted per criterion, about 600 verdicts, because 60 bands are too few to show a small gain | Owner, 4 Dec. Size, cost cap and targets are agent defaults. `docs/ai-model-budget.md` says 30 cases at most; the owner's later message widens it to mock data |
| 27 | Isolation | Enforced in the database on every query, by client, pod and pay band. Stored AI results are kept per client and never shared. Any search across CVs filters before it reads | Data room 5.4. Section 2 picks |
| 28 | Who may use the live site | The site is public, as the demo requires. Anyone can open it and use the seeded demo users. There is no passcode. Guest links work with no account. AI spend is capped by the $10 budget guard, and spend inside it is accepted. Upload limits come from the security design, question 6. The budget can be lowered from the site, never raised above `AI_BUDGET_USD`. The mock message box is one box per browser session: the presenter sees the messages their own session caused, a stranger sees only their own. A recruiter can stop a run. The reset on the node is the cure for a demo a visitor has emptied | Owner, 4 Dec |
| 29 | Operations metrics | Real metrics and a dashboard on the node, inside the 3 GB | Owner, 4 Dec |
| 30 | The old system in the demo | Not run and not shown. The flow sheets quote the handout for the "today" side | Owner, 4 Dec |
| 31 | Data-room AI numbers and rules | Reference only: $0.08 an evaluation, 85% reuse, the band cut-offs, the score ranges of the 30 test cases. This is a new demo product with its own scoring. The rules are `docs/ai-model-budget.md` and this table. | Owner, 4 Dec |
| 32 | Making a job | Three ways into one form: a template, pasted text, or an uploaded file. Files: PDF, Word and plain text. A sheet with one job per row is a should step. The file becomes text, then fills the form. The recruiter always edits and confirms | Agent default. The owner raised it on 4 Dec |
| 33 | The job form and templates | Title, client or pod, level, place, pay band, up to 8 must-have criteria, and nice-to-have criteria. Each criterion is one line with a kind (skill, years, certificate, language, field) and tags. Any saved job can be copied as a template. A few are seeded per client. Pay band never goes to the AI | Agent default |
| 34 | How the AI reads a job | One call per new job text drafts the criteria. The recruiter confirms them. CVs are scored against the confirmed criteria, never the raw text | Agent default |
| 35 | How a CV is prepared | Read once into a profile: skills, years, roles, certificates and languages, each with its page and quoted line. Stored, and reused for every job | Agent default |
| 36 | How fit is scored | LinkedIn's applicant sorting is the example. Strong: every must-have met, and at least half the nice-to-haves. Good: every must-have met, fewer nice-to-haves. Partial: a must-have only partly met. Low: a must-have not found. The recruiter can change the half. The AI gives no overall score of its own | Owner, 4 Dec. LinkedIn's help pages. The four bands are an agent default |
| 37 | Keeping AI cost down | A filter with no AI runs first, on tags and hard facts. For the fit call the AI sees the confirmed criteria and only the profile parts that share a tag with them, not the whole job text and CV. The architecture and AI owners pick tags alone or a small local embedding model inside the 3 GB by measuring two numbers on the CV set: cost per CV per job, and agreement with the golden set. The cheapest design that keeps agreement wins. Tags alone first, picked on cost and provisional (round 001). Agreement is measured in the first build slice. The embedding model is added only if tags alone miss the 60% pass line | Owner, 4 Dec. Agent default |
| 38 | The AI improvement loop | Each try changes one thing: the prompt, the tags, or the embedding design. It runs the cheap model on the golden set and stores the rate and the cost. A change is kept only if the rate rises or the cost falls with no loss. The loop stops when two tries in a row bring no gain, or at $3 of AI spend | Owner, 4 Dec. Stop rule is an agent default |
| 39 | Notes and tags | Free text and tags on a CV, on a job, and on the link between them. Tags are a list per client. Erased with the person. Never sent to the AI, never shown on a guest link | Owner, 4 Dec |
| 40 | Sources | A source is a label on each upload batch, from a list per client. Counts per source show on the job. Reading job-board export files is should step 8 | Owner, 4 Dec |
| 41 | What is stored and reused | Facts and criteria, not jobs. A CV's facts are stored once per client. A criterion is a structured line: kind, tag, level. Code works out the verdict from the facts where it can. The AI is asked only about a fact not yet stored, and its answer, found or not found, is stored as a fact. A new or edited job reuses every fact already held | Owner, 4 Dec: similar jobs must not re-read CVs |
| 42 | Fit to other jobs | For each CV, the band for every open job of the same client and pod is worked out from stored facts, with no AI call. A criterion with no stored fact shows "not checked", never "not found". Checking it shows the price first | Owner, 4 Dec |
| 43 | Cost lines | Reading 1,000 new CVs once: $1 at most. One job over 1,000 CVs already read: $1 at most. A second, similar job: less than the first. Measured in steps 6 and P4 | Owner, 4 Dec. Per-call prices measured in the round 001 spike on made-up text: $0.00057 per CV read, about $0.00015 per judge call (`evals/ledger.jsonl`). The totals stay estimates until steps 6 and P4 |
| 44 | Tolerance on mock data | A step the user cannot finish is a fail, with no tolerance. A result counted over a data set passes at 60% right or better, and the rate is shown: same band as the golden set, CVs read in a bulk run, the 1,000-CV run. Higher numbers elsewhere are aims for the improvement loop, not gates. No tolerance on three things: one client, pod or pay band seeing another's data, a link showing more than its level, and the $10 budget | Owner, 4 Dec: 10 to 40% wrong on mock data is acceptable. The 60% line and the three exceptions are agent defaults |
| 45 | The screen gate | The demo quality gate. Every screen of a must step passes the reviewer's screen checks (reviewer checks 9 to 11) and the user tester's one-look check (user tester check 10) before its slice is tagged | Owner, 4 Dec |
| 46 | Look and feel | The UI owner builds every screen with the `frontend-design` skill, as the user type who will use it. There is no other measure of visual quality | Owner, 4 Dec |
| 47 | The CV card | Everywhere a CV shows in a list, one card says who it is at a glance: name (or the masked label), current job title, years of work, one short memorable line, tags, band. The short line is written once, when the CV is read, in the same AI call. No extra call. The read call's reply gains one field for the short line | Owner, `docs/features.md`, 4 Dec. One line in the read call is an agent default |
| 48 | The short CV and the quick look | Each CV has a short version a person reads in under a minute: the profile facts, not the file. Clicking a CV opens this quick look at once, from data already stored, without fetching the original file. The original opens on request | Owner, `docs/features.md`, 4 Dec |
| 49 | Actions on one CV | One menu holds every action a user may take on a CV: move to the next stage, move up, reject, add to shortlist, note, tag, open original, erase (admin). The same menu opens from a button on the card and from a right click. Moving a CV to the next stage by hand is one of them | Owner, `docs/features.md`, 4 Dec |
| 50 | Finding a CV among 1,000 | The CV library has search and filters by tag, role and job, a "recently viewed" row, and groups by tag, role or job. Raw PDF and Word files are uploaded as they are (step 2). Recently viewed and groups are built after the slice A steps pass | Owner, `docs/features.md`, 4 Dec. The order is an agent default |
| 51 | Stored CV size | The original file is kept as uploaded, up to the upload limit. Lists and the quick look never load it: they use the stored text, the profile and the short version. No conversion of the original in this demo; said on the demo sheet | Owner asked in `docs/features.md`, 4 Dec. Agent default: cheapest to undo, and the erase and the hash for duplicates stay simple |
| 52 | The runs page | One page lists every background job: uploads, screening, a new job re-applied to CVs already held, the golden-set and 1,000-CV runs, link sends. Each row shows kind, who started it, progress as done of total per stage, status, start and end time, failures, cost. It holds the history, not only what is running. The run inbox of step 2 is this page; a notice links to its row | Owner, `docs/features.md`, 4 Dec |
| 53 | Schema changes on the live site | No migrations. A push that changes the schema file rebuilds the tables and wipes the live demo data. AI spend, stored AI replies and the golden set are kept apart and survive it | `docs/guide.md`. Architecture, round 001 |
| 54 | Source on every CV, and many CVs at once | The CV card and the quick look show where the CV came from. A recruiter can tick many CVs and, in one action, add or remove a tag, add to the shortlist or move them on. Built after the slice A steps pass | Owner, `docs/features.md`, 4 Dec. The order is an agent default |
| 55 | Notes and tags, kept simple | One side panel on a CV or a job holds its notes and its tags, and nothing else manages them. Two kinds of tag: shared tags, a list per client that everyone at that client sees and filters by, set by a recruiter or by the system (source, duplicate, hidden instruction found, image page); and my tags, seen only by the user who set them. System facts that are not for the list (hashes, versions, model) stay out of sight, behind "Details" | Owner, `docs/features.md`, 4 Dec. "My tags" as the hidden kind is an agent reading of "hidden tags" |
| 56 | Seeding is the end-to-end test | The demo data is not written into the database by code. A script signs in as the seeded users and goes through the product's own routes: makes the jobs, uploads the CVs, confirms criteria, decides, shortlists. Only clients, users, settings and tag lists are loaded as rows. The same script is the story test (test check 3) | Owner, `docs/features.md`, 4 Dec |
| 57 | Real AI runs are rare | Day to day, everything runs on the AI mock. A full real run happens once per data set: its replies are stored in the kept tables and also saved as files under `evals/`, in git, with no personal data. A fresh database, a later agent or a test replays them at $0. A second real run needs a changed prompt, model or data set, and says its estimated cost first | Owner, `docs/features.md`, 4 Dec. `docs/ai-model-budget.md` |
| 58 | Where the demo runs | The whole stack should fit in 4 GB, so it runs on the Raspberry Pi 5 or 4 for a few days. If it does not fit or is too slow, the fallback is the same compose file on a stronger machine (the owner's PC or MacBook) for the hours of the demo, behind the same tunnel. Planned limits today: 1,920 MB | Owner, `docs/features.md`, 4 Dec |
| 59 | The shape of the code | The three Week 2 pictures are the core vision (`.agents/docs/architecture/vision.md`). The core is the same for every client and is 80% or more of the code. Client behaviour lives only in a module under `app/modules/`; a difference that is only a value is a settings row. Every write enters through a named core operation. Everything that leaves is an event that a listener picks up. No client name or code appears outside the modules, the seed and the test data | Owner, 4 Dec. Week 2 architecture |
| 60 | Signing in | The sign-in page shows two large choices, Carbon Bank and Silico. One click signs in as that client's one user: a recruiter with a real-sounding name who has full rights to see, change and do everything within that client. There are no sign-in personas and no list of other roles. Reviewers have no account and come in by link | Owner, `docs/feedbacks.md` lines 12, 18, 24. Replaces the "demo lead" and the fold of 4 Dec |
| 61 | Knowing where you are, and reading it | Every screen shows which client you are working in: a made-up logo and name in the header and that client's accent colour. Body text is 16 px or larger with strong contrast; nothing a user must read is smaller than 14 px or grey on grey | Owner, `docs/feedbacks.md`, 4 Dec |
| 62 | Demo data follows the data room | Carbon Bank has its 42 branches (data room 2.1, 2.2), grouped under a few main branches, plus head-office departments. Silico has 18 end clients, one pod each (data room 4.2). Every unit names its manager, the person who signs off for it. The screens say "branch", "department" or "client pod", never "team"; the word comes from a setting | Owner, `docs/feedbacks.md`, 4 Dec. Silico count: data room 4.2 line 95, through `.agents/case-brief.md` |
| 63 | Nothing needs support or a code change | An admin, and the demo lead, can edit in the product everything the demo loaded: branches, departments and pods with their managers, users and what each may see, sources, tags, job templates, link settings. One Settings page, changes live at once, each change stored as an event. This makes should step 12 a must, built after slice A | Owner, `docs/feedbacks.md`, 4 Dec |
| 64 | One recruiter, many pods | The one Silico user works across all client pods and picks the pod for each job, with a pod filter on the lists. Pod walls apply to what an outside reviewer sees through a link and to a person fenced to one pod. No per-pod accounts | Owner, `docs/feedbacks.md` line 25. Data room 1.2 keeps the wall itself |
| 65 | Motion and delight | The screens move the way Hyperplexed's public demos do: cards that react to the pointer, lists that arrive in a stagger, counts that tick up, a visible state change after every action, progress that feels alive. Motion explains what changed and never blocks a click; it is off when the browser asks for reduced motion. The UI owner writes the patterns as a style note; no code is copied from a source without a licence | Owner, `docs/feedbacks.md`, 4 Dec |
| 66 | Making a job, start to finish | "New job" offers the seeded templates by name, a pasted text, or the HR position (bank). After "Create" the user lands on that job's page with its drafted criteria and one clear next action; the job is first in the jobs list. Templates are visible and editable in Settings | Owner, `docs/feedbacks.md`, 4 Dec |
| 67 | Who a shortlist goes to | Nobody types a recipient. Every unit (branch, department, client pod) names, in Settings, the people who check its shortlists: who, in what order or together, what each may see (the link level), and how they are reached. A job takes these from its unit. "Send shortlist" (step 13) shows them already filled in; the recruiter can remove or add one for this send, then sends in one click. A unit with nobody named says so and links to Settings. This is what the units, the named managers and the per-unit settings are for | Owner, session message, 4 Dec |
| 68 | One kind of staff user | Every signed-in user of a client can take every action and open Settings: no recruiter-against-admin split, and no page hidden by user type. Step 17 (erase a person) is open to every signed-in user and stays logged. What still differs between people is what data they see, where the contract demands it: another client's data never; executive pay-band people only at or above that rank (bank); an outside reviewer only what the link shows | Owner, session message, 4 Dec. Data room 1.2 keeps the data limits |
| 69 | What a manager sees | A manager who checks a shortlist may also open every CV that applied to that job, not only the shortlisted ones, if they want: a second tab, "Everyone who applied", read-only, at the same level as the link (masked or anonymous), under the same pay-band rule. A signed-in manager sees the same list in the product. The unit's setting can turn the tab off | Owner, session message, 4 Dec |
| 70 | A general core first | The core is an ATS for any client's happy path: its tables, roles, row filters and functions name no pilot and carry no pilot's rule. Who sees what (pay bands, walls between units), who checks a shortlist, the words on screen and the stages are general mechanisms filled by rows and settings. Carbon Bank and Silico are settings plus a small module each, and work around the platform; the platform is never reshaped for them. The test: a made-up third client is added with rows and settings only, no change to `db/schema.sql` or the core code, and the story runs for it | Owner, session message, 4 Dec. `.agents/platform-core.md` |
| 71 | A product, not a demo | No screen, label, user name or title says "demo", except the sign-in page, which may say this is a pilot. Seeded names read like a real company's | Owner, `docs/feedbacks.md` line 4 |
| 72 | Tags at scale | A tag is picked by typing: a search box that suggests matching tags and offers "create". No dropdown of all tags. Works with hundreds of tags. CVs and jobs are searchable and filterable by tag everywhere a list shows | Owner, `docs/feedbacks.md` line 6 |
| 73 | What happened lately | A bell in the header with a count, and a "Recent" panel: runs that finished, link answers that arrived, jobs created, things waiting for me, newest first, each a link to the place. Built from stored events by a listener, not by a second log | Owner, `docs/feedbacks.md` line 7 |
| 74 | Telling two CVs apart | Two people with the same name and title are told apart on the card itself: last employer, years, place, source and the date the CV arrived, plus a short reference. A warning marks likely same-person pairs | Owner, `docs/feedbacks.md` line 8 |
| 75 | Old CVs | Every CV shows its age (when it arrived, when the person last updated it if known). The library and every list can hide CVs older than a set age; the age is a setting. Nothing is deleted by age | Owner, `docs/feedbacks.md` lines 9 and 11 |
| 76 | Reusing CVs already held | From any job, "Search the CVs we hold" screens stored CVs against this job with no new read: stored facts, code first, the AI only for open criteria. A slightly changed job reuses the earlier verdicts for unchanged criteria. Shown as a run with its cost | Owner, `docs/feedbacks.md` line 10. Default 41 |
| 77 | Vietnamese and English | The whole product switches between Vietnamese and English from the header; the choice is kept per user. Vietnamese text never clips. CVs and jobs in either language are read as they are | Owner, `docs/feedbacks.md` line 13. Data room 3.3 |
| 78 | Colour themes | A theme switch in the header: light, dark, and the client's own colour; kept per user | Owner, `docs/feedbacks.md` line 14 |
| 79 | The job itself is editable | A job page shows its title and full description, both editable after creation. Editing the description offers to draft the criteria again; confirmed criteria change only when the user confirms | Owner, `docs/feedbacks.md` lines 15 and 27 |
| 80 | Reading a CV without downloading it | The original CV is read in the page, rendered by the server page by page, sent with no-store headers. There is no download button and no file link | Owner, `docs/feedbacks.md` line 17. Replaces "open original" as a download in default 49 |
| 81 | Real volumes | The seeded product holds more than 100 CVs per client, including the 25 real public ones (kept outside git, loaded through upload); Silico also holds its quarter's 1,000 and more. One junior job receives more than 100 CVs. No upload or job has a cap on the number of CVs | Owner, `docs/feedbacks.md` lines 28 to 31 |
| 82 | Importing from sources | "Import from a source" on a job pulls a batch of 100 or more CVs from a mock job board (TopCV, LinkedIn, a mailbox) on a manual trigger, through a source connector module per source that turns its input into the same upload operation. Each import is a run, labelled with its source | Owner, `docs/feedbacks.md` line 32. Week 2 picture: CV import as an adapter module |
| 83 | Modules a person can see | Each client has several modules, and the product shows them: a Modules page lists, for the signed-in client, each module, what it does and what it last did. Both pilots have: a LinkedIn module (shows how many new CVs wait there, imports them on one click, from mock data), a mock-data import module (one click imports random prepared CVs that were not uploaded before, with about 1 in 10 a repeat, safe to click many times), and a mock email and notification module (a message on screen and a line in the log; nothing is really sent). Carbon Bank also has the HCM module (Pragmati's core HR system) and a light-screen module (default 85). Silico also has the modules of its own workflow: the client pod wall, the anonymous client review, the placed-person restriction. A client may have any number of modules; none is core code | Owner, `docs/feedbacks.md` and `docs/features.md`, 4 Dec evening |
| 84 | The core alone | The sign-in page has a third card: a plain client with no module at all, on which every core flow works (job, criteria, upload, screening, shortlist, link, review, erase). It proves the core runs alone. No Carbon Bank or Silico code sits in the core under any circumstance | Owner, `docs/feedbacks.md` and `docs/features.md`, 4 Dec evening |
| 85 | Carbon Bank's machines | Carbon Bank runs on weak machines with little memory and a small screen (about 1366 wide). Its screens are instant: no animation, no glow, no heavy effects, a compact layout. This is a client setting applied through its light-screen module, not a condition in a screen. Other clients keep the motion of default 65 | Owner, `docs/feedbacks.md` and `docs/features.md`, 4 Dec evening |
| 86 | HCM asks, it does not block | When a job's position is missing from the HCM system or has no budget, the HCM module asks in a popup: the position is missing, or it has no budget; continue anyway? The recruiter may continue; the choice is stored as an event. This replaces the hard refusal of step 1 | Owner, `docs/feedbacks.md` and `docs/features.md`, 4 Dec evening |
| 87 | Logs are whole logs | The activity log is the log of the whole system for that client. A click on a line opens the full entry: every field and the full text or JSON. Columns are not fixed to when, what, CV, job, who. The same holds for the runs list and the jobs list: a click shows everything stored about that run or job | Owner, `docs/feedbacks.md` and `docs/features.md`, 4 Dec evening |
| 88 | Upload is by hand first | Uploading CVs starts with the files: drop or pick, done. The source defaults to "uploaded by hand"; no source must be picked first. The "when the people agreed" field is not on the upload page: its default per source lives in Settings. Next to the upload area, the import modules show how many new CVs wait in each outside source and import them on one click | Owner, `docs/feedbacks.md` and `docs/features.md`, 4 Dec evening |
| 89 | Fewer clicks | The common action on every screen takes one click from where the user is. Dates are picked with quick choices (in 3 days, in 7 days, in 14 days) next to a calendar, for example when a link ends | Owner, `docs/feedbacks.md` and `docs/features.md`, 4 Dec evening |
| 90 | Reading a CV | A click on a CV opens it over the list as a preview, without leaving or hiding the list; it closes or hides with one click or Escape; it carries the quick actions, with "Add to shortlist" among them. A CV is never downloaded, by bank and data law; if a download is ever needed it is a setting that is off, and each use is logged | Owner, `docs/feedbacks.md` and `docs/features.md`, 4 Dec evening |
| 91 | Shortlists and what is pending | Each job shows who is on its shortlist, to whom it was sent, and what is still waiting for an answer; one page lists every shortlist that waits, across jobs | Owner, `docs/feedbacks.md` and `docs/features.md`, 4 Dec evening |
| 92 | Fits in 4 GB | The whole stack runs in under 4 GB of memory on the Raspberry Pi 5 or 4 for several days. The fallback is a few hours on a stronger machine | Owner, `docs/feedbacks.md` and `docs/features.md`, 4 Dec evening |

## 6. Left out, and said so on the page

Running or showing the old system. The production controls of data room 5.4 that no must step needs (`.agents/docs/decisions/008-data-room-security-items-left-out.md`): a chained hash over events, a key per client, storage pinned to Vietnam, seven years of audit keeping, signed calls between services, multi-zone running. Approving a hiring request, and the Excel tracker it would replace. More than one approver, and any step for the risk committee. Job-board connections: the source is a label on the upload. Bench roll-off and the cross-pod search. Pod locks. Interview scheduling. Offers. Payroll and bench-system handoff. Dashboards for managers. Reading scanned images. Adding Artifacts 10 to 12 to the course site, which lives in a repo agents here cannot edit.

## 7. Only the owner

- Going to the clinic, and passing on what real people said. Raw notes are enough. Put them in `docs/validation/` or say them in a session.
- Conclusions and titles. Agents write signals and numbers.
- Explaining every number aloud on Monday. The demo sheet is the aid.
