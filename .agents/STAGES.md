# Stages: the order of work, and how the loop knows it is done

Agent draft, 4 Dec. [DONE.md](DONE.md) says what to deliver. This file says in what order, what each stage must prove before the next starts, and which numbers the orchestrator watches.

## 1. One rule

Run every check each round. Fix only the fails that block the current stage's exit. Everything else goes on the issue list and waits.

## 2. Stages

A stage is passed when every exit line is true in check output. No person approves a stage. Times are Vietnam time.

| # | Stage | Exit: every line is true | Latest |
|---|---|---|---|
| 1 | Contract | Every number and rule in `DONE.md` and the checks that came from the data room has been compared with the session notes, and differences are fixed and logged. Each of the 15 must steps has a criterion (given, when, then), a scenario with its expected result, and its events. Steps missing any: 0. The 3 flow sheets and the selection sheet exist. The API, table and event contracts are written. The check command prints one line per check, and a missing check counts as a fail. A cold reader with only `DONE.md` and the flow sheets can say what each step shows. Points of doubt: 0 | Fri 13:00 |
| 2 | Thin slice | Steps 2 and 4 with 10 CVs pass on the live site for one client: upload, read, band shown, event stored. One command starts the product from a clean copy. A push reaches the live site with no manual step | Fri 17:00 |
| 3 | Full story | All 15 must steps pass 3 times in a row from a clean reset, on the live site, for both clients | Fri 23:59 |
| 4 | Proof and cold checks | The numbers panel equals a recompute from stored events. Security checks 1, 2, 3 and 5 pass. The reviewer has walked the 4 user types and the 4 decision-makers. Every finding is on the issue list with an owner. Findings on a must step are fixed. The 30 AI test cases have a recorded result | Sat 06:00 |
| 5 | Clinic ready | The story passes on the live site after a reset. The recording exists. The validation plan, both clinic sheets and the demo sheet exist. Both sheets were run with agent personas, and the results are in the feedback log, labelled simulated. The inbox has one line: ready, with the link | Sat 08:00 |
| 6 | After the clinic | Every feedback line is decided. A line is adopted only if it moves cost, tools removed, or hours and days saved, or clears a veto. Each adopted line has a check, and it passes. The story still passes | Sun 18:00 |
| 7 | Hand-in | All five lines in `DONE.md` section 1 are true. A reviewer who has not seen the written parts reads each one cold and reports. `STATUS.md` shows the result. The inbox holds the hand-in list: links, what passes, what fails, what was cut | Sun 20:00 |

**Roles per stage.** Not every role runs in every round. At most 5 at a time.

| Stage | Roles active |
|---|---|
| 1 | Product, architecture, test data, test, then the reviewer for the exit |
| 2 | Data, backend, UI, infra, test |
| 3 | Data, backend, UI, AI evaluation, telemetry, test |
| 4 | Telemetry, security, reviewer, test, plus whoever owns the findings |
| 5 | Demo and validation, reviewer, test, infra |
| 6 and 7 | Whoever owns each adopted line, then test and reviewer |

**Clinic freeze.** No push to `main` on Sat 5 Dec from 08:00 to 13:00. Work goes on in a branch. The live site stays on the last `story-ok` tag.

**Stage 6 input.** The owner's clinic notes are the one thing only a person can give. If there are none by Sat 18:00, work goes on with the should steps and the open issues. The feedback log then holds simulated lines only, and says so.

## 3. When a stage is late

At a stage's latest time, the orchestrator does these in order and writes each in `decisions.md`. It does not ask.

1. Park the should steps and every general check that no exit line names.
2. Make the part behind a must step simpler. What the user sees and what is stored stay the same.
3. Use a smaller data set for the step, and say so on the demo sheet.

Never: fake a result, type in a number, drop a must step, skip the reset, or show an event that is not stored.

If a must step still fails at Sat 08:00, the demo goes ahead with what passes. The inbox lists the failing steps in plain words.

## 4. Numbers the orchestrator watches

Written in `STATUS.md` every round, from check output only.

| Number | Healthy | If not |
|---|---|---|
| Must steps passing for both clients, out of 15. The main number | Rises every round | Flat for two rounds: change the plan. Split the step, try another approach, or move the model up one level. Say which in `STATUS.md` |
| Exit lines true for the current stage | Rises every round | Same as above |
| Checks that passed last round and fail now | 0 | Fix these before any new work |
| Findings from a cold checker or the owner that no check caught | Falls each round | Each one becomes a check in the same round |
| Inbox items added this round | 0 | See section 5 |
| Agents that stopped to wait | 0 | The brief was missing a default. Fix the brief template or `DONE.md` |
| Must steps parked | 0, always | Unpark and apply section 3 |
| Checks changed this round | Each has a line in `decisions.md` that names what changed to cause it | A check that changed with no cause behind it is put back |
| Open conflict tickets older than one round | 0 | Settle them before writing briefs |
| Usage at round start and round end | Under the limit in the guide | Stop starting agents. Write the state in `STATUS.md` |
| Hours to the current stage's latest time | Above 0 | Apply section 3 |

## 5. A question is a missing line

Before any agent writes an inbox item, it looks in the order of the guide, section 1. If none answers, it takes the choice that is cheapest to undo and logs it.

An item reaches the inbox only if it is on the owner-only list in the guide. For every other question raised in a report, the orchestrator finds the missing line, adds a default to `DONE.md`, and logs it in `decisions.md`. Nobody asks the same thing twice.

## 6. Reviews

Every review is cold. The reviewer sees the output, never the builder's notes or reasons. It reports and does not fix. Where possible it runs on a different model from the builder.

| When | Who | Sees only | Judged against | Result goes to |
|---|---|---|---|---|
| Stage 1 exit | Reviewer | `DONE.md`, flow sheets, criteria | Can each step be tested? Does each number have a source? Does each feature trace to a pain in the data room? | Issue list |
| Every round from stage 2 | Test owner | The running product | The story and the criteria | Issue list, scoreboard |
| Stage 4 | Security owner | The live site and its API | Security checks | Issue list |
| Stage 4 | Reviewer, as 4 user types and 4 decision-makers | The live site | Reviewer checks 7 and 8 | Issue list, feedback log as simulated |
| Stage 7 | A reviewer new to the work | The written parts and the live site | A cold reader can say the recommendation, its cost and its biggest risk in 30 seconds. A guess is shown as a guess. The strongest case against is on the page. No codes or file names in the prose | Issue list |

A finding closes only when its check passes. A finding with no check gets one.

If a builder disagrees with a finding, it raises a conflict ticket (guide, section 4). The ranking in the guide, section 1, decides on facts. If the sources are silent, the cold checker wins on anything a user sees, and the builder wins on anything a user does not.

## 7. When the loop stops

| Stop | Condition | Last act |
|---|---|---|
| Done | Stage 7 exit is true | Inbox: the hand-in list |
| Budget | Usage is at the limit | `STATUS.md`: stage, main number, next step. Inbox: one line |
| Deadline | Sun 20:00 | Hand in what passes. Inbox: what fails |
| Nothing left | Every open item is parked or owner-only | Inbox: the items, each with its default |

A new orchestrator with no chat history must be able to restart from `STATUS.md` after any stop.
