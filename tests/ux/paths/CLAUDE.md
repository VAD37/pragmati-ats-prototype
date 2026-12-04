# tests/ux/paths/ index

One path file per task, user type and client, named `<step>-<client>-<user type>.json` (for example `02-bank-recruiter.json`). The shortest path for the same task is `<same name>.short.json`. Format: `../CLAUDE.md`.

- `selftest.json`, `selftest-clean.json`: used by `../selftest.mjs` only. One page built to fail every check, one built to pass.
