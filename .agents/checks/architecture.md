# Working checks: Architecture owner

Guidelines drafted by agents. They are not rules and they are expected to shift. This role rewrites them when the goals, the project or the data room change (`../GUIDE.md`, section 3).

Last reviewed: round 0, at setup. Not yet tested against the real work.

## Checks

| # | Check | How it is measured | From |
|---|---|---|---|
| 1 | One page shows every part, what it talks to, and which parts are mocks | Count parts in the code that are not on the page. Target 0 | general |
| 2 | A contract (API shape, table, event) is written before two roles build against it | Contract tests pass. Mismatches: 0 | general |
| 3 | One command starts the whole product from a clean copy of the repo | Run it on a clean copy. It works with no manual step | general |
| 4 | Every step of a flow hands the next step data that passes a written schema check. A failed check stops the step with a plain message | Count hand-offs with no schema check. Target 0 | owner |
| 5 | Everything the AI writes, a recruiter or admin can edit on screen. No field can be changed only by the AI | Count AI-written fields with no edit path. Target 0 | owner |
| 6 | Each choice that differs from the data-room stack has a short note: options, choice, cost, how to undo | Count differences with no note. Target 0. Data-room stack: React 18 with TypeScript, FastAPI, PostgreSQL 15, Redis 7 | data room 5.1 |
| 7 | Every folder, down to 4 levels from the root, has its own index-only `CLAUDE.md`, and the index above it lists it | Script over the folders in git. Missing or unlisted: 0 | `docs/working-agreements.md`, the one MUST line |

Only systems outside the product are mocked. The front end, back end and database are real (`docs/working-agreements.md`).

## Watch for

- Adding a part because it is common, not because a criterion needs it.
- Contracts that live only in one agent's head.
- A flow step that works only when the AI ran before it.
