# Done: what the finished work is

Agent draft, 4 Dec, second version. Sections 2 and 3 follow the owner's message of 4 Dec. The owner's messages and `docs/` overrule any line here. To change a line, the owner edits it, or writes the new rule in `docs/`.

This file says what to deliver. [STAGES.md](STAGES.md) says in what order, and how the loop knows it is finished.

## 1. Finished means

All five are true by Sun 6 Dec, 20:00 (the hand-in closes at 23:59, Vietnam time).

| # | Result | Proof |
|---|---|---|
| 1 | The demo story in section 3 runs on the live site, for both clients | The scripted run passes 3 times in a row from a clean reset (test check 3) |
| 2 | Every number the product shows about a flow comes from stored events | Recomputed from the database, it equals the shown number (telemetry check 2, demo check 2) |
| 3 | The written parts in section 4 exist | Each file is there and passes the reviewer's checks |
| 4 | Saturday's feedback is in the feedback log. Each line is decided. Adopted lines are shipped | Demo check 5. Each adopted line has a passing check |
| 5 | No working check that guards a must step fails | Check command output. Other checks may be parked under the stuck rule. Checks may shift for the reasons in the guide, section 3 |

## 2. What we build, and why these flows

**The product (owner, 4 Dec).** One simple web app. A recruiter keeps job descriptions and a CV library, uploads many CVs at once, matches CVs to a job, builds a shortlist, sends it to someone to check, sees what is waiting, and acts on the answer. Carbon Bank and Silico use the same screens. Each gets its own small differences.

**How flows are picked (owner, 4 Dec, in this order).** The weights are an agent default.

| # | Criterion | Weight |
|---|---|---|
| 1 | Cuts AI cost the most, and proves the AI screening works | 35 |
| 2 | Cuts work hours and removes outside tools such as Excel, Word, email and Slack | 30 |
| 3 | Clears the security decision-makers: no leak, data kept private, data erased when the law asks, CVs made anonymous | 20 |
| 4 | Low effort in two days | 15 |

**The pick.** Scores are 1 to 5 per criterion, on the 10 paired stages of the course handout. The product owner writes the full table in the selection sheet and checks each number against the data room.

| Rank | Stage | Cost and AI | Hours and tools | Security | Low effort | Score | In? |
|---|---|---|---|---|---|---|---|
| 1 | 04 Screen CVs with AI | 5 | 5 | 4 | 3 | 4.50 | Yes |
| 2 | 05 Shortlist, make anonymous, send for review | 2 | 4 | 5 | 4 | 3.50 | Yes |
| 3 | 03 CV library: bulk upload, sources, duplicates | 3 | 4 | 3 | 3 | 3.30 | Yes |
| 4 | 01 Approve a hiring request | 1 | 5 | 3 | 3 | 2.90 | No |
| 5 | 10 Dashboards and erasing data | 2 | 3 | 4 | 3 | 2.85 | Erasing only |

| Flow | Course flows | Today, then target (handout numbers, to be checked) |
|---|---|---|
| CV library | CB-F3, SI-F3 | Bank: 2 to 4 days of intake lag, duplicates found by eye in Excel. Silico: 4 to 16 hours waiting on Slack |
| Screen CVs | CB-F4, SI-F4 | Bank: 6 days to 2. Silico: 11.5 hours to 1.25. AI cost $4.12 a run to $0.08 per CV |
| Shortlist and review | CB-F5, SI-F5, and the guest decision from SI-F7 | Bank: 7 days to 3. Silico: 5.5 hours of Word to 15 minutes |

**What this pick gives up.** The bank's approval tracker in Excel stays. It holds 64% of hiring requests and is the HR lead's main ask. The Excel this demo removes is the recruiter's own: the duplicate check, the screening notes and the shortlist. The demo sheet says so.

## 3. The demo story

This is the acceptance test. The demo owner turns each step into script lines (screen, action, result). The test owner automates them. Each step runs once per client on the same screens. The main progress number is **must steps passing for both clients, out of 15**.

