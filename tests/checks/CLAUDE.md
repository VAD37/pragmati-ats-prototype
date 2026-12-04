# tests/checks/ index

The check command: `node tests/checks/run.mjs`. It reads `.agents/checks/*.md`, runs the script registered for each check, and prints one line per check, one per exit line of the current stage, then the scoreboard summary. No service, Docker or network. Exit 0 only if nothing fails (1 a fail, 2 a bad option). Options: `--json`, `--stage N`, `--role name`, `--save file`, `--prev file`.

- [run.mjs](run.mjs): the command.
- [lib.mjs](lib.mjs): shared readers (check tables, must step ids, guards, criteria).
- [guards.json](guards.json): which must steps a check guards, `"<checks file>/<n>": "ids"`. Used only when the checks file does not say (`Guards: ...` in the row, or a Guards column). Kept by the test owner.
- [scripts/CLAUDE.md](scripts/CLAUDE.md): one script per check, by role.
- [stages/CLAUDE.md](stages/CLAUDE.md): one script per exit line of a stage.
- [steps/CLAUDE.md](steps/CLAUDE.md): one story script per must step.

## Register a script (no file to edit)

Put it at `scripts/<checks file name without .md>/<check number>.mjs`, for example `scripts/api/3.mjs`. Plain Node. It runs from the repo root with `CHECK_ROLE`, `CHECK_ID` and `REPO_ROOT` set, 60 seconds at most. Its last stdout line is `PASS`, `FAIL` or `PARKED`, then a reason of 100 characters or fewer. No such line, a crash or a timeout prints fail. No file prints fail, missing. A check passes only when all of it does. A role that renumbers a check moves its script.
