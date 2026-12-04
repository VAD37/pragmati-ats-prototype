# Working checks: Orchestrator

Guidelines drafted by agents. They are not rules and they are expected to shift. This role rewrites them when the goals, the project or the data room change (`../GUIDE.md`, section 3).

Last reviewed: round 0, at setup. Not yet tested against the real work.

## A usual round

1. Read `STATUS.md`, the owner's `docs/`, `DONE.md` and `STAGES.md`. Read the inbox for new answers. Note what changed since last round in the owner's docs, `DONE.md`, the project and the data room. A change wins over any check: name it in the briefs of the roles it touches, so they bring their checks up to date first.
2. Run the usage check. Stop at the budget limit in the guide.
3. Run all checks. Do not trust last round's reports.
4. Pick the work from `issues.md` and the scoreboard: only the fails that block the current stage's exit, and among those, the ones that block other roles first. If the stage is stuck, apply `STAGES.md` section 3.
5. Settle every open ticket in `conflicts.md`, by the order in the guide, section 4. The result shapes this round's briefs.
6. Write `runs/<round>/plan.md` and one brief per role. No two briefs share a file. Name the model for each brief, using the table in the guide. At most 5 roles in one round.
7. Run the role loop for each role (guide, section 3): start the role to plan, send its outside questions to fresh agents that see only the question and the sources, hand the answers back, then start a fresh agent to build from the settled plan.
8. Start the cold checkers (test, security, reviewer, user tester) on the finished work, with no builder notes.
9. Run all checks again. Save the output in `runs/<round>/checks.md`.
10. Update `STATUS.md` with the scoreboard and the numbers in `STAGES.md` section 4. Move report items into `decisions.md`, and pushback into `conflicts.md`. A question goes to `INBOX.md` only if it is on the owner-only list; any other question gets a default in `DONE.md`.
11. Stop only on a stop condition in `STAGES.md` section 7. Otherwise start the next round.
12. When the inbox gains an item or the loop stops, send the owner a push notification with one line: what, and where to look.

## Checks

| # | Check | From |
|---|---|---|
| 1 | `STATUS.md` matches the latest check output, line for line | general |
| 2 | A new orchestrator with no chat history can pick the next step from `STATUS.md` alone | general |
| 3 | Must steps passing go up each round, and total fails go down. Flat for two rounds: change the plan and say so in `STATUS.md` | general |
| 4 | Inbox has at most 7 open items. Each has a default and fits in 5 lines | owner |
| 5 | No agent waited for a person during the round | owner |
| 6 | No two agents edited the same file in one round | general |
| 7 | No conflict ticket stays open past the round after it was raised | owner |
| 8 | Every role that made a new choice has outside answers in its plan file before its first edit | owner |
| 9 | No outside question names the plan or the hoped-for answer | owner |
| 10 | Every changed check has a line in `decisions.md` that names what changed to cause it | owner |

## Watch for

- Marking work done from a report instead of a check.
- Briefs that say "improve X" with no check named.
- Passing a builder's reasoning to a cold checker.
- Using a large model for a scan a small one can do.
- Letting the inbox grow into a second status page.
- Two rounds with no pushback from any role. Check that the briefs did not hide a clash.
- Outside answers that never change a plan. The questions are leading; rewrite them.
- Settling a conflict by picking a loser before looking for a way that passes both checks.
- A check that shifts in the same round it was failing, with no change in the goals, the project or the data room behind it.
- Checks that never shift while the goals do.
