Agent draft.

# Clinic sheet 1: hands-on tasks, one script per client

For a hands-on clinic. Three tasks for the Carbon Bank recruiter and three for the Silico recruiter, on the live site `https://pragmati-demo.vad37.com`. The questions-only sheet is [clinic-questions.md](clinic-questions.md). The numbers each task feeds are in [plan.md](plan.md), section 2.

The brief says what each recruiter will test (`sources/session6/week3-delivery-brief.md:104-105`), and the owner's Focus is: upload a CV, the AI scores it, the log shows it, the AI run can be checked (`docs/guide.md`, Focus). The tasks are built on both. Every task was walked once on the live site by the drafter on 5 Dec, 00:30 to 00:45 Vietnam time (4 Dec 17:30 to 17:45 UTC), through a headless browser that counted real clicks. Those clicks are the shortest honest path. A recruiter's clicks and seconds will be higher, and the walk is the floor to compare with. The live AI is a mock, so its replies are ready-made and cost nothing.

## How to run a task

- Read the "goal" aloud, in the recruiter's words. Do not name a button.
- Say nothing else. If they stop for 20 seconds, ask "what are you looking for?" and write the answer down. A hint is the second help, and every hint is counted.
- Stop the task when the "finished" line is true, or when the recruiter says they would give up. Write where they stopped.
- Record for each task: clicks, seconds, hints given, where they stopped, any outside tool they reached for (Excel, Outlook, Word, Slack, paper), and what they said while doing it, word for word.
- Clicks count mouse clicks and taps. Typing, scrolling and the Escape key are not clicks.

## Before the clinic (once per client, by the facilitator)

1. Sign in as the client's user on the sign-in page: the card "Open Carbon Bank" (user Khanh Bui) or "Open Silico" (user Huy Tran). Both are mock sign-in. One click.
2. Make one job from the saved text and confirm its criteria: Carbon Bank "Payment Operations Specialist" (unit Payment Operations Centre), Silico "Senior Frontend Engineer (React)" (pod US Core Payments). The drafter did this at 4 Dec 17:30 UTC for both clients, in 5 clicks each: Jobs, New job, Pasted text, Create job, Confirm criteria. Job names start "Clinic rehearsal". Make a fresh one for the real recruiter, so their list starts empty.
3. Pick three CV files that the site has never held. The same file twice is skipped as a repeat, so a file used in the rehearsal will not give a fresh run. Files not used in the rehearsal, from `fixtures/cvs/variants/` (made on demand; see `fixtures/cvs/CLAUDE.md`): Carbon Bank `bank/Duong_Cong_Hieu_Profile.pdf`, `bank/Bui_Khanh_My-Resume.pdf`, `bank/Hoang_Cong_Viet-Resume.pdf`. Silico `silico/Ethan_Luong_CV.pdf`, `silico/Ho_Dieu_Anh_Profile.pdf`, `silico/CV_Huynh_Tuan_Bach.pdf`. If the run page says "Repeats skipped" above 0, swap a file.
4. Check the AI limit on the AI cost page (Carbon Bank $10.00 today). See the blocked task below for Silico.
5. For tasks C3 and S2, a second person plays the reviewer on a second screen or a phone. They need no account.

## Carbon Bank recruiter (Khanh Bui)

Their daily reality and what they will test: Citrix VDI with a 15-minute timeout, manual ZIP imports from job boards, manual CV scanning, Outlook packets because Risk gets HTTP 403, the Friday `v14.xlsm` crunch. Does the product stop them opening Excel; can they trust the AI's citations; does the Risk review work without a 403 (`sources/session6/week3-delivery-brief.md:104`).

### Task C1. Put new CVs in and see who fits

| | |
|---|---|
| Signed in as | Khanh Bui, Carbon Bank |
| Start screen | The Jobs list, with the job "Payment Operations Specialist" on it |
| Goal, in their words | "Three new CVs came in from the job board for the payments job. Put them in and tell me who looks right." |
| Finished when | The job's list shows the three people, each with a fit (strong, good, partial or low) and, for anyone below strong, the missing must-have named |
| We record | Clicks, seconds, hints, where they stopped, outside tools reached for, whether they open a CV to check the fit |
| Walked on live | 5 clicks: Upload CVs on the job's row, choose files (a file window opens: counted by hand), "Upload 3 files", "Watch this run", "Open the job". 9.5 s at script speed, of which the run itself takes 4 s. The upload was accepted in 13 ms. Opening one CV for its lines is 1 more click |
| Stops to watch | The file window; whether they see "Watch this run" or go back to Jobs by the menu; whether they wait for the run to reach Done |

