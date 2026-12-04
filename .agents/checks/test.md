# Working checks: Test owner

Guidelines drafted by agents. They are not rules and they are expected to shift. This role rewrites them when the goals, the project or the data room change (`../GUIDE.md`, section 3).

Last reviewed: round 001, plan step, 4 Dec. Brought up to date for the fourth `DONE.md` (23 must steps, new numbers), the user tester role, and the stage 1 exit lines in `STAGES.md`. Not yet run: the check command is built in this round's build step.

## Checks

| # | Check | How it is measured | From |
|---|---|---|---|
| 1 | Every must step has a script that drives the real product (screen, API, database), for both clients | Count the 23 must steps in `DONE.md` section 3 with no script in `tests/checks/steps/`. Target 0. Guards: none. | `DONE.md` section 3, general |
| 2 | One command, `node tests/checks/run.mjs`, prints one line per check of every role and one line per exit line of the current stage. A check with no script prints fail, missing | Run it. Lines equal the rows in `.agents/checks/*.md` plus the exit lines. The summary fills the `STATUS.md` scoreboard with no hand editing. Guards: none. | general, owner, `STAGES.md` stage 1 exit line 7 |
| 3 | The full demo story passes three times in a row from a clean reset, for both clients. Stage 3 and later: on the live site. Before that: local, with the AI mock | Scripted run of the 23 must steps. Guards: all. | `DONE.md` section 1 row 1, `STAGES.md` stage 3 |
| 4 | The tests catch real breaks | Break one thing on purpose in each of the 3 flows, and delete one registered script. Breaks caught: all. Guards: none. | general |
| 5 | The same input gives the same result three runs in a row, for the command and for the story run | Run each three times with no change between, compare the output. Guards: none. | general |
| 6 | Random and malformed input to every endpoint never causes a server error. Starts at stage 2, when the API exists | Automated fuzz run from the API description. Server errors: 0. Guards: 2, 14, 15, P4. | general |
| 7 | Every failing exit line of the current stage, every failing check that has a script, and every reviewer or security finding is on the issue list with an owning role. Checks with no script yet are counted by the command, with one grouped issue line per role | Count such fails with no issue line or no owner. Target 0. Guards: none. | owner, `STAGES.md` section 1 |
| 8 | The command never crashes, and needs no service, Docker or network. A missing, empty or half-written input file prints fail, not an error | Rename each input in turn (a checks file, `DONE.md`, `STAGES.md`, `criteria.md`, one script) and run. A line is printed for every remaining row, and the output has no stack trace. Guards: none. | owner (round 001 brief), `STAGES.md` stage 1 exit line 7 |
| 9 | Code health holds: types, lint, format, Python type check, counts, test wiring, pins, doc truth, coverage map, secrets, general core. No count above its ceiling; ceilings only go down | `node tests/checks/health.ts` ends `PASS`. Ceilings: `tests/checks/health-baseline.json`. Also run by the pre-commit hook (`.githooks/pre-commit`) and CI. Guards: none. | `checks/gates.md` gate 3 part A; `runs/002-skeleton-and-slice-a/stack-review.md` section 5 |
| 10 | The SQL tests pass on a database built from nothing | `sh db/tests/run.sh` on a throwaway container (`pragmati-data-test`); every line but the third-client file passes. No container: parked. CI job `sql` runs it on every push. Guards: none. | `db/CLAUDE.md`; stack review finding 1 |
| 11 | The API tests pass against a running stack | `node tests/api/run-all.mjs <API_BASE>`: last line `all N passed`. Runs only when `API_BASE` names a stack that answers; else parked. Guards: none. | stack review finding 1 |
| 12 | A made-up third client (a hospital group with departments) fits with rows and settings only | `db/tests/50_third_client.sql`, run with check 10: all "third client:" lines pass. Fails today, by design: it is the measure for the general-core schema pass. Guards: none. | `checks/gates.md` gate 3 row 6; `runs/002-skeleton-and-slice-a/core-schema-review.md` sections 4 and 7 |

## How the command reads this file

Only the table under "## Checks" counts. A row counts when its first cell is a whole number. A check's place is its file name and its number, so a role that renumbers a check must also move the script. `Guards: <step ids>.` inside a row names the must steps it guards (`all` or `none` also work). A row with `Parked: <reason>.` prints parked. The same two markers work in every role's file; where a role has none, the list in `tests/checks/guards.json` (kept by the test owner: `STAGES.md` section 2, last bullet under "Pass lines set on 4 Dec") is used.

## Issue list

One line per issue in `.agents/issues.md`: what fails, how to see it, which check, which role owns it, open or fixed. The orchestrator picks work from this list. An issue closes only when its check passes.

## Watch for

- Tests that pass against mocks of our own code.
- A test edited to match a bug.
- Issues described so loosely that nobody can reproduce them.
- A script that still passes after its check was rewritten. When a check's meaning changes, its script is rewritten in the same round.
- A script that prints pass for part of a check. A check passes when all of it does.
- The command's own scripts (`tests/checks/scripts/test/`) run the command again. Set `CHECK_NESTED=1` in the child so it skips them, or it never ends. Use `CHECK_NO_SCRIPTS=1` to run nothing.
- Never rename or empty an input in the real repo to test the command: other roles are writing there. Copy the inputs to a scratch folder and set `REPO_ROOT`. Take one snapshot first, so a role writing mid-run cannot change the expected line count.
- The roles index has headings like `**Check cold** (note)`. Read the group from the bold text only.
