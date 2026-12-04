# Stages: the order of work, and how the loop knows it is done

Agent draft, 4 Dec. [DONE.md](DONE.md) says what to deliver. This file says in what order, what each stage must prove before the next starts, and which numbers the orchestrator watches.

## 1. One rule

Run every check each round. Fix only the fails that block the current stage's exit. Everything else goes on the issue list and waits.

## 2. Stages

A stage is passed when every exit line is true in check output. No person approves a stage. There are no clock deadlines: the owner dropped them on 4 Dec. Order and check output drive the work.

| # | Stage | Exit: every line is true |
|---|---|---|
| 1 | Contract | (1) Each of the 23 must steps has a criterion (given, when, then), a scenario with its expected result, and its events. Steps missing any: 0. (2) Every must step's proof is a number or a yes or no that a script can read, with a pass line. Proofs with none: 0. (3) The 3 flow sheets and the selection sheet exist. (4) The API, table and event contracts are written. (5) The job form, the criteria list, the CV profile and the scoring rule are written as contracts. The AI contract answers each scoring and cost question in `DONE.md` section 2, and the cost design is picked from measured numbers. (6) The security design note exists and answers every question in `DONE.md` section 2. The security owner has attacked it on paper. Holes left open on a must step: 0. A paper walk of step 17 names every table and store the erase touches. (7) The check command prints one line per check, with the must steps that check guards, or "none". A missing check counts as a fail. (8) A cold reader with only `DONE.md` and the flow sheets can say what each step shows. Points of doubt: 0. (9) Every number that reaches a screen or an Impact Statement has been compared with the session notes, and differences are fixed and logged |
| 2 | Thin slice | Steps 2 and 5 with 10 CVs pass on the live site for one client, with a real AI call: upload, read, identity hidden, band shown, event stored. One command starts the product from a clean copy. A push reaches the live site with no manual step |
| 3 | Full story, in slices | The slices pass in this order. A slice passes when its must steps pass from a clean reset on the live site for both clients, a cold user-tester walk of each of its tasks finishes, and its screens pass the screen gate (`DONE.md` line 45). Each passing slice is tagged. Slice A, jobs and screening: steps 1 to 9 and 11. Slice B, sharing: steps 12 to 16. Slice C, the rest: steps 10, 17, 18 and P1 to P5. Then all 23 must steps pass 3 times in a row from a clean reset, on the live site, for both clients |
| 4 | Proof and cold checks | The numbers panel equals a recompute from stored events. Security checks 1, 2, 3, 5, 9 and 10 pass. The reviewer has walked the 4 user types and the 4 decision-makers. The user tester has walked every must step cold in a headless browser as its user type, for both clients, and must steps over their click budget: 0. Every finding is on the issue list with an owner. Findings on a must step are fixed. The 30 AI test cases have a recorded result |
| 5 | Clinic ready | The story passes on the live site after a reset. The recording exists. The validation plan, both clinic sheets and the demo sheet exist. Both sheets were run with agent personas, and the results are in the feedback log, labelled simulated. The inbox has one line: ready, with the link |
| 6 | After the clinic | Every feedback line is decided. A line is adopted only if it moves cost, tools removed, or hours and days saved, or clears a veto. Each adopted line has a check, and it passes. The story still passes |
| 7 | Hand-in | All five lines in `DONE.md` section 1 are true. A reviewer who has not seen the written parts reads each one cold and reports. `STATUS.md` shows the result. The inbox holds the hand-in list: links, what passes, what fails, what was cut |

**Stage 1 is paper, so it is short.** It gets two rounds. An exit line still open after that is closed with the default that is cheapest to undo, logged in `decisions.md`, and the build starts. The owner's measure is working workflows (`DONE.md` section 1), and a budget stop must not land before any screen exists.

**Slices.** A stop of any kind must leave something to show. The last tagged slice is the demo until the next one passes.

**Roles per stage.** Not every role runs in every round. At most 5 at a time.

