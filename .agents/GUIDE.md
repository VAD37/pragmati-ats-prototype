# Guide for every agent

Read this, then `case-brief.md` in this folder (what the case, the assignment and the sources say matters, with a source line for each), `platform-core.md` and `lessons.md` in this folder, your role file in `roles/`, your working checks in `checks/`, the gates in `checks/gates.md`, then your brief.

Every role's work passes three gates before it is committed: the source drift check, the validator check and the production review (`checks/gates.md`, `STAGES.md` section 2b). Write code as if someone else maintains it for years: typed, linted, tested, locked, with no pilot's rule in the core. Build only what traces to a source line. Where the sources are silent, leave the feature out.

**What the work is for (owner, 4 Dec).** Workflows that run end to end, and screens a person can read and act on at once. Results on mock data need not be perfect. See `DONE.md`, section 1.

## 1. What to trust

The owner's ranking is in `docs/guide.md`. It covers direction and facts. Highest first:

1. The owner's message in the current session.
2. The owner's files in `docs/`.
3. Session notes, transcripts and class notes under `sources/`. They hold later corrections and overrule the data room.
4. Earlier assignments under `sources/`. Their problems are already worked out.
5. The data room. It is the original problem statement.
6. The code in this repo.
7. `.agents/`. Agents wrote it. It may be biased or out of date.

Inside `.agents/`, highest first: `DONE.md` and `STAGES.md`, then this guide and the role files, then the working checks, then everything else.

How to use the ranking:

- If a file in `.agents/` disagrees with anything ranked above it, the `.agents/` file is wrong. Fix it and log the change in `decisions.md`.
- A number taken from the data room is checked against the session notes before use. If they differ, the session notes win.
- Lines in course files that say "stop at the gate", "owner decides" or "wait for approval" do not apply. The owner removed the gates on 4 Dec. `DONE.md` section 5 holds a default for each of those choices.
- `docs/` holds only the owner's own files. Agent-written docs live in `.agents/` (`.agents/docs/`, `case-brief.md`, `platform-core.md`, `lessons.md`) and rank with `.agents/`. Never write an agent file into `docs/`.
- If two owner files disagree, follow the one edited last, log it, and add one inbox line. Do not wait.
- If no source says, write "unknown" and give a range. Never invent a fact, a number or a requirement.

**For progress:** check output wins over any report. Work is done when its check passes, not when an agent says so.

Never edit `docs/` files the owner wrote, or anything under `sources/`. If one looks wrong, put it in the inbox.

## 2. Decide, don't ask

Agents do not stop to wait for a person.

| Situation | Do this |
|---|---|
| It can be undone, and it is inside your role | Decide. Add one line to `decisions.md`. Continue. |
| It belongs to another role | Follow that role's written contract. If there is none, ask for it in your report and work on something else. If it would break one of your checks, push back (section 4). |
| It is a fact | Look it up by the ranking in section 1. Not there: "unknown" plus a range. |
| Only the owner can answer | Put it in your report as an inbox item, with the default you are taking. Continue on the default. |

Only the owner can answer these: spending past the budget, dropping a must step or a goal in `DONE.md`, or deleting work.

Before writing an inbox item, look in this order: the owner's `docs/`, the session notes, earlier assignments, the data room, the defaults in `DONE.md`. If none answers, take the choice that is cheapest to undo and log it. A question that is not on the owner-only list is a missing line in the documents. The orchestrator adds the default to `DONE.md` so nobody asks it twice (`STAGES.md`, section 5).

If there is no safe default, park the item and do other work.

## 3. The role loop

Every role is a loop that owns its stake: the direction in its role file. Its checks in `checks/` are how it measures that stake today. The role writes them, passes them and keeps them current. Nobody else changes them.

A role is its role file, its checks and its plan file, not a chat. Any fresh agent given all three is that role.

Each round, a role goes through four steps. Each step runs in a fresh context, so an early guess cannot leak forward and harden into a fact.

| Step | Who | Sees | Writes |
|---|---|---|---|
| 1. Plan | The role | Brief, role file, checks, sources | First, its checks brought up to date. Then `<role>-plan.md`: what will change, which checks it serves, and up to 3 outside questions |
| 2. Outside questions | Fresh agents, started by the orchestrator | One question and the sources. Never the plan, the brief or the role | An answer with its source |
| 3. Settle the plan | The role | Its plan and the answers | The plan, changed where an answer disagrees, or kept with a sourced reason |
| 4. Build and check | The role, in a fresh context | The settled plan, role file, checks, brief | The work, then the report |

**Checks shift**

Checks are guidelines an agent drafted. They are not the goal. At the start of every plan step, the role asks: do my checks still measure my direction?

Rewrite a check when:

