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

**Standing checklist** (from the first server-side gate 3, 4 Dec; rerun on every report that touches the server):

1. Work in a clean worktree of `origin/main`; run `node tests/checks/health.ts`; paste the rows; report each number against its ceiling and against zero.
2. `grep -rnE "insert into|update [a-z_.]+ set|delete from" app/api app/jobs app/ai | wc -l`: writes outside `app/core/ops/`. Not above the last count (52 on 4 Dec).
3. `grep -rn "httpx\." app --include=*.py`: every outside call has a timeout and is not inside an open write transaction.
4. `grep -n "^import\|^from" app/modules/*/__init__.py`: only `app.core.module_api`. For each module handler, find the `modules.emit` call that reaches it.
5. For every action that removes or stops something (erase, stop, take back, budget, split): its event names the user, not only the role.
6. Run the mask on a line with a phone number, an email and a name from three countries: nothing comes out unchanged with `scan_ok` true.
7. Queue: read `work_claim` and `work_fail`. What happens to a row whose worker dies every time? The lease is longer than the longest outside timeout.
8. `git diff <last gate>..HEAD -- db/schema.sql db/keep.sql db/seed`: for each change, what it does to a database that already holds data.
9. For each test file in the diff: find one way it passes with the feature broken (`>=` where a count is exact, a pass on leftovers, a check of the wrong field).
10. `wc -l app/*/*.py app/*/*/*.py | sort -rn | head`: a file past 400 lines needs a reason; open the three longest functions.
11. Pick one list route in the diff and count its queries per row returned.
12. Read each `CLAUDE.md` and architecture doc beside a changed file: one sentence that is no longer true is a finding.

## Gate 4: assignment check

Owner, 5 Dec. Does the prototype, as it runs today, hold what the assignment and Artifacts 10 to 12 ask for? Every line below is taken from the assignment, not from an agent file. Proof is a run and an example, never a builder's report: the command, the commit, the stack, its last lines, and one real example copied from the stack (an id, a row, an event, a screen text).

Sources: `S6-brief` is `sources/session6/week3-delivery-brief.md`. `WS-problem`, `WS-plan`, `WS-traps` and `WS-guide` are `00-problem.md`, `01-plan.md`, `03-traps.md` and `05-guide.md` in `sources/workspace/`. "Focus" is the Focus section of `docs/guide.md`.

Part A: the flows run (Artifact 10).

| # | Check | Source | Proof | Pass line |
|---|---|---|---|---|
| 1 | The picked flows run end to end for both clients on the real front end, back end and database | `S6-brief:82`, `WS-problem:11`, `WS-problem:19` | The story run (`tests/story/run.ts`) on a stack reset and seeded by the documented commands, then on the live site: one line per must step and client | Must steps failing for either client: 0 |
| 2 | The owner's Focus, per client (Silico F4 and F5, Carbon Bank F4 and F3): a CV is uploaded, the AI scores it, the log shows it, the AI run can be checked | Focus | One CV per client followed by its id: the upload answer, the run, the band with the lines it cites, the log entries, the AI call rows (model, mock or real, tokens, cost, duration) | Links missing in either chain: 0 |
| 3 | Every screen reads the database; only outside systems are mocked | `S6-brief:80`, `WS-traps` 1 | The served build holds no fake data; a row written through a screen is read back after the api restarts | Screens on fake data: 0 |
| 4 | Mocks and stubs are documented and running: the AI, HCM, the message box, sign-in, the queue that answers 202, the guest link, the access filter | `S6-brief:83` | Each mock in `.agents/docs/architecture/mocks.md` answers on the stack; one 202 answer; one guest open; one blocked read | Listed and not answering, or answering and not listed: 0. A simulator the brief names that the picked flows do not need is "left out", with its decision row |
| 5 | Seeded data: bilingual CVs of 4 to 9 pages, duplicates, executive-band records, more than one unit | `S6-brief:84` | Counts from the fixture manifest and from the seeded database, with one example of each kind | Kinds with no example: 0 |
| 6 | One shared core, 80% or more of the code, no client fork; the shared flow visibly works for both clients | `S6-brief:23`, `WS-traps` 3 | The same steps passing for both clients in check 1; the share of code outside modules; client names in the core; the third client running on rows and settings only | Share under 80%: fail. Forks: 0 |
| 7 | The AI never rejects on its own; a recruiter can override, and the event names who | `WS-traps` 6 | One override on the stack, with its stored event | Automatic rejects: 0. Override events without the user: 0 |
| 8 | The two vetoes: nothing that identifies a person and no executive pay band reaches the AI; no read crosses a unit wall; Silico runs with no HCM | `WS-problem:16`, `S6-brief:43` | The masked text of one CV as it was sent; one blocked read with its event; Silico's module list | Leaks: 0 |
| 9 | The recovery path is shown: the AI is down, a CV only partly parses | `S6-brief:62` | Each forced once on the stack: what the user sees and what is stored | A failure with nothing on screen: 0 |
| 10 | Assumptions are listed, and each technology that differs from the data room or the Week 2 design has a decision note | `WS-guide` (agent rules), `WS-plan` (Friday row) | The list, and one note per difference | Differences with no note: 0 |