| Stage | Roles active |
|---|---|
| 1 | Product, architecture and security (both on Fable, for the security design), AI evaluation, test data, test, then the reviewer for the exit |
| 2 | Data, backend, UI, infra, test |
| 3 | Data, backend, UI, AI evaluation, telemetry, test, user tester, and the reviewer for the screen gate |
| 4 | Telemetry, security, reviewer, user tester, test, plus whoever owns the findings |
| 5 | Demo and validation, reviewer, user tester, test, infra |
| 6 and 7 | Whoever owns each adopted line, then test, reviewer and user tester |

**Pass lines set on 4 Dec.** Agent-set, from the owner's tolerance (`DONE.md` line 44). The product and test owners may move them in stage 1, with a line in `decisions.md`.

- Step 2, "the recruiter keeps working": while a run is in progress, another page opens within 2 seconds.
- Step 8: the pass line is 60% same band as the golden set. 85% same band and 97% within one band are what the improvement loop aims at (`DONE.md` lines 26 and 38).
- Step P4: the run finishes, 60% or more of the CVs are read, every failed CV is listed, and a page opens within 2 seconds during the run.
- The scripted story run uses the AI mock on a local run. On the live site it makes real calls once per slice, then reuses the stored results, so repeat runs cost $0.
- `DONE.md` section 1, line 5: the check command's list says which must steps each check guards (stage 1, exit line 7). The test owner keeps that list, so no role has to edit another role's checks.

**Not designed yet (owner, 4 Dec).** How a job is made and from which file types. How the AI turns it into criteria. How fit is scored. How the AI's reading is cut down to save cost. Lines 32 to 37 in `DONE.md` section 5 are the starting point, not the answer. The product, architecture and AI owners settle them in stage 1, each with outside questions.

**Pushes.** Agents push to `main` at any time. The live site follows the latest commit. The last `slice-ok` or `story-ok` tag is the version to go back to.

**Stage 6 input.** The owner's clinic notes are the one thing only a person can give. Until they arrive, work goes on with the should steps and the open issues. The feedback log then holds simulated lines only, and says so.

## 2b. Gates on every piece of work (owner, 4 Dec)

Three cold checks run on every role's report before the orchestrator commits it, and on everything built in a stage before its exit: the **source drift check**, the **validator check** and the **production review**. A fourth, the **assignment check** (owner, 5 Dec), runs at a stage exit, before the clinic and before the submission: what Artifacts 10 to 12 ask for, proved by runs and examples. Their lines, and when each runs, are in [checks/gates.md](checks/gates.md). A stage exit line counts as true only when every gate that applies passes on it. A role's work that fails a gate goes back to that role; it is not committed.

The drift check is what keeps the build on the case: every screen, user, role, permission, setting and service must trace to a source line (`.agents/case-brief.md` gives the lines), and silent areas stay out. The validator check reruns what the report claims. The production review asks whether a careful engineer would keep, extend and deploy the work for years: types, lint, tests, locks, a general core, boundaries, deploy safety.

## 3. When a stage is stuck

A stage is stuck when its exit lines true and the main number are both flat for two rounds. The orchestrator then does these in order and writes each in `decisions.md`. It does not ask.

1. Park the should steps and every check that no exit line names.
2. Make the part behind a must step simpler. What the user sees and what is stored stay the same.
3. Use a smaller data set for the step, and say so on the demo sheet.

Never: fake a result, type in a number, drop a must step, skip the reset, or show an event that is not stored.

## 4. Numbers the orchestrator watches

Written in `STATUS.md` every round, from check output only.

