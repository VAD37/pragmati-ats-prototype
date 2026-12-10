# tests/ux/paths/ index

One path file per task, user type and client, named `<step>-<client>-<user type>.json` (for example `02-bank-recruiter.json`). The shortest path for the same task is `<same name>.short.json`. Format: `../CLAUDE.md`.

- `selftest.json`, `selftest-clean.json`, `selftest-pointer.json`: used by `../selftest.mjs` only. One page built to fail every check, one built to pass.
- `demo-1` to `demo-6`: the demo path (sign-in, new job, criteria to upload, upload to list, shortlist a person, send), budgets from `.agents/ux/flow.md`. Run: `node walk.mjs paths/demo-*.json --base <url>`. Cumulative from sign-in; `demo-5`, `demo-6` need a `demo-reset` stack.
- `demo-carbon-1-shortlist-link.json`: Carbon Bank walk (sign-in, HCM position, bands, shortlist, masked link). Needs `demo-reset --tenant carbon`; once per reset.
- `job-status-integrations.json`: a recruiter opens a draft, checks its ATS status and external posting scope, and finds the tenant’s enabled integrations.
- `settings-integrations-carbon.json`: the bank recruiter opens Settings and inspects the HCM connection.
