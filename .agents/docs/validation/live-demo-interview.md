Agent draft, 7 Dec, from the owner's class notes (observation over opinion; inner and outer loop; four insight channels).

# Live demo interview: one user on the real product

One session, about 35 minutes, one person, their own client (Carbon Bank or Silico). Four parts in this order: **warm-up on what happened**, **the feature, shown without selling**, **watch them use it**, **debrief and the ask**. The tasks are in [clinic-hands-on.md](clinic-hands-on.md); the hypotheses (R1 to R9, D1 to D6) and their pass lines are in [plan.md](plan.md). This sheet is the talk around the tasks.

## The rules (read before the session)

1. **What they do beats what they say.** People are polite, hide their pain, and cannot speak for colleagues. Every claim gets checked against what they did on screen and what the log stored.
2. **Never push a direction.** Do not name a button, do not say "fast", "one click", "accurate", "easy". Do not agree or disagree. Do not fill silence: count to five.
3. **Past, not future.** "Usually" or "I would" gets "When did that last happen? Walk me through it."
4. **Numbers and names.** When they name a tool, a delay or a person, ask how many, how long, who else.
5. **Word for word.** Write their sentence, not your summary. Compliments and wishes are noise.
6. **Lab or real.** Note where the session runs: our laptop and network (lab), or their own work machine, browser and firewall (real). Anything that worked in the lab is not yet proven at their desk.

Banned: "Would you use this?", "Do you like it?", "Isn't this easier than...?", "As you can see...", "Is this useful?"

## Before the session (facilitator, 5 min)

- Fresh job and three CVs the site has never held (see the hands-on sheet, "Before the clinic").
- **Silico: open the AI cost page and check the limit is above $0.** On 4 Dec it was left at $0 by a test, which makes S1 fail with "The AI budget is used up".
- Log page open on a second screen. Write the start time, so the session's events can be read afterwards.
- A note sheet with the "say vs do" table at the bottom of this file.

## Part 1. Warm-up: what happened last time (8 min, no screen)

Do this before they see anything. Once they see the product, every answer is about the product.

| # | Question | Feeds | Listen for |
|---|---|---|---|
| W1 | Walk me through yesterday between 9 and 11. Which windows did you have open? | R2 | The real tool list, in order. Copy and paste steps |
| W2 | Think of the last vacancy you screened. From the moment the CVs arrived to a list you could discuss, what did you do? And then? | R1, R2 | Each step, each tool, days between steps |
| W3 | What went wrong that time? What did you do about it, and who did you tell? | R1 to R7 | The workaround. Who carries the cost |
| W4 | Last time a tool or the AI ranked someone you disagreed with, what did you do? | R3, R4 | Opened the CV? Overrode? Ignored the tool? Told anyone? |
| W5 | Last time you sent a shortlist out (to the branch manager or Risk / to a foreign client), how did it go, and how long until the answer came back? | R5, R6, R7 | Outlook, PDFs, the 403, Slack channels, hand redaction, reminders |
| W6 | Last time you (or your team) dropped a tool, or went back to Excel or Word for a job, what made you do it? What did it cost? | Market pulse | The switch trigger. Price, fit, a refusal by IT. This is the churn question |

Client probes, only if they come up on their own:

- **Carbon Bank:** the Citrix 15-minute timeout, ZIP imports from job boards, `v14.xlsm` on Friday, Risk unable to open links.
- **Silico:** about 40 minutes of Word redaction per CV, Slack #talent-sos, the 25-CV limit, the ChatGPT ban, two pods pitching one engineer.

## Part 2. The feature, shown without selling (1 min)

Say this, then stop talking:

> "This is a pilot, not a finished product. I didn't design it for you, so anything that trips you up is useful to us, not your mistake. I'll give you a job to do, as you'd do it at work. Please think aloud. I'll stay quiet unless you're stuck."

Then read only the task's goal from the hands-on sheet, in their words (C1 to C3 or S1 to S3). No tour, no feature list, no "this saves you X hours". The product has to sell itself in what they manage to do.

## Part 3. Watch them use it (15 to 20 min)

Run the three tasks. The only things you may say:

| When | Say | Why |
|---|---|---|
| They stop for 20 s | "What are you looking for?" | Where the screen failed them (counts as help 1) |
| Something surprised them | "What did you expect to happen?" | Their mental model against ours |
| They hesitate before a step | "What would you do now, at your desk?" | The detour: Excel, Outlook, Word, Slack, paper (R2) |
| They read an AI band or quote | "How would you check that?" | Trust: do they open the CV every time (R3) |
| Stuck after help 1 | Give one hint, write it down | Every hint counts against the pass line |

Record per task: clicks, seconds, hints, where they stopped, outside tools reached for, words said. Do not ask for an opinion between tasks.

## Part 4. Debrief and the ask (6 min)

| # | Question | Feeds | Listen for |
|---|---|---|---|
| D1 | You just did that. Last time you did it for real, what was different? What step did you skip here that you'd normally do? | R2 | The missing step. Often an outer-loop gap (data, rules, other systems) |
| D2 | At [the step where they paused], what were you thinking? | R1, R8 | The exact thing they could not find or did not believe |
| D3 | What did you check by hand here that you'd still check by hand tomorrow? | R3 | Where trust stops |
| D4 | After this, what would you still have to do before the manager / client sees it? | R2, R5 | The work the product leaves outside |
| D5 | Who else touches this before it's done? Could you introduce me? | D6 | The people this user cannot speak for |
| D6 | We want to try it on one real vacancy of yours next. What would have to happen for that? Who would say no? | D6 | A date, a sample of their CVs, an introduction to the CISO or CTO. A compliment is not an answer |

## After the session: say against do

Fill one row per remark. Read the log for the session window to fill the third column.

| They said (word for word) | They did (observed) | The log shows (events) | Gap? | Hypothesis | Loop | Channels agreeing |
|---|---|---|---|---|---|---|
| | | | | | | |

**Loop: where the fix lies.**

- **Inner loop:** what they touched on screen. Fixable now in the page: a button they could not find, a label they misread, a highlight they missed, the link and password shown only once. Fix and re-walk.
- **Outer loop:** what they never see. Back end, data, rules, other systems: the AI budget, the quality of the quoted line (prompt or model), the access filter behind a 403, upload limits, what reaches the AI, the mock AI on live. If changing the screen would not stop it happening again, it is outer loop. Escalate it with the evidence.

**Channels: when a finding is proven.** Each channel answers one thing; act when two or more agree.

| Channel | Here it is | It tells you | Blind spot |
|---|---|---|---|
| Telemetry | The event log of the session | Where: step, time, count | Not why |
| Support tickets | Their complaints and workarounds in W3 and during tasks | Who, and what it costs them | Biased; they name the wrong cause |
| User research | This session: watching, think-aloud, debrief | Why: their mental model | Small sample, our presence changes behaviour |
| Market pulse | W6 and D6: switching stories, the commitment | Stakes: is money at play | Lagging and noisy |

If Carbon Bank and Silico hit the same block with the same cause, it is one platform fix, not two client fixes. Write it once and mark both.

Rows go into [change-log.md](change-log.md), section 1, marked real with the person's name.
