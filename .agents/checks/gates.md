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

## When they run

| When | Gate 1 | Gate 2 |
|---|---|---|
| A role reports, before the orchestrator commits its work | Yes | Yes |
| A stage exit | Yes, on everything built in the stage | Yes, on the stage's exit lines |
| A change to `DONE.md`, a flow sheet or a brief | Yes | No |
