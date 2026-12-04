# tests/checks/ index

The check command: `node tests/checks/run.ts`. It reads `.agents/checks/*.md`, runs the script registered for each check, and prints one line per check, one per exit line of the current stage, then the scoreboard summary. No service, Docker or network, with two exceptions that print PARKED when theirs is absent: Test 10 (the SQL tests, through the `pragmati-data-test` container) and Test 11 (the API tests, against `API_BASE`). Exit 0 only if nothing fails (1 a fail, 2 a bad option). Options: `--json`, `--stage N`, `--role name`, `--save file`, `--prev file`.

- [run.ts](run.ts): the command. `run.mjs` is a one-line shim to it, kept for old commands and permission lists.
- [health.ts](health.ts): the code-health command, `node tests/checks/health.ts` (gate 3 part A): one line per row, then PASS or FAIL, about 15 seconds, no Docker. Needs `npm run setup` once. `--fast --staged` is the pre-commit hook (`.githooks/pre-commit`): it judges the commit, never the working tree. The tools (tsc, ruff) run on a temporary checkout of the index; a row runs only when the commit stages a file in its scope; a count over its ceiling fails the commit only when the commit stages a file it counts and makes that count worse (by errors in its own files, or more matches than HEAD). Another agent's unsaved or unstaged files are never read. CI runs every row on a clean checkout of every push (`.github/workflows/ci.yml`).
- [health-baseline.json](health-baseline.json): its ceilings (may only go down: `--tighten` after a fix; raising one needs "Baseline raised: <why>" in the commit) and the coverage map (every folder and file ending, with the row that checks it or "exempt: <why>"). A new folder or file ending fails row 10 until it is listed here.
- [lib.ts](lib.ts): shared readers (check tables, must step ids, guards, criteria).
- [guards.json](guards.json): which must steps a check guards, `"<checks file>/<n>": "ids"`. Used only when the checks file does not say (`Guards: ...` in the row, or a Guards column). Kept by the test owner.
- [scripts/CLAUDE.md](scripts/CLAUDE.md): one script per check, by role.
- [stages/CLAUDE.md](stages/CLAUDE.md): one script per exit line of a stage.
- [steps/CLAUDE.md](steps/CLAUDE.md): one story script per must step. Each reads the rows of the story run (`node tests/story/run.ts <base URL>`, [../story/CLAUDE.md](../story/CLAUDE.md)); a step passes when both pilot clients pass it there.

## Register a script (no file to edit)

Put it at `scripts/<checks file name without .md>/<check number>.ts`, for example `scripts/api/3.ts`. TypeScript run directly by Node 23.6+ (no enums or namespaces; `import type` for types); 0 errors under the root `tsconfig.json`. Older scripts are `.mjs`; a `.ts` file wins over a `.mjs` of the same number. It runs from the repo root with `CHECK_ROLE`, `CHECK_ID` and `REPO_ROOT` set, 60 seconds at most. Its last stdout line is `PASS`, `FAIL` or `PARKED`, then a reason of 100 characters or fewer. No such line, a crash or a timeout prints fail. No file prints fail, missing. A check passes only when all of it does. A role that renumbers a check moves its script.
