# Gate 1 r2 (drift checker)

## Step 1, the old fails
Commit checked: d733017 (= origin/main). Checked by grep and file reads; no stack run.

| Old fail | Now | |
|---|---|---|
| HCM refused instead of asked | app/core/ops/jobs.py:125-132 runs the module check first; required reference refused only `not answered`. app/modules/hcm/__init__.py:72-73 returns the `position_none` question. | closed |
| LinkedIn capped at 25 | app/modules/linkedin/__init__.py:20 `"pick": "all_waiting"`, no cap; decisions.md:169 | closed |
| Module words and module-code branch in web core | grep hcm/linkedin/mock_import/pod_wall in web/src/i18n/modules.en.ts, ModulesPage.tsx, upload/ImportPanel.tsx: 0 hits (only generic `last.*` codes remain) | closed |
| Unlogged limits | decisions.md:167 (guest gate 60/min, 20 wrong, cookie 24 h), :168 (Settings ranges, idle 15/30), :169 (library defaults, import sizes), :170 (outside waits, outbox), :173 (held back at a level), :174 (upload sizes) | closed |
| Core message names "Sample CVs" (minor) | app/core/ops/imports.py:85 still reads "Sample CVs are not installed on this server." | open (minor) |

Core rule by command:
- `node tests/checks/health.ts` row 12: `general core (client names 0, pilot words not above today): core.client-names 0; core.pilot-words.app 8 (ceiling 38); core.pilot-words.schema 0 (ceiling 36); core.pilot-words.web 14 (ceiling 30) PASS`
- row 13: `shared core share of app/: core.shared-pct 95.9 (floor 80; 411 of 10139 lines in app/modules/) PASS`
- `grep -rniE "carbon|silico|northwind" app/core app/api app/jobs db/schema.sql`: 0 hits (pass).

## Step 2, 20 claims
not run

## Step 3, new and visible
not run
