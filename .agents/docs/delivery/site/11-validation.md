Agent draft.
---
tab: Validation
id: a11
status: draft
---

# 11 Validation: what the clinic must show, and what changed

Saturday 5 Dec, morning: a live clinic with one Carbon Bank recruiter and one Silico recruiter. This tab holds the plan for both audiences, the hypotheses with their pass and fail lines, the script per client, and the Clinic Change Log. **The clinic has not run yet.** Every "reading today" below is the drafter's own walk on the live site, at script speed, on a mock AI: a floor to compare with, not a result.

## Two audiences

| | Decision makers | Daily recruiters |
|---|---|---|
| Who | Carbon Bank: the HR head (buyer) and the security chief (veto). Silico: the talent head (buyer) and the CTO (veto) | One Carbon Bank recruiter or recruitment-operations power user; one Silico offshore technical recruiter |
| When | Not stated by the course; the Monday 7 Dec review at the latest | The Saturday clinic |
| What they must see | The vetoes cleared: no identifying detail and no executive pay band reach the AI, no read crosses a pod or pay-band wall, big uploads do not fail, Silico runs with no HR system. The cost per evaluation against [$0.08](#ref-SR-12). Each statement number traced to a step and a stored event, measured or projected | Their own daily steps on the product: upload CVs, read the AI's band and its quoted line, change a band, send a shortlist, read the log |
| What we learn | Whether the evidence answers their veto and their money question, and whether they ask for a next step | Whether they finish unaided, in how many clicks and seconds, whether they reach for Excel, Outlook, Word or Slack, whether they trust the quotes |

Two of the Silico recruiter's three tests from the brief cannot be run: finding a rolling-off engineer and seeing pod locks. Both are left out of the build. They stay as questions about the last time it happened, so the answer still says whether they matter.

## Hypotheses

A pass line marked "guess" has no source; the owner may move it. Clicks and seconds are written down by the facilitator; stored events fix the true time between two actions afterwards.

**Daily recruiters**

| # | We assume | Pass | Fail | Reading today (drafter's walk) | If it fails, we change |
|---|---|---|---|---|---|
| R1 | A recruiter uploads CVs to a job and sees who fits, with no help | Task 1 unaided, [8 clicks or fewer](#ref-SR-33) (guess) | A hint, or more clicks | [5 clicks](#ref-SR-32) on Carbon Bank | The upload page and the step after it |
| R2 | The product stops the detours | 0 reaches for Excel, Outlook, Word or Slack across the 3 tasks | 1 or more | Not measured | The step where they reached out |
| R3 | The recruiter trusts the AI's quotes | [60% or more](#ref-SR-33) of the quotes they check judged the right line | Under 60%, or they open every CV anyway | Real run: [77 of 77 quotes found in the CV text](#ref-SR-21). That counts text found, not a recruiter's agreement | What the AI quotes, or how it is shown |
| R4 | The recruiter can override the AI, and the log names who | Override unaided in 4 clicks or fewer, with a reason of [20 characters or more](#ref-SR-33); the stored event names the user | Needs help, or no user on the event | [3 clicks](#ref-SR-32) plus the typed reason | The actions menu or the reason box |
| R5 | Sending a shortlist is quick | First person added to link sent in [15 minutes or fewer](#ref-SR-33) | Over 15 minutes | [8 clicks](#ref-SR-32); stored [3.0 seconds](#ref-SR-29) on a script | The send dialog or the hide step |
| R6 | Silico: one click hides everything that identifies a person | 0 names, phones, emails, profile links or employers found in 3 anonymous CVs | 1 or more | A story check found an employer name left; reported fixed, not re-run on live | The anonymizer lists |
| R7 | Carbon Bank: the reviewer opens the masked link with no refusal | 0 refusals with the right password (today [71% of clicks fail](#ref-SR-15)) | Any | 0 refusals on the walk | Link and password handling |
| R8 | The recruiter finds the AI run when something looks wrong | Names the model, tokens and cost of one CV's AI call, unaided | Cannot, or needs a hint | [4 clicks](#ref-SR-32) on Carbon Bank | The route from a CV to its AI calls |
| R9 | Silico: bench roll-off and pod locks matter more than what we built | Not testable; left out | | Question only | If weekly use, the owner reopens the selection |

**Decision makers**

| # | We assume | Pass | Fail | Reading today | If it fails, we change |
|---|---|---|---|---|---|
| D1 | The security vetoes are cleared | Every probe refused or hidden, [at least 3](#ref-SR-33): a branch manager looking for executive pay, one pod looking for a person fenced to another, a wrong password five times | One probe gets through | Assignment check on live: the bank's pay-band probe and the Silico pod probe both return 0 rows with a stored refusal; on an earlier version the wrong-password lock and the [pay-band refusal](#ref-SR-49) were checked in full | The row filter or the link rule, first |
| D2 | The AI costs far under the line | At or under [$0.08 an evaluation](#ref-SR-12) on a real run | Above | [$0.000788](#ref-SR-19), 10 CVs, reads only | The model, the cache, the number of calls |
| D3 | Each number can be traced | 3 numbers picked at random, each traced to step, events and route in 1 minute (guess) | Fewer than 3 of 3 | Not measured | The trace table or the log filters |
| D4 | Projections are never shown as measured | 0 numbers on screen labelled measured that the trace marks projected | 1 or more | The numbers screen labels each figure quoted, target, measured or projection | The label on the page |
| D5 | The cheap model agrees with the best model often enough | Same band as the golden set in [60% or more](#ref-SR-33) of pairs | Under 60% | [10 of 10](#ref-SR-21) on the real run; the live check page holds a small golden set with rounds on the mock AI, not a real-model round | The prompt, the tags, the criteria design |
| D6 | The buyer wants the next step | At least one request that costs them something (a pilot date, a sample of their data, an introduction) | Only compliments | None | The pitch and the ask |

## The clinic script

Three hands-on tasks per client, read aloud in the recruiter's words, with no button named. The facilitator writes clicks, seconds, hints, where they stopped, and every reach for an outside tool. [Five of the six tasks](#ref-SR-37) were walked to the end on live; Silico's first task was blocked by an AI limit of $0 left by a test, since set back and not walked again. On the live site the assignment check walked the recruiter's part of each task with a script: [Carbon Bank 5, 6 and 7 clicks in 2.8, 17.3 and 6.2 seconds; Silico 5 and 7 clicks in 3.1 and 5.8 seconds](#ref-SR-63). No task was stopped by the product. Not timed: the reviewer's answers, the recruiter's confirm, and Silico's third task.

| Task | Goal, in the recruiter's words | Finished when | Shortest walk |
|---|---|---|---|
| Carbon Bank 1 | "Three new CVs came in from the job board for the payments job. Put them in and tell me who looks right." | The three show with a fit and, below strong, the missing must-have | [5 clicks](#ref-SR-32) |
| Carbon Bank 2 | "The AI calls this one a good fit. I do not trust it yet. Show me why, check the line it quotes is really in the CV, and if I disagree, change it." | Two quoted lines read against the CV; band left or changed with a reason | [5 clicks](#ref-SR-32) and a typed reason |
| Carbon Bank 3 | "Put these three on a shortlist and get it to the branch manager so he can say yes or no. He must not see ID numbers or phones." | Link waiting; the reviewer answers all three; the recruiter confirms | [8 clicks](#ref-SR-32) to send |
| Silico 1 | "Three new engineers' CVs for the client's React role. Put them in and tell me who fits." | As Carbon Bank 1 | Blocked on the walk (AI limit at $0) |
| Silico 2 | "The client wants three finalists today, with no names, no contact details and no employers. Get it to them." | Anonymous view checked, link sent, reviewer answers, recruiter confirms | [8 clicks](#ref-SR-32) to send |
| Silico 3 | "My manager asks what the AI did with these CVs and what it cost. Show me, and show me the line the AI relied on for one person." | One quoted line found in the CV, and one AI call with model, tokens, cost and time | [5 clicks](#ref-SR-32) in two parts |

**Questions about the last time (Mom Test).** Never "would you use this?". Asked before the screen is shown, so the answers are not about the screen. A sample per client:

| Carbon Bank recruiter | Silico recruiter |
|---|---|
| Think of the last vacancy you got CVs for from a job board. Walk me through what you did until you had a list you could discuss. | Think of the last batch of CVs you screened for a client. Walk me through it. How long did each part take? |
| Last time you uploaded a batch of CVs, what happened? How many, and what did you do when it failed? | The last time you anonymised CVs for a client, how many and how? How long did one take? |
| Think of the last CV a tool scored badly. What did you do? | The last time an AI or a tool ranked someone you disagreed with, what did you do? |
| Tell me about the last time you sent a shortlist to the bank manager or to Risk. How did it get there, and what came back? | Last time you sent finalists to a foreign client, which channel did you use, and how long did the answer take? |
| On Friday, what did you do with the approval workbook, and what happens when it is wrong? | Think of the last time you needed an engineer who was rolling off a project. How did you find out who was free? |

Each answer is written word for word, with the hypothesis it feeds and "signal" or "noise". A compliment or a wish is noise. The last real time is the signal. The only commitment signal is what they would give up to go further.

## Clinic Change Log

**Clinic feedback (Saturday 5 Dec).** Empty until the clinic. One row per remark, word for word, with who said it, adopt, park or reject, the reason, what shipped by Sunday, and the commit. No remark is written here before the clinic, and none is simulated.

| # | Feedback, word for word | Who | Decision | Reason | What shipped |
|---|---|---|---|---|---|
| | | | | | |

**The owner's own feedback before the clinic: [14 rows shipped](#ref-SR-34).** Real, from the owner while the product was built. Each was adopted and shipped; [the commit of each is in Source](#ref-SR-40).

| Feedback | What shipped |
|---|---|
| The sign-in page lists ten names nobody remembers; one user per client | Two client cards; one click signs in the client's one recruiter |
| Text is hard to read; nothing says which client you are in | A made-up logo, name and colour per client on every screen; larger body text |
| The mock data does not follow the data room | Carbon Bank's branches and departments, Silico's 18 pods, each unit with its manager (seed and schema; screens follow) |
| Why several sign-ins for several pods? | One recruiter per client holds every unit |
| Motion and some fun | Motion that explains what changed; off under reduced motion |
| Do not split normal users from admins | One kind of staff user |
| The schema fits two pilots, not a general core | One general schema with client modules; a third client on rows and settings (screens follow) |
| The word "demo" everywhere | Treated as a real pilot on every screen |
| One recruiter with full rights per client, no sign-in personas | One card and one user per client |
| Tags as a dropdown do not scale | A tag is picked by typing, with suggestions; the same box filters |
| Where is my notification? | A bell with a count and a "Recent" panel |
| Telling apart CVs with the same name and title | A second line on the card says what differs |
| A colour theme switch | Light and dark |
| Why download the PDF? | The CV is read in the page, quoted lines marked; no download |
