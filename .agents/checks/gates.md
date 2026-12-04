# Gates on every piece of work

Owner, 4 Dec. Two cold checks run on every role's work before the orchestrator commits it, and again at each stage exit. They are not one role's guidelines: no role rewrites them. Changes go through the owner.

Both run on a different model from the builder (Sonnet by default), with only what the table says they may see. They report and do not fix. Fails go on `issues.md` with the builder's role as owner. The work is committed only when both pass.

## Gate 1: source drift check

Is the work still the case the sources describe, or has it drifted into something agents made up?

| # | Check | Pass line |
|---|---|---|
| 1 | Every new or changed thing a user or the demo can see traces to a source line: a screen, a user or persona, a role or permission, a setting, a must step, a number on screen, a service. Trace = a cited line in `sources/`, an owner file in `docs/`, or the owner's answers in `INBOX.md`. `.agents/case-brief.md` helps find the line, but is never itself the trace | Untraced items that add scope (a screen, user, role, permission, setting or service): 0. Each is removed, or traced |
| 2 | Untraced details a user does not see (a limit, a name, a timeout) are logged in `decisions.md` as agent-set, with the reason | Unlogged: 0 |
| 3 | Nothing contradicts a source line. Where sources disagree, the ranking in `GUIDE.md` section 1 was followed and the choice logged | Contradictions: 0 |
| 4 | Where the sources are silent, the work leaves the feature out instead of inventing it. Silent areas are listed in `.agents/case-brief.md` | Invented rules on silent areas: 0 |
| 5 | Platform core rule (`.agents/platform-core.md`): client-specific code only in modules and listeners; the core never branches on a client | Client branches in the core: 0. Shared share: 80% or more once code exists |
| 6 | Scope matches the assignment's depth: the happy path of the 3 flows before edge cases, extra screens or production controls (`.agents/case-brief.md`, the assignment section) | Work on a later slice while an earlier slice fails: 0 |

**Sees:** the diff of the work (changed files), `.agents/case-brief.md`, `docs/` owner files, and `sources/`. Never the builder's brief, plan or reasons.

**Output:** one line per item checked: the item, the source line it traces to or "untraced", and pass or fail.

## Gate 2: validator check

Does the work do what its report says?

| # | Check | Pass line |
|---|---|---|
| 1 | Every "done when" line and every check the report marks as passed is run again by the validator, on the same stack | Claims not reproduced: 0 |
| 2 | Every number in the report is recomputed from the stored data, the check output or the source it cites | Numbers that differ: 0 |
| 3 | Every citation in the report says what the report claims. All of them if 20 or fewer, else 20 picked at random | Wrong or missing citations: 0 |
| 4 | Every file the report says it changed exists and holds the change. Files changed outside the role's own folders | 0 |
| 5 | Nothing the report leaves out is broken: the check command (`node tests/checks/run.mjs`) shows no check that passed last round and fails now | Regressions: 0 |

**Sees:** the role's report, the repo, the running stack (local or live) and the check command. Never the builder's reasons beyond the report.

**Output:** one line per claim: the claim, what the validator got, and pass or fail.

## Gate 3: production review

Owner, 4 Dec (session). Would a careful engineer keep, extend and deploy this for years? A cold reviewer on the strongest model (Fable), who sees the diff, the repo and the tool output. Never the builder's brief or reasons.

Part A is run by a command, not by opinion. The tooling pass sets the command up (`runs/002-skeleton-and-slice-a/stack-review.md` gives the exact lines); until it exists, the reviewer runs the tools by hand and pastes the numbers.

| # | Check | Pass line |
|---|---|---|
| 1 | Types: TypeScript in strict mode over `web/` and over every script (no plain JavaScript left unchecked); a Python type checker over `app/` and `evals/` | Errors: 0. New `any`, `as` casts or `type: ignore`: 0 without a one-line reason beside it |
| 2 | Lint and format: ESLint with the strict TypeScript rules; `ruff check` and `ruff format --check` | Errors: 0. Warnings: not above the stored baseline; the baseline only goes down |
| 3 | Tests exist for what changed, run from one command on a clean clone, and assert something | Changed operations and routes with no test: 0. Tests that cannot fail: 0 |
| 4 | Dependencies: one lock file per language (`package-lock.json`, `uv.lock`), images and packages pinned, the image installs from the lock | Unpinned or unlocked: 0 |
| 5 | One source for every shape: API types in the front end are generated from the back end's schema, not typed twice; table names and settings keys are not repeated as loose strings | Hand-copied shapes added: 0 |

Part B is the reviewer's reading of the diff.

| # | Check | Pass line |
|---|---|---|
| 6 | General core (`DONE.md` defaults 59 and 70): the core's tables, roles, filters and code name no pilot and carry no pilot's rule. A made-up third client is added with rows and settings only | Pilot names or rules in the core: 0. Third-client test passes once it exists |
| 7 | Boundaries hold: writes go through core operations, modules import only the module interface, nothing leaves except as an event | Breaks: 0 |
| 8 | Errors are handled where they happen: no empty `except`, no swallowed promise, no SQL built by joining strings, every outside input checked at the edge | Each found: 0 |
| 9 | Deploy and run: a failed build or failed `init` keeps the old version; one-command rollback; health checks; memory limits; no secret in git or logs; no weak password fallback when the AI is real; the change says how it reaches a database that already holds data | Each missing: 0 for what the diff touches |
| 10 | Maintainability: no copy of logic that already exists, no dead code, no file past about 400 lines without a reason, names say what things are, the folder's `CLAUDE.md` still tells the truth | Findings rated "fix now": 0 |
| 11 | Growth: the reviewer names the one thing in this diff most likely to hurt at 10 times the code or the data, and whether a check would catch it | Written, with a check proposed or an existing one named |

**Sees:** the diff, the repo, tool output. **Output:** one line per check with the number or the finding, file and line, and "fix now", "fix soon" or "note". "Fix now" items block the commit like a gate fail; "fix soon" items go on `issues.md` with the builder's role as owner; "note" items go to `lessons.md`.

## When they run

| When | Gate 1 | Gate 2 | Gate 3 |
|---|---|---|---|
| A role reports, before the orchestrator commits its work | Yes | Yes | Part A always. Part B when code, schema or deploy files changed |
| A stage exit | Yes, on everything built in the stage | Yes, on the stage's exit lines | Yes, whole repo, with the third-client test |
| A change to `DONE.md`, a flow sheet or a brief | Yes | No | No |
