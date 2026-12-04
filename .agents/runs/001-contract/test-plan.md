# Plan: test, round 001

## Do my checks still fit?

No. They dated from round 0. What changed, and what I did:

- `DONE.md` is in its fourth version: 23 must steps with new ids (1 to 18, P1 to P5). Check 1 counted "criteria"; it now counts must steps with no story script. Check 3 now says both clients and names where it runs (local with the AI mock before stage 3, the live site from stage 3).
- Stage 1 exit line 7 defines the command: one line per check, with the must steps it guards or "none", a missing check counted as a fail. Check 2 now names the command (`node tests/checks/run.mjs`) and the scoreboard it fills. The brief adds that it never crashes and needs no service, Docker or network: new check 8.
- Check 5 now covers the command's output as well as the story run (brief "done when": three runs, same output).
- `STAGES.md` section 1 says only fails that block the exit are fixed, and the rest wait on the list. About 130 checks have no script yet, so listing each on the issue list would bury the real fails. Check 7 now lists failing exit lines, failing checks that have a script, and findings, with one grouped line per role for checks with no script.
- Check 6 (fuzz) gets "starts at stage 2": there is no API yet. No other change.
- Check 4: the 3 flows replace "each flow", and deleting a registered script is added as a break.
- Each check now names the must steps it guards (`Guards:` in the row). Only check 3 guards steps outright (all 23), and check 6 guards 2, 14, 15 and P4. The rest say none.

## What I will change

- `tests/checks/run.mjs`: the command. Plain Node, no packages. Serves test check 2. Exit 0 when nothing fails, 1 when any check fails, 2 only for a bad option.
- `tests/checks/lib/`: shared readers (markdown tables, `DONE.md` step ids, `criteria.md`). Serves checks 2 and 8.
- `tests/checks/scripts/<role>/<n>.mjs`, `tests/checks/stages/<stage>-<line>.mjs`, `tests/checks/steps/<id>.mjs`: where scripts are registered (below). I write the stage 1 ones. Serves checks 2 and 7.
- `tests/checks/guards.json`: which must steps each check guards, for every check that does not say so in its own row. Serves check 2.
- `tests/checks/CLAUDE.md`: index plus the registration rule in a few lines. `tests/CLAUDE.md`: one index line.
- `.agents/issues.md`: one line per failing stage 1 exit line, with its owner. Serves check 7.
- `.agents/runs/001-contract/test-report.md`: the output of three runs, the rename test, and what I need from other roles.

### How the command works

Reads, never writes, `.agents/checks/*.md` (all except `CLAUDE.md`).

1. **Tables.** In each file, only the table under `## Checks` counts. The columns are found by the header names (`#`, `Check`, `From`), so the orchestrator's 3-column table and the 4-column tables both work, and the user tester's "Effort budgets" table is ignored. A row counts when its first cell is a whole number. Pipes escaped as `\|` are kept. A file with no such table prints one line: fail, no check table.
2. **Roles and groups.** Role order and group names come from `.agents/roles/CLAUDE.md` (the bold group headings and the role links in order). The role name is the file's first line minus "Working checks: " and a trailing "owner" or "designer", which matches the `STATUS.md` scoreboard names. A role in that index with no checks file prints one fail line, "no checks file". A checks file not in the index goes to group "Other". The orchestrator is group "Run".
3. **Guards.** Order: a `Guards: ...` marker in the row (ids, `P1 to P5` ranges, `all`, `none`), then `tests/checks/guards.json`, then unknown, printed as `?`. A row with `Parked: <reason>.` prints parked and its script is not run.
4. **Must step ids.** From the table in `DONE.md` section 3, so a change to the list needs no edit to the command.
5. **Current stage.** The number after `Stage:` in `STATUS.md`, else 1. `--stage N` overrides. Exit lines are the numbered `(1)`, `(2)` markers in that stage's row of the `STAGES.md` section 2 table. A stage row with no markers is split by sentence, numbered from 1.

### How a script is registered

By file path, with no registry file to edit, so no two roles share a file:

- A check: `tests/checks/scripts/<checks file name without .md>/<number>.mjs`. Example: `scripts/test-data/6.mjs`. The role writes and owns its own folder.
- An exit line: `tests/checks/stages/<stage>-<line>.mjs`, for example `stages/1-3.mjs`. Test owner's.
- A must step: `tests/checks/steps/<id>.mjs`, for example `steps/P4.mjs`. A step passes when its script passes and no check that guards it fails (`DONE.md` section 1, line 5).

The command runs `node <script>` from the repo root with `CHECK_ROLE`, `CHECK_ID` and `REPO_ROOT` set, 60 seconds at most. The script prints, as its last stdout line, `PASS`, `FAIL` or `PARKED`, then a space and a reason of 100 characters or fewer. No such line, a crash or a timeout is `fail`, with "script error" or "timeout" as the reason. No file at the path: `fail`, reason `missing: no script`. A script that prints pass for part of a check is wrong: a check passes only when all of it does. A script file with no matching row is counted as an orphan in the summary.

### Output

Order is fixed, there are no times and nothing random, so three runs match. One line per check, fields joined by ` | `:

`<group> | <role> | <n> | <pass or fail or parked> | guards <ids, none, or ?> | <reason>`

Then the stage group, same shape: `Stage | stage 1 | <line> | <status> | guards - | <reason>`. Then the summary:

- A table in the `STATUS.md` scoreboard shape: Group, Role, Checks, Pass, Fail, Parked, Change since last round. The last column needs `--prev <file>`, a snapshot saved by an earlier run with `--save <file>`. With none it says "no earlier run".
- `Must steps passing: X of 23` with the ids that pass.
- `Stage 1 exit lines true: X of 9`.
- Totals, and the count of orphan scripts and of checks with guards `?`.

Other options: `--role <name>`, `--json`. Reading a file that is missing, empty or half written never stops the run (check 8).

### Which stage 1 exit lines get a script this round

Files alone can prove these, and only these. All other lines print `fail | missing: no script`.

| Line | Script | Passes when |
|---|---|---|
| 1 | `stages/1-1.mjs` | `.agents/docs/product/criteria.md` has a `## Step <id>` heading for every must step id, and each has non-empty `Clients`, `Given`, `When`, `Then` and `Events`. It also needs a scenario list, which the test data role writes. That role does not start this round, so the line prints fail and says "criteria x of 23 complete, scenarios: none" |
| 2 | `stages/1-2.mjs` | All 23 steps have non-empty `Proof`, `Pass line` and `Pass line from`. A pass line is a real one: not TBD, todo, n/a or a question mark, and it holds a number or yes, no, all or none |
| 3 | `stages/1-3.mjs` | `.agents/docs/product/selection-sheet.md` and three `.agents/docs/product/flow-<n>-*.md` files exist, start with `Agent draft.` and are not stubs (20 or more non-blank lines) |
| 6 | `stages/1-6.mjs` | The note exists at `.agents/docs/architecture/security-design.md`. The line also needs the security owner's paper attack and the step 17 walk, which a file cannot prove, so it passes only when a `security-report.md` in a run folder names the note. Until then: fail, "note exists, attack not on file" |
| 7 | `stages/1-7.mjs` | Every row of every checks file has its guards resolved, no entry in `guards.json` points at a check that is gone, and the command runs. The check is on the lines the command prints, so it needs no other role's work |

## What this plan rests on

| # | Assumption | Outside question (neutral, no hint of the plan) |
|---|---|---|
| 1 | A script can be tied to a check by file name and check number, and the tables in the checks files stay readable by their columns | In this repo, how may a role change its working checks over time, and how is each change recorded? What would a tool that reads all the checks files have to tolerate? |
| 2 | A must step counts as passing when its own story script passes and no check that guards it fails. The list of which check guards which step can live with the test owner | What do the owner's documents and the stage rules say about when a must step counts as passing, how each check is tied to the must steps, and who keeps that tie? |
| 3 | The plan reaches the goal | What would make this fail: "one command prints one line per check for every role and for the current stage's exit lines, and a check with nothing behind it prints as a fail"? |

## Outside answers

Added by the orchestrator. The role does not edit this part.

| # | Answer | Source |
|---|---|---|

## Settled plan

| # | Answer agrees with the plan? | What I changed, or why I kept it (with source) |
|---|---|---|

Final list of changes, for the builder:

-