| Step | Who | Does | Must see | Stored proof | Level |
|---|---|---|---|---|---|
| 1 | Recruiter | Saves a job description | Bank: the job is tied to a budgeted position from the mock HR system. Silico: the job is tied to a client pod and needs no HR system | The job row. Silico: no HR position, no error | must |
| 2 | Recruiter | Uploads 40 CVs in one go, into the library and onto the job. Each CV carries where it came from and when the person agreed | Accepted at once. Progress shown. All 40 read in full. No timeout. The old limit was 25 | Accept time 250 ms or less. Pages read equals pages in the file, for every CV. Source and consent time on every CV | must |
| 3 | Recruiter | The upload holds one file twice, and one person from two sources | The repeated file is skipped. The person is one record with both sources. A count shows. The recruiter can split a wrong merge | AI calls made for the duplicates: 0 | must |
| 4 | Recruiter | Picks the job, then picks CVs: this upload, or the whole library they may see. Runs the match | A ranked list. Each CV has a band and the CV lines behind it. The 4-page bilingual senior CV is in the top band and shows "4 of 4 pages read". The AI rejects nobody. Cost per CV shows | Cost per CV $0.08 or less. Rejections made by the system: 0. Personal details were hidden before any text went to the AI | must |
| 5 | Recruiter | Changes the filters 5 times | The list re-sorts at once. Added AI cost shows $0 | 5 filter events. New AI calls: 0 | must |
| 6 | Recruiter | Moves one CV up with a reason. Rejects one with a reason | The AI band and the person's decision both show. A reason of 20 characters or more is needed | A decision event with role, old value and new value. It cannot be changed | must |
| 7 | Someone who should not see | Bank: a branch manager searches for executive pay. Silico: a recruiter in the EU pod looks for a person fenced to the US pod | Nothing found, with a plain message | Rows returned: 0. One blocked-access event | must |
| 8 | Recruiter | Adds 5 people to the job's shortlist. Hides identity with one click | The job shows its shortlist count. Silico: names, phones, ID numbers, emails, profile links and employer names are replaced. Bank: ID number, phone and pay are hidden, the name shows | No AI call. A scan finds 0 personal details left before a link can be made | must |
| 9 | Recruiter | Picks who checks the shortlist and sends it | Bank: a risk reviewer with no account. Silico: a client manager with no account. A "Waiting" list shows, per reviewer: sent, opened, decided, and when the link ends | Link-made event. Files exported or emailed: 0 | must |
| 10 | Reviewer with no account | Opens the link. Records yes, hold or no for each person, with a comment | The masked shortlist, with no sign-in | Opened event. One decision event per person, with the reviewer's role | must |
| 11 | Recruiter | Sees the answer in a "Needs you" list. Confirms "move to interview" for the people accepted | Nothing moves without the recruiter's click. The person's status changes. The hiring manager is told through one mock email. The screen names the next stage, which is not built | A status event with the recruiter's role. One notice-sent event | must |
| 12 | Admin | Erases one person, on that person's request | The CV file, the read text, the search data and the stored AI results are gone. Open links no longer show the person. A receipt remains with no personal detail | Rows left for that person: 0, in every table. One erasure receipt | must |
| P1 | Presenter | Opens the event panel | Each step above adds an event as it happens. Only the current client and pod show | Events are stored. No personal data in any | must |
| P2 | Presenter | Opens the numbers panel | For each flow and client: today's number, the target, and what this run measured. A projection is never labelled measured | Recomputed from stored events, it equals the shown number | must |
| P3 | Presenter | Runs the reset | The story can start again from step 1 | One command, no redeploy | must |

**Should steps, built only after all 15 must steps pass, in this order.**

1. A person withdraws from a job. They leave the shortlist. An open link shows the current list.
2. Silico: a client accepts an engineer in one pod. Other pods no longer find that person. A shortlist that held them marks "no longer available" and never names the other client. That recruiter gets a notice.
3. A link opened after 72 hours, or after it was taken back, is refused with a plain message.
4. A small edit to the job text reuses stored AI results.
5. The AI is down: the product says so and the recruiter carries on by hand.
6. One bad file in a batch is refused and the rest go on.
7. A hidden instruction inside a CV is flagged.
8. A job is closed or deleted: its shortlist links stop, and the people stay in the library.
9. A 100-CV Silico upload.

**Level rule.** Agents never park, drop or weaken a must step. Agents may park a should step under the stuck rule.

## 4. Written parts

Each agent-written file under `docs/` starts with the line `Agent draft.` The owner removes that line to adopt the file. Agents do not edit an adopted file.

| Part | Artifact | Must hold | Where |
|---|---|---|---|
| Selection sheet | 10 | The four criteria and weights from section 2. All 10 paired stages scored. The 3 picks, the first one left out, and what the pick gives up | `docs/product/` |
| Flow sheet, one per flow | 10 | User. Steps today. Steps after. Tool switches removed. What fails and how it recovers. A table of shared, bank-only and Silico-only parts. Events. One Impact Statement per client, in the course wording, with the step maths | `docs/product/` |
| System map, mocks page, decision notes | 10 | Every part and what it talks to. Each mock, its contract and its fail switch. A note for each choice that differs from the data-room stack | `docs/architecture/`, `docs/decisions/` |
| Validation plan | 11 | Two audiences. Each thing to learn has a pass or fail number and the change if it fails. 3 hands-on tasks. Questions about what people did. One sheet for a questions-only clinic, one for a hands-on clinic | `docs/validation/` |
| Feedback log | 11 | Each line: the feedback, who said it, real or simulated, adopt, park or reject, the reason, what shipped | `docs/validation/` |
| Event list and trace table | 12 | Each Impact Statement number, its events, its formula, and whether it is measured or projected | `docs/telemetry/` |
| Demo sheet for the owner | all | How to run the story in 90 seconds. The reset command. What is left out. One number to say aloud per Impact Statement, with its source and its step | `docs/demo/` |
| Recording | all | The scripted run of the story, 3 minutes or less, saved by the test run | `docs/demo/` |

