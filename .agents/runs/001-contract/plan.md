# Round 001: contract, first half

Started 4 Dec by the orchestrator. Stage 1, Contract. Usage at start: 13% (pause at 30%).

**Goal:** the papers every later role builds from exist: flows and criteria, the stack and the security design, the AI contract, and the check command.

**Checks at start:** no check command exists yet. Nothing has been run. Stage 1 exit lines true: 0. Must steps passing: 0 of 23.

**What changed since round 0:** `DONE.md` is in its fourth version (23 must steps, renumbered). Every checks file was last reviewed at round 0 and may name old step numbers, the old-system mock or data-room targets the owner made reference only. Each role brings its checks up to date first.

## Roles this round

| Role | Model | Writes | Stage 1 exit lines it serves |
|---|---|---|---|
| Product | Opus | `.agents/docs/product/` (selection sheet, 3 flow sheets, criteria, number check), `checks/product.md` | Number comparison. A criterion and a proof with a pass line per must step. The sheets exist |
| Architecture | Fable | `.agents/docs/architecture/` (system map, tables, mocks, security design), `.agents/docs/decisions/`, `checks/architecture.md` | The security design note. Table contract. Stack |
| AI evaluation | Opus | `.agents/docs/ai/` (AI contract), `evals/` (spike and spend ledger), `checks/ai.md` | The AI contract. Job form, criteria list, CV profile and scoring rule as contracts. The cost design |
| Test | Sonnet | `tests/checks/`, `tests/CLAUDE.md`, `checks/test.md`, `issues.md` | The check command |

Each role also writes its own `<role>-plan.md` and `<role>-report.md` in this folder. No two roles share a file.

Not started this round, and why: security (it attacks the design note, which does not exist yet), test data (its scenarios come from the criteria), reviewer (stage exit). They start in round 002.

## Hand-offs fixed for this round

Two roles build against these, so they are fixed here.

1. **Criteria file.** `.agents/docs/product/criteria.md` holds one `## Step <id>` heading per must step, ids as in `DONE.md` section 3 (1 to 18, P1 to P5). Under each heading, one line per field, each starting with the bold field name: `**Clients:**`, `**Given:**`, `**When:**`, `**Then:**`, `**Proof:**`, `**Pass line:**`, `**Pass line from:**`, `**Events:**`. The check command reads these field names.
2. **Decisions.** Roles write their decisions and check shifts in their report only. The orchestrator copies them into `decisions.md`. This keeps one writer per file.
3. **Indexes.** A role that makes a folder writes that folder's `CLAUDE.md` index. The orchestrator adds the new folders to `docs/CLAUDE.md` and the root `CLAUDE.md`.
4. **`DONE.md`.** No role edits it. A role that finds a wrong number or a missing default lists it in its report. The orchestrator makes the change.
5. **Events.** Product names each event in plain words. Architecture owns the final event names in round 002.
6. **AI tables.** Architecture's table layout marks the AI-result tables as open until the AI contract is settled. The two roles settle them in round 002.

## Already answered, so nobody asks

- The scripted story run uses the AI mock. Real calls happen on the live site and in evaluation runs (`docs/ai-model-budget.md`, rule 4; `DONE.md` default 14).
- Memory: 3 GB for the whole stack (owner, 4 Dec). The 1 GB heading in `docs/deploy.md` is stale.
- The old system is not run or shown (owner, 4 Dec).
- Real AI calls in this round: the AI owner only, `claude-haiku-5-5` only, $0.50 at most, every call written to the spend ledger.

## Order

1. Plan step, all four roles at once.
2. Outside questions, sent to fresh agents that see only the question and the sources.
3. Settle step, each role.
4. Build step, each role, fresh context.
5. Orchestrator: indexes, `DONE.md` fixes, `decisions.md`, conflicts, `checks.md`, `STATUS.md`.