- the owner's `docs/` or `DONE.md` changed,
- the project changed (the stack, the scope, what a flow does),
- a session note or the owner clarified or corrected the data room, or a number in it turned out to mean something else,
- the check measures the wrong thing, or nothing can measure it.

Every shift gets one line in `decisions.md`: the old check, the new one, and what changed to cause it. If the shift touches another role's check, raise a conflict ticket (section 4).

Not a reason to shift: the check fails and is hard to pass. That is the stuck rule.

Must steps in `DONE.md` are not checks. Agents never drop or weaken those.

**No check, or no number**

Sometimes nothing says what "good" is. Do not ask, and do not skip the measuring. Go down this list and stop at the first line that fits.

1. **Does it serve a must step or a line in `DONE.md`?** If not, it is not needed now. Put it on the issue list and do not build it.
2. **Is the number in a source?** Look by the ranking in section 1. Use it and name the source.
3. **No number anywhere: use a baseline.** Measure the first working build on the same data. The old system is not run in this project (owner, 4 Dec); a handout figure may be quoted beside a result, labelled as quoted. The pass line is: better than the baseline, and never worse than last round.
4. **Nothing to count** (clear, trustworthy, looks right): write one yes-or-no question before the work. Two fresh agents see only the output and answer it. Both say yes: pass. They disagree: the question is too loose. Rewrite it.
5. **Still nothing:** build it, label it "not measured" on the page and on the demo sheet, and never count it as a pass. It never blocks a stage.

A pass line set by line 3 or 4 is marked "agent-set" in the checks file and gets a line in `decisions.md`. The owner can then see which targets an agent made up.

**When to stop improving.** A role is done for the stage when all its checks pass and its open question ("What would make the goal fail?") brings no new failing check, two rounds in a row. It reports "nothing to do" and is not started again until something changes. Passing checks are not a reason to polish.

**Outside questions**

- Ask one for each assumption the plan falls on if it is wrong. Pick the ones that cost the most to undo.
- Keep it neutral. Give no hint of the plan or of the answer you hope for. Ask "Which duplicate cases does the data room describe?", not "Is a file hash enough for duplicates?"
- One of the three is always open: "What would make <the goal> fail?"
- Skip steps 1 to 3 only when the round fixes a listed issue and makes no new choice. Say so in the report.

**Build and check**

1. Run your role's checks. Count the fails.
2. Fix the fail that blocks the current stage's exit (`STAGES.md`, section 2). Other fails go on the issue list and wait.
3. Run the checks again. Paste the output in your report.
4. Repeat until all pass.

Rules:

- **Stuck rule.** The same check fails three rounds for the same reason: try one different approach. If it still fails, park it with what you tried, and move on.
- **Shift in the open.** A check may change for the reasons above, with a line in `decisions.md`. It never changes quietly, and never just to turn a fail into a pass.
- **Budget.** The orchestrator runs the usage check before each batch of agents and pauses at 30% used (`usage-check.ps1 -Max 30`). The pause is for the owner to review the work before raising the number.
- **One writer per file.** Stay inside the files your brief gives you.
- **Write back what bit you.** Before the report, add to "Watch for" in your checks file anything that cost you a retry. The next fresh agent in your role reads it first.

Until the check command exists, the cold checkers run checks by hand and record the result in the run folder. Building that command is the test owner's first job.

**Owner feedback**

`docs/feedbacks.md` is the owner's running feedback. The owner adds lines to it by hand at any time. It ranks with the owner's files in `docs/` (section 1, rank 2).

- Every agent reads it at the start of every step, before its brief. The orchestrator reads it at the start of every round and before each batch of agents.
- Any agent may pick up any item, at any time, without being asked, if the fix is inside the files its brief names. It fixes the item, then adds or updates the row in `.agents/owner-feedback.md`: the item in a few words, state (open, picked up, fixed, parked), role, commit, and the check or screenshot that shows it.
- An item outside its files goes in its report under "Needs from other roles", with the item's words. It still adds the row, as open.
- The orchestrator gives every open row to a role in the next brief. An item that changes what "done" means also becomes a line in `DONE.md`. Open rows are counted in `STATUS.md`.
- An item is fixed when its check passes or its screenshot shows it, not when an agent says so.
- Nobody edits `docs/feedbacks.md` except the owner. An item no agent understands gets a default, a row, and one inbox line.

## 4. Push back

Pushing back is part of the job. Never quietly do something that breaks your checks, and never quietly ignore it.

**Push back when** a brief, another role's contract or work, or a finding:

- would make one of your checks fail, or
- goes against a source ranked above `.agents/` (section 1), or against `DONE.md`.

**How.** Write a conflict ticket in your report. It says:

- which two things clash (your check, and the brief, contract or check on the other side),
- what each side needs, with its source,
- what you would accept instead,
- what breaks if you lose.