## 5. Defaults taken

Each open choice has a default here. Agents use the default and do not ask. The owner changes a line to overrule it.

| # | Choice | Default | From |
|---|---|---|---|
| 1 | Which 3 flows | CV library, screen CVs, shortlist and review. Approvals are out | Owner's criteria, 4 Dec. Scores in section 2 |
| 2 | AI output | Four bands, at 0.80, 0.55 and 0.30. The AI never rejects. A person decides pass, hold or reject. Both values are stored | Data room 3.3, section 4.1 |
| 3 | What counts as the same CV | The same file: skipped, never scored twice. The same person, by email or phone: one record, every source kept, and the recruiter can split it. The same person on two jobs: one person, one application per job | Handout stage 03. Test data check 6 |
| 4 | What counts as the same job text | Jobs are never merged. A job whose text is unchanged, after tidying spaces and letter case, reuses stored AI results | Sandbox safety rules, section 5 |
| 5 | Matching the whole library | A low-cost pass over every CV the user may see. The costly pass runs on the top candidates only. A CV read once is never read again | Data room 5.4, section 4.2 |
| 6 | Who owns a person's record | The client. Nothing is shared between clients. Inside Silico, one person record serves all pods. The job, the application, the notes, the scores and the client's answers belong to one pod. A person fenced to one pod is hidden from the others | Sandbox safety rules, section 2. Data room 5.4, section 2.2 |
| 7 | After the reviewer answers | A recruiter's click moves the person on. The demo ends at "moved to interview". Interviews, offers, payroll and the bench system are named and not built | Data room 5.4, section 3.1: a person signs off every AI-led step |
| 8 | Notices | One "Needs you" list in the app, filtered by job and by kind. One mock email for people with no account. No Slack, no chat | Replaces the email chase in handout CB-F5, step 4 |
| 9 | Erasing a person | In. Consent time is stored at upload. Erasing removes the file, the read text, the search data and the stored AI results, and leaves a receipt | Data room 5.4, section 3.1. Owner's criterion 3 |
| 10 | Access rules in the demo | In. Filter by client, pod and pay band, with a stored event for each refusal | Data room 5.4. Security checks 1 and 5 |
| 11 | Guest link | Built for real: make, open, end at 72 hours, take back, log. Only sign-in is mocked | Working agreements. Data room 5.4, section 2 |
| 12 | Hiding identity | Fixed rules and lists. No AI call | Silico's ChatGPT ban. Data room 5.4, section 3.2 |
| 13 | What a bank risk reviewer sees | Name, role history, certificates. Hidden: ID number, phone, pay. Shown on the page as an assumption | Cold review. Not confirmed by a person |
| 14 | AI in the demo | The mock, answering from the 30 test cases. A real low-cost model sits behind a setting. Cost from the mock is labelled "modelled" | AI check 7 |
| 15 | Cost unit | Show both: cost per CV, target $0.08, and cost per batch run | The two units differ about 100 times between sources |
| 16 | Days and hours saved | Three rows: today, target, measured in this run. Days and hours saved are projections and are labelled so | Cold review, issue 10 |
| 17 | Numbers that conflict between sources | Use the right-hand column of "Number conflicts" in `sources/workspace/reference/review-fable.md`. Check each against the data room first | Guide, section 1 |
| 18 | CV files | The data room holds 30 test cases with one line of CV text each, and no CV files. The test data designer makes the files, labelled synthetic | Sandbox AI kit. Working agreements |
| 19 | Clinic format | Unknown. Prepare both sheets. Run both on Friday with agent personas, labelled simulated | Cold review, issue 1 |
| 20 | Stack | The data-room stack. `docs/deploy.md` already sizes it. The architecture owner may differ with a decision note | Data room 5.1 |
| 21 | Hand-in form | The live site, the repo, the written parts, the recording | `docs/deploy.md` |
| 22 | Team or solo, time zone | Solo. Vietnam time | Not stated in the course files |

## 6. Left out, and said so on the page

Approving a hiring request, and the Excel tracker it would replace. Importing from job boards: the source is a label on the upload. Bench roll-off. Interview scheduling. Offers. Payroll and bench-system handoff. Dashboards for managers. Reading scanned images. Adding Artifacts 10 to 12 to the course site, which lives in a repo agents here cannot edit.

## 7. Only the owner

- Going to the clinic, and passing on what real people said. Raw notes are enough. Put them in `docs/validation/` or say them in a session.
- Conclusions and titles. Agents write signals and numbers.
- Explaining every number aloud on Monday. The demo sheet is the aid.