### Task C2. Check the AI before trusting it

| | |
|---|---|
| Signed in as | Khanh Bui, Carbon Bank |
| Start screen | The job's list with the three screened CVs |
| Goal, in their words | "The AI calls this one a good fit. I do not trust it yet. Show me why, check the line it quotes is really in the CV, and if I disagree, change it." |
| Finished when | The recruiter has read at least 2 quoted lines against the CV text, and has either left the band or changed it with a reason. If they changed it, the card shows both "You" and "AI" |
| We record | Clicks, seconds, hints. For each quote checked: right line, wrong line, or cannot tell. Whether they changed the band; the reason they typed (word for word) |
| Walked on live | Evidence: 2 clicks from the list: the CV (the quick look lists each criterion with its quoted line and page), then "Read the CV" (quoted lines are highlighted in the text). Closing the reader is 1 more click, or the Escape key. Override: 3 clicks, "Actions", "Move up to Strong fit", "Move up", plus a typed reason of 20 characters or more. Total 5 clicks and one typed reason. 5.0 s and 3.4 s at script speed |
| Stops to watch | Whether they find the highlight in the CV; whether they ask who decides the band; what they do when the AI is wrong; whether they feel they must open every CV anyway |

### Task C3. Send the shortlist to the bank manager

| | |
|---|---|
| Signed in as | Khanh Bui, Carbon Bank. A second person is the bank manager, with no account |
| Start screen | The Jobs list |
| Goal, in their words | "Put these three on a shortlist and get it to the branch manager so he can say yes or no. He must not see ID numbers or phones." |
| Finished when | The Links page lists the link as "Waiting"; the reviewer opens it with the link and password and answers all 3 people; the recruiter sees the answer in "Needs you" on Home and confirms |
| We record | Recruiter: clicks, seconds, hints, where they stopped, outside tools. Reviewer: opens, refusals, clicks, seconds. The count of "refused" opens with the right password |
| Walked on live | Recruiter to the link sent: 8 clicks from the Jobs list (Open list, Add to the shortlist 3 times, Hide identity, Send for review, Send to 1 person, Done), 6.7 s; the Links page is 1 more click. The reviewer, with no sign-in: typed the password and then 7 clicks (Open the shortlist, then Yes, Hold or No and Send answer for each of 3), 3.2 s, 0 refusals. The recruiter's answer: 3 clicks, "Home", the answer line, "Confirm: move 1 person to Ready for HR". 5.0 s |
| Stops to watch | Whether they see that the link and password show only once and must be copied; whether they look for a recipient to type (it is filled from the unit's settings); whether they ask where the committee goes (the risk committee has no step of its own, `d995f05:.agents/DONE.md`, section 2) |

## Silico recruiter (Huy Tran)

Their daily reality and what they will test: 18-pod tool sprawl, hunting in Slack #talent-sos, ChatGPT banned so 40 minutes of manual redaction a CV, bench roll-offs nobody sees, two pods pitching the same engineer. Can they find a rolling-off engineer in seconds; does one-click anonymization beat Word editing; are multi-pod locks impossible to miss (`sources/session6/week3-delivery-brief.md:105`).

### Task S1. Put new CVs in and see who fits

| | |
|---|---|
| Signed in as | Huy Tran, Silico |
| Start screen | The Jobs list, with the job "Senior Frontend Engineer (React)" on it |
| Goal, in their words | "Three new engineers' CVs for the client's React role. Put them in and tell me who fits." |
| Finished when | As C1: the three people show on the job's list with a fit and the missing must-have |
| We record | As C1 |
| Walked on live | **Blocked on live today.** The upload was accepted in 6 ms and the run read, hid identity and then stopped: all 3 CVs show "Failed. The AI budget is used up. Screen this CV by hand." Cause: the Silico AI limit on live is $0.00. The event `budget.changed` of 4 Dec 17:05 UTC, by the Silico user, set it from $10.00 to $0 (it is the story run's limit test) and no event sets it back (read 4 Dec 17:44 UTC, `GET /api/cost`, `GET /api/events?name=budget.changed`). Carbon Bank's limit is $10.00 and C1 passes there. The drafter did not set the limit back: the live site is read only for this work. Clicks to the failure screen: 4 (Upload CVs, choose files, Upload 3 files, Watch this run). Before the clinic: set the Silico limit back on the AI cost page ("Set the limit", a number up to $10) and walk S1 again. It is the one task not finished on live |
| Stops to watch | As C1. With the limit at $0, watch what the recruiter does with the plain failure message: this is also the recovery path of `.agents/docs/product/flow-1-screening.md` ("The AI budget is used up") |

### Task S2. One click to anonymous, then send to the client

| | |
|---|---|
| Signed in as | Huy Tran, Silico. A second person is the client's engineering manager, with no account |
| Start screen | The Jobs list |
| Goal, in their words | "The client wants three finalists today, with no names, no contact details and no employers. Get it to them." |
| Finished when | The recruiter has seen the anonymous version (the "Before and after" view or the guest page) and found no name, phone, email, profile link or employer; the link is sent; the reviewer answers; the recruiter confirms |
| We record | Clicks, seconds, hints. What they find in the anonymous view that identifies a person (the number found: pass is 0). Whether they say how long this took them in Word last time. Outside tools reached for |
| Walked on live | Recruiter to the link sent: 8 clicks from the Jobs list (Open list, Add to the shortlist 3 times, Hide identity, Send for review, Send to 1 person, Done), 6.4 s. The reviewer: password then 7 clicks, 2.7 s, 0 refusals; the guest page showed "Person 1, Person 2, Person 3", job title and years, and "No name, contact details or employers". The recruiter's answer: 3 clicks, 5.1 s. "Confirm: move 1 person to Interview" |
| Stops to watch | Whether they trust the one click without reading the result; whether they open "Before and after"; whether they ask for the original CV (not offered at the anonymous level) |

### Task S3. Find out what the AI did

| | |
|---|---|
| Signed in as | Huy Tran, Silico |
| Start screen | The job's list |
| Goal, in their words | "My manager asks what the AI did with these CVs and what it cost. Show me, and show me the line the AI relied on for one person." |
| Finished when | The recruiter has found, for one CV, the quoted line in the CV text, and, in the product, one AI call row with its model, tokens, cost and time |
| We record | Clicks, seconds, hints, where they stopped. Which page they went to first (AI cost, Runs, Activity log). Whether they say the figures mean something |
| Walked on live | Evidence: 2 clicks from the list (the CV, "Read the CV"; 7 lines highlighted on the page), 4.6 s. AI call: 3 clicks, "AI cost", "See every AI call", one row; 4.4 s. The Activity log route is 2 clicks, "Activity log" and a line, which opens every stored field of the entry. Pick a row whose "What came of it" says "Paid call": on live today the newest Silico rows are refusals, because of the $0 limit above |
| Stops to watch | Whether they find the call rows from the job or only from the menu; whether "Words in / out" (what the screen calls tokens) makes sense to them |

### Stand-in for the part of the Silico test that is not built

Silico's recruiter will want to find a rolling-off engineer in seconds and see multi-pod locks. Bench roll-off and pod locks are left out on purpose (`d995f05:.agents/DONE.md`, section 6). Nothing in the product answers that test. The nearest thing is searching the CVs the client already holds. It is not a task, because it is not what they asked for. It was walked once so it can be offered if time is left: "CVs" in the menu, click the search box, type "Go", click a result: 3 clicks, 5.8 s, 32 of 300 CVs found. Two things were seen on that screen: some cards carry the placeholder "[EMPLOYER]" in the job title (the mask of the employer name shows in the card), and the CVs with no stored facts, such as the three from S1, have no title. A recruiter will see both.

## What the walk found, in one place

| Finding | Where | Effect on the clinic |
|---|---|---|
| The Silico AI limit on live is $0 | S1, S3 | S1 cannot finish. Set the limit before the clinic |
| Runs the drafter did not make were added to the Silico rehearsal job by the Silico user between 17:32 and 17:34 UTC (10-file and 1-file uploads), so it lists 39 CVs, not 3. The cause was not looked for (other test scripts share the live site) | All | Use a fresh job for the real recruiter, and give it a name no test script looks for |
| The tokens are called "words" on the AI pages | C2, S3 | A recruiter may ask. Say "tokens" |
| The screen's time figures read 0.0 days for a 4-second run | Numbers panel | Do not show that panel to a recruiter without saying the units |
| The reviewer link and password show once, in the send dialog | C3, S2 | A recruiter who clicks "Done" first has lost them; the mock message box holds both messages |