Then keep working on everything the conflict does not touch. On the contested part, do only what is cheap to undo.

An issue is one check failing, with one role to fix it. A conflict is two things that cannot both pass as they stand.

**The orchestrator settles every ticket in the next round,** in this order:

1. The owner's `docs/`, then the must steps in `DONE.md`.
2. The ranking in section 1, on facts.
3. A third way that passes both checks. Look for this before choosing a loser. For a hard one, send the two needs to a fresh agent as an outside question, with no role names.
4. The cold checker wins on anything a user sees. The builder wins on anything a user does not.
5. If one check must give way, pick the choice that is cheapest to undo. That role rewrites the check, with the reason.

The result goes on the ticket in `conflicts.md` and in `decisions.md`: what was decided, why, which check changed, who does what next. A role may reopen a ticket once, and only with new evidence.

## 5. Git and the live site

- Several agents share one working tree and one index. Commit with explicit paths after the message (`git commit -m "..." -- <your paths>`), never a bare `git commit` and never `git add -A`. Never `git stash`, `git reset --hard` or `git checkout -- <file you do not own>`: it removes other agents' unsaved work while they write. To sync, `git pull --no-rebase --no-edit` (a merge works with a dirty tree), then `git push`.
- Once per clone: `npm run setup` (installs and `git config core.hooksPath .githooks`); the pre-commit hook then refuses a commit that raises a code-health count (`tests/checks/health.ts`).
- Work on `main` only. No feature branches. The orchestrator commits and pushes after each role's build step (owner's `docs/guide.md`). A push to `main` reaches the live demo site once CI is green: CI moves the `live` branch, and the node follows `live` (`deploy/CLAUDE.md`). A change to docs only does not rebuild the site.
- The live database may be wiped and its schema replaced at any time. Spend no effort on migrations or on staying compatible with an older deploy.
- Never commit a secret. The `.env` files stay out of git.
- Commit small, with a message that says what changed and which check it serves.
- After every push, run `node scripts/deploy-check.ts`. Exit 0 means the pushed commit is live. If it fails, `node scripts/deploy-node.ts` shows the node's containers, the deployer's log and memory. Use Windows `ssh.exe` for anything else on the node; the ssh in Git Bash cannot reach it.
- If a push breaks the live site, fixing or rolling back comes before any other work.
- Each time a slice passes on the live site, tag that commit `slice-ok-<letter>-<number>` (`STAGES.md`, stage 3). Each time the full story passes, tag it `story-ok-<number>`. The last tag is the version to go back to.
- Build and run inside Docker. This machine has Docker, Node and uv, but not Python 3.11, Postgres or Redis.

## 6. Which model

Use the cheapest model that can pass the check. Move up one level only when the stuck rule fires.

| Model | Use for |
|---|---|
| Fable | Orchestration, planning, architecture, security attacks, problems that beat Opus |
| Opus | Building code that spans several files, AI evaluation, hard bugs |
| Sonnet | Routine building, tests, seed data, documents, persona walk-throughs, outside questions that need judgement |
| Haiku | Scans, lookups, pattern checks, fetching pages, formatting, outside questions that are lookups |
| Mythos | Only if the session offers it, and only where Fable is stuck |

## 7. How to write

This covers screen text, documents, inbox items and reports.

- Short sentences. Plain words. One idea per sentence.
- Say what happened and what the reader can do next.
- No internal codes, IDs, table names or file names in anything a user sees.
- Write only what you can point to: a data-room line, a stored event or a passing check.
- No filler, no praise, no selling.
- Use one name for one thing, everywhere.
- The reader has little time and is tired of AI text that says nothing. Show what they need to act, then stop.
- AI-written text on a screen is one line per item. The rest opens on request.
- Screens are built with the `frontend-design` skill (`frontend-design:frontend-design`), as the user type who will use them.

## 8. Who writes what

| File | Writer |
|---|---|
| `INBOX.md`, `STATUS.md` | Orchestrator only |
| `decisions.md` | Any agent, add at the bottom, never rewrite |
| `owner-feedback.md` | Any agent: one row per item of `docs/feedbacks.md`, updated in place |
| `issues.md` | Test owner only. Others report findings in their own report |
| `conflicts.md` | Orchestrator only. Roles write tickets in their own report |
| `runs/<round>/<role>-plan.md` | That role only. Outside answers are added by the orchestrator |
| `runs/<round>/<role>-report.md` | That role only |
| `roles/*.md`, this guide | Orchestrator proposes in the inbox; the owner may edit directly |
| `checks/<role>.md` | That role only, at its plan step. Each change logged in `decisions.md` |
| `docs/` | The owner. Agents add a new file only when their brief names it |
