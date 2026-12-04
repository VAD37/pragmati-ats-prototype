# Working checks: Backend owner

Guidelines drafted by agents. They are not rules and they are expected to shift. This role rewrites them when the goals, the project or the data room change (`../GUIDE.md`, section 3).

Last reviewed: round 002, by the platform builder. Check 2 measured locally on the thin slice (accept 8 to 11 ms); the rest wait for the backend wave.

## Checks

| # | Check | How it is measured | From |
|---|---|---|---|
| 1 | Normal calls: 95 in 100 answer within 450 ms, 99 in 100 within 1,200 ms | Load script on the largest seed set | data room 5.4, section 4 |
| 2 | A bulk upload is accepted within 250 ms, measured at the server, and never times out: the 125-CV set in three batches, and the 1,000-CV run | Upload both. Timeouts: 0 | owner, 4 Dec. `DONE.md` steps 2 and P4 |
| 3 | No AI call runs inside a user's request. AI work goes to a queue | Code scan plus a test with the AI mock slowed down | data room 5.4, section 4 |
| 4 | Every endpoint has one passing test and one failure test. Errors carry a plain message and a next step, never a stack trace | Count endpoints missing either test. Target 0 | general |
| 5 | Each mock can be switched to fail. After the failure, data is still correct and the user can retry | One test per mock | `docs/working-agreements.md` |
| 6 | The same file uploaded again is not stored or paid for twice. The same person, by email or phone, becomes one record with every source kept, and the recruiter can split it. Nothing is dropped | Load the duplicate sets. Result matches the expected-result files | owner. `DONE.md` section 5, line 3 |

## Watch for

- Speed measured on an empty database.
- A database role and a route parameter with the same name: `db.tx(db_role, /, **facts)` takes the role first, by position.
- A fresh login (`app_login`, `jobs_login`) has no rights: read the catalog (`pg_catalog`) for health, never a table.
- The users who can upload must see the job: a Silico recruiter sees no confirmed job in the seed today; test with `u_cb_recruiter_khanh`.
- A mock that only ever succeeds.
- Dropping a record, or a merge the recruiter cannot split.
