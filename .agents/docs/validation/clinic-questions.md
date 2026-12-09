Agent draft.

# Clinic sheet 2: questions only (Mom Test)

For a clinic where nobody clicks, or for the minutes before and after the hands-on tasks in [clinic-hands-on.md](clinic-hands-on.md). The teacher called Saturday a "deep dive", which may mean talk, not clicks. This sheet works with no screen.

The rule, from the brief: ask about past behaviour, not opinions of your idea (`sources/session6/week3-delivery-brief.md:90`). The example the hints give: "Last time the AI scored a CV wrong, what did you do?" Never "would you use this?" (`sources/workspace/04-hints.md`).

## Rules for the person asking

1. Do not describe the product first. Do not show a screen until the questions are done, or the answers will be about the screen.
2. Ask for the last time, and for a real example: "the last time", "last week", "the most recent one". Ask for the story in steps: "and then?"
3. Never ask what they think, like or would do. If they answer with "usually" or "I would", ask "when did that last happen?"
4. When they name a tool, a person, a delay or a number, ask for the number and who else was in it. Do not write the number you hoped for.
5. Write what they said word for word. Compliments are noise. A wish ("it would be nice if") is noise. A detail of the last real time is the signal.
6. Silence is fine. Count to five before the next question.
7. At the end, ask what they would give up to get it: a meeting, a sample of their own CVs, an introduction. Write the answer word for word. That is the only commitment signal ([plan.md](plan.md), row D6).
8. Each question below says which hypothesis it feeds. Skip any a recruiter has already answered in passing.

## Carbon Bank recruiter

Opening, 3 minutes: how long they have recruited, which jobs they handled last month, which tools they opened yesterday between 9 and 11 (not a list: ask them to walk the morning).

| # | Question | Feeds | Listen for |
|---|---|---|---|
| 1 | Think of the last vacancy you got CVs for from a job board. Walk me through what you did from the moment the files arrived until you had a list you could discuss. | R1, R2 | Each tool and each copy step. Where they typed names into Excel. Time between steps, in days |
| 2 | Last time you uploaded a batch of CVs, what happened? How many, and what did you do when it failed or timed out? | R1 | The number that failed, the workaround (small chunks, skipping), who they told |
| 3 | The last time you were sure the same person came in twice, how did you find out, and what did you do about it? | R2 | By eye, by Excel, never |
| 4 | Think of the last CV a tool scored badly, or that you thought it scored badly. What did you do? | R3, R4 | Whether they opened the PDF, argued, overrode, ignored the tool. Who they told |
| 5 | When you last had to check why a CV was ranked where it was, how did you do that? How long did it take? | R3 | What evidence they wanted: a quote, a page, a score. What they do now |
| 6 | Tell me about the last time you sent a shortlist to the bank manager or to Risk. How did it get there, and what came back? | R7, R5 | Outlook, PDFs, the HTTP 403, how many days to the answer, how many reminders |
| 7 | What did that shortlist contain that you would not have wanted outside the bank? What did you do about it? | R6, D1 | ID numbers, phone, pay. Whether they redacted by hand |
| 8 | On Friday, what did you do with the file called `v14.xlsm`, and what happens when it is wrong? | R2 | What the Excel is for, who owns it. Whether this product touches it (it does not: left out, `d995f05:.agents/DONE.md`, section 6) |
| 9 | Last time something went wrong with a candidate's data, such as a CV reaching someone it should not, what happened next? | D1 | Who found out, how long it took, who was told |
| 10 | Last time the system you use was down or the AI was frozen, what did you do that day? | R8 | Fallback habits. The 15-minute Citrix timeout, if it comes up |

Closing: "Who else would I need to talk to about this? Could you introduce me?"

## Silico recruiter

Opening, 3 minutes: how many pods they work for, how many CVs they handled last week, which tools they opened yesterday between 9 and 11.

| # | Question | Feeds | Listen for |
|---|---|---|---|
| 1 | Think of the last batch of CVs you screened for a client. Walk me through it from the files to the shortlist. How long did each part take? | R1, R2 | Tabs, folders, Excel. The 25-CV limit workaround. Hours per batch |
| 2 | The last time you anonymised CVs for a client, how many were there and how did you do it? How long did one take? | R6, R5 | Word, by hand, minutes per CV, what slipped through |
| 3 | Tell me about the last time a client saw something in a CV that you meant to hide. What happened? | R6 | The leak, who noticed, the cost to the account |
| 4 | Last time you sent finalists to a foreign client, which channel did you use, and what came back? How long did the answer take? | R5 | Slack, email, the 18 client channels. Whether the PDFs came back or stayed there |
| 5 | The last time an AI or a tool ranked someone you disagreed with, what did you do? | R3, R4 | Whether they overrode, where, and whether anyone saw |
| 6 | You cannot use public ChatGPT for CVs. When did you last want to, and what did you do instead? | R6 | The workaround. Whether anything else is in use that nobody has approved |
| 7 | Think of the last time you needed an engineer who was rolling off a project. How did you find out who was free? How long did it take? | R9 | Slack #talent-sos, a call, a sheet. Whether it happens weekly. This feature is not built; this answer tells us whether it should be |
| 8 | The last time two pods wanted the same engineer, what happened? | R9 | Who decided. How they found out. How often |
| 9 | Last time a stored or reused AI result would have saved you a re-run, what did you do? When did you last re-run the same filter, and how often a week? | D2 | The "11 to 18 filter re-runs" the handout gives, in their words (`.agents/docs/product/number-check.md`, N25) |
| 10 | Last time a client asked you why you picked those people, what did you say? Where did you get the evidence? | R3 | Quotes, pages, memory. Whether they would want the AI's line in front of them |

Closing: "Who at Silico decides whether this goes further? What would they want to see?"

## Decision makers (if they come)

These are for Thao Vu and Mai Truong (the buyers), Hoang Le and Jason Dang (the vetoes) (`sources/workspace/00-problem.md:16`). Past behaviour again.

| # | Question | Feeds | Listen for |
|---|---|---|---|
| 1 | The last time a hiring tool was approved or refused here, who said what, and what decided it? | D6 | The real approval path |
| 2 | Tell me about the last time the AI was frozen or a data leak was found. What was asked of the vendor afterwards? (CISO, CTO) | D1 | The evidence they asked for, in their words |
| 3 | The last time a vendor sent you a cost per unit, how did you check it? | D2, D3 | Whether they would audit a number and by what route |
| 4 | When you last reviewed a vendor's numbers, which one did you not believe, and why? | D4 | What makes a projection believable or not |
| 5 | What did you ask the last vendor to do before you would talk about a pilot? | D6 | The concrete next step, a date, a sample of their own data |

## What to write down after each answer

| Field | Example |
|---|---|
| Who and which client | Carbon Bank recruiter |
| Question number | 6 |
| Their last real time, in their words | "Last Tuesday I emailed five PDFs, then Risk could not open the link, so I printed..." |
| Number or tool named | 5 PDFs, Outlook, printing |
| Who else was involved | the branch manager |
| Hypothesis it feeds | R7 |
| Signal or noise | Signal |
| Real or simulated | Real |

A line that comes from an agent persona is marked simulated and is never counted as a result.