| Number | Healthy | If not |
|---|---|---|
| Must steps passing for both clients, out of 23. The main number | Rises every round | Flat for two rounds: change the plan. Split the step, try another approach, or move the model up one level. Say which in `STATUS.md` |
| Exit lines true for the current stage | Rises every round | Same as above |
| Slices tagged, out of 3 (stage 3) | Rises | Same as above |
| Screens of a must step that fail the screen gate (`DONE.md` line 45) | 0 before a slice is tagged | The UI owner fixes them before building new screens |
| Checks that passed last round and fail now | 0 | Fix these before any new work |
| Findings from a cold checker or the owner that no check caught | Falls each round | Each one becomes a check in the same round |
| Inbox items added this round | 0 | See section 5 |
| Agents that stopped to wait | 0 | The brief was missing a default. Fix the brief template or `DONE.md` |
| Must steps parked | 0, always | Unpark and apply section 3 |
| Checks changed this round | Each has a line in `decisions.md` that names what changed to cause it | A check that changed with no cause behind it is put back |
| Open conflict tickets older than one round | 0 | Settle them before writing briefs |
| Pass lines set by agents with no source, and claims labelled "not measured" | Listed by name | They go on the hand-in list, so the owner sees which targets were made up |
| Usage at round start and round end | Under the limit in the guide | Stop starting agents. Write the state in `STATUS.md` |

## 5. A question is a missing line

Before any agent writes an inbox item, it looks in the order of the guide, section 1. If none answers, it takes the choice that is cheapest to undo and logs it.

An item reaches the inbox only if it is on the owner-only list in the guide. For every other question raised in a report, the orchestrator finds the missing line, adds a default to `DONE.md`, and logs it in `decisions.md`. Nobody asks the same thing twice.

## 6. Reviews

Every review is cold. The reviewer sees the output, never the builder's notes or reasons. It reports and does not fix. Where possible it runs on a different model from the builder.

| When | Who | Sees only | Judged against | Result goes to |
|---|---|---|---|---|
| Stage 1 exit | Reviewer | `DONE.md`, flow sheets, criteria | Can each step be tested? Does each number have a source? Does each feature trace to a pain in the data room? | Issue list |
| Every round from stage 2 | Test owner | The running product | The story and the criteria | Issue list, scoreboard |
| Every round from stage 3 | User tester | The app running locally, in a headless browser, and the user type and goal in plain words | User tester checks | Issue list, UI check 6, reviewer check 7 |
| Every round from stage 3 | Reviewer | A screenshot of each screen in the slice, and the user type | Reviewer checks 9 to 11, the screen gate | Issue list, owned by the UI owner |
| Stage 4 | Security owner | The live site and its API | Security checks | Issue list |
| Stage 4 | Reviewer, as 4 user types and 4 decision-makers | The live site | Reviewer checks 7 and 8 | Issue list, feedback log as simulated |
| Every role report, every stage exit | Drift checker (gate 1) | The diff, `.agents/case-brief.md`, owner `docs/`, `sources/` | `checks/gates.md`, gate 1 | Issue list. The work is not committed until it passes |
| Every role report, every stage exit | Validator (gate 2) | The report, the repo, the running stack, the check command | `checks/gates.md`, gate 2 | Issue list. The work is not committed until it passes |
| Every role report, every stage exit | Production reviewer (gate 3), on Fable | The diff, the repo, tool output | `checks/gates.md`, gate 3 | "Fix now" blocks the commit; "fix soon" to the issue list; "note" to `lessons.md` |
| Stage 7 | A reviewer new to the work | The written parts and the live site | A cold reader can say the recommendation, its cost and its biggest risk in 30 seconds. A guess is shown as a guess. The strongest case against is on the page. No codes or file names in the prose | Issue list |

A finding closes only when its check passes. A finding with no check gets one.

If a builder disagrees with a finding, it raises a conflict ticket (guide, section 4). The ranking in the guide, section 1, decides on facts. If the sources are silent, the cold checker wins on anything a user sees, and the builder wins on anything a user does not.

## 7. When the loop stops

| Stop | Condition | Last act |
|---|---|---|
| Done | Stage 7 exit is true | Inbox: the hand-in list |
| Budget | Usage is at the limit | `STATUS.md`: stage, main number, next step. Inbox: one line |
| Nothing left | Every open item is parked or owner-only | Inbox: the items, each with its default |

The demo is done at the stage 5 exit. That is the furthest agents can reach alone. Stages 6 and 7 need the owner's clinic notes. Without them the loop ends on "Nothing left", and the inbox says so.

A new orchestrator with no chat history must be able to restart from `STATUS.md` after any stop.