Part B: validation (Artifact 11).

| # | Check | Source | Proof | Pass line |
|---|---|---|---|---|
| 11 | A plan for the two audiences: decision makers and daily recruiters | `S6-brief:88` | The file | Missing: fail |
| 12 | Hypotheses, each with a pass or fail number and what changes if it fails | `S6-brief:89` | The file | Hypotheses with no number: 0 |
| 13 | A script per client: 3 hands-on tasks and questions about what people did, not what they think of the idea | `S6-brief:90` | Each task walked once on the live site: clicks, seconds, where it stopped | Tasks that cannot be finished: 0 |
| 14 | The Clinic Change Log | `S6-brief:91`, `WS-guide` (done when) | Before the clinic: the file, with simulated rows labelled simulated. After: each real remark with what shipped and its commit | Missing: fail. A simulated row shown as real: fail |

Part C: telemetry (Artifact 12, and the stored events the assignment requires either way).

| # | Check | Source | Proof | Pass line |
|---|---|---|---|---|
| 15 | Events are stored, structured, and hold no personal data | `S6-brief:95`, `WS-traps` 13 and 14 | One stored event as JSON; our fields beside `event_name`, `ui_trigger`, `tenant_context`, `properties`; a scan of every stored event and AI call row for emails, phone numbers and the seeded names | Hits: 0 |
| 16 | One Impact Statement per flow and per client, in the course wording; each number maps to a step, its events and a formula, and the formula run on the stored events gives a number | `S6-brief:69-73`, `S6-brief:96`, `WS-problem:19`, `WS-traps` 4 and 5 | Per statement: the step, the events, the query, the number from the stack, and "measured" or "projected" | Numbers with no step or no event: 0. Statements that join two clients: 0 |
| 17 | A live console: an action on a screen shows as a stored event on the log page | `S6-brief:10`, `S6-brief:97` | One action and its event, with the seconds between | Not shown: fail |
| 18 | Cost and speed per AI call (latency, cache hit, token cost, duration), and AI cost at or under $0.08 per evaluation | `S6-brief:24`, `S6-brief:98` | One AI call row; the cost per evaluation computed from the stored rows of a real run, mock runs left out | Above $0.08: fail. A field missing: fail |

**Sees:** the assignment lines above, the owner's `docs/` files, the repo, the running stack (its own local stack and the live site), the check command and the story run. A builder's report may say where to look; it is never the proof.

**Output:** `gate4.md` in the round folder, in four parts. (1) One line per check: pass, fail, or "left out" with its decision row. (2) End-to-end runs: each command, the commit, the stack, the last lines. (3) Examples: the ids and the copied rows, events and screen texts, short enough to read, with no personal data from a real CV. (4) Missing: what the assignment asks for that nothing proves. The gate reports and does not fix. A check that no tool can run is a fail named "no tool".

## When they run

| When | Gate 1 | Gate 2 | Gate 3 | Gate 4 |
|---|---|---|---|---|
| A role reports, before the orchestrator commits its work | Yes | Yes | Part A always. Part B when code, schema or deploy files changed | No |
| A stage exit | Yes, on everything built in the stage | Yes, on the stage's exit lines | Yes, whole repo, with the third-client test | Yes, whole gate |
| Before the clinic and before the submission | No | No | No | Yes, whole gate, on the live site |
| A change to `DONE.md`, a flow sheet or a brief | Yes | No | No | No |
