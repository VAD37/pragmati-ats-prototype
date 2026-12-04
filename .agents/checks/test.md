# Working checks: Test owner

Guidelines drafted by agents. They are not rules and they are expected to shift. This role rewrites them when the goals, the project or the data room change (`../GUIDE.md`, section 3).

Last reviewed: round 0, at setup. Not yet tested against the real work.

## Checks

| # | Check | How it is measured | From |
|---|---|---|---|
| 1 | Every criterion has a test that drives the real product: screen, API, database | Count criteria with no such test. Target 0 | general |
| 2 | One command runs every role's checks and prints pass or fail per check. A missing check counts as a fail | The output fills the `STATUS.md` scoreboard with no hand editing | general |
| 3 | The full demo story passes three times in a row from a clean reset | Scripted run | general |
| 4 | The tests catch real breaks | Break one thing on purpose in each flow. Breaks caught: all | general |
| 5 | The suite gives the same result three runs in a row | Run three times, compare | general |
| 6 | Random and malformed input to every endpoint never causes a server error | Automated fuzz run from the API description. Server errors: 0 | general |
| 7 | Every failed check and every reviewer or security finding is on the issue list with an owning role | Count issues with no owner. Target 0 | owner |

## Issue list

One line per issue in `.agents/issues.md`: what fails, how to see it, which check, which role owns it, open or fixed. The orchestrator picks work from this list. An issue closes only when its check passes.

## Watch for

- Tests that pass against mocks of our own code.
- A test edited to match a bug.
- Issues described so loosely that nobody can reproduce them.
