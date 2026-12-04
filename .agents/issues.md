# Issues

Kept by the test owner. One line per issue. An issue closes only when its check passes.

Check column: `stage 1 line N` is an exit line in `STAGES.md`. `<role file>/*` is one grouped line for every check of that role with no script yet (the command prints each as fail, missing). `<role file>/<n>` is one check that has a script and fails. Round 001, 4 Dec, from `node tests/checks/run.mjs`.

| # | What fails | How to see it | Check | Owner role | State |
|---|---|---|---|---|---|
| 1 | No criterion file with all fields for the 23 must steps, and no scenario list | `node tests/checks/stages/1-1.mjs`. Needs `.agents/docs/product/criteria.md` and `docs/test-data/scenarios.md` | stage 1 line 1 | Product, Test data | open |
| 2 | Proof and pass line not readable for each must step | `node tests/checks/stages/1-2.mjs` | stage 1 line 2 | Product | open |
| 3 | The selection sheet and 3 flow sheets are not in `.agents/docs/product/` | `node tests/checks/stages/1-3.mjs` | stage 1 line 3 | Product | open |
| 4 | API, table and event contracts: no script yet, and files not written | Command prints missing: no script | stage 1 line 4 | Architecture | open |
| 5 | Job form, criteria list, CV profile, scoring rule and cost design contracts: no script yet | Command prints missing: no script | stage 1 line 5 | AI evaluation | open |
| 6 | Security design note not written, and no paper attack on file | `node tests/checks/stages/1-6.mjs` | stage 1 line 6 | Architecture, Security | open |
| 8 | Cold read of `DONE.md` and the flow sheets: no script, no report | Command prints missing: no script | stage 1 line 8 | Reviewer | open |
| 9 | Number comparison against session notes: no script yet | Command prints missing: no script | stage 1 line 9 | Product | open |
| 10 | Orchestrator checks have no script | Command prints missing: no script | orchestrator/* | Orchestrator | open |
| 11 | Product checks have no script | Same | product/* | Product | open |
| 12 | Architecture checks have no script | Same | architecture/* | Architecture | open |
| 13 | Data checks have no script | Same | data/* | Data | open |
| 14 | Backend checks have no script | Same | api/* | Backend | open |
| 15 | UI checks have no script | Same | ui/* | UI | open |
| 16 | AI evaluation checks have no script | Same | ai/* | AI evaluation | open |
| 17 | Test data checks have no script | Same | test-data/* | Test data | open |
| 18 | Telemetry checks have no script | Same | telemetry/* | Telemetry | open |
| 19 | Infra checks have no script | Same | infra/* | Infra | open |
| 20 | Test checks 3 to 6 have no script (story run, break test, determinism of the story run, fuzz run) | Same | test/* | Test | open |
| 21 | Security checks have no script | Same | security/* | Security | open |
| 22 | Reviewer checks have no script | Same | reviewer/* | Reviewer | open |
| 23 | User tester checks have no script. `tests/ux/walk.mjs` prints them but is not registered | Same | user-tester/* | User tester | open |
| 24 | Demo and validation checks have no script | Same | demo/* | Demo and validation | open |
| 25 | None of the 23 must steps has a story script | Command prints each step as fail, script missing | steps/* | Test, after Backend and UI exist | open |
| 26 | Test check 1 fails: 23 of 23 must steps have no script | `node tests/checks/scripts/test/1.mjs` | test/1 | Test | open |
