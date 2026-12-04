# Working checks: Backend owner

Guidelines drafted by agents. They are not rules and they are expected to shift. This role rewrites them when the goals, the project or the data room change (`../GUIDE.md`, section 3).

Last reviewed: round 002, by the backend owner. Check 2 measured on slice A: slowest accept 61 ms locally and 173 ms live for 20 CVs (`scripts/seed-demo.mjs`); check 6 covered by `tests/api/step03-duplicates.mjs`.

## Checks

| # | Check | How it is measured | From |
|---|---|---|---|
| 1 | Normal calls: 95 in 100 answer within 450 ms, 99 in 100 within 1,200 ms | Load script on the largest seed set | data room 5.4, section 4 |
| 2 | A bulk upload is accepted within 250 ms, measured at the server, and never times out: the 125-CV set in three batches, and the 1,000-CV run | Upload both. Timeouts: 0 | owner, 4 Dec. `DONE.md` steps 2 and P4 |
| 3 | No AI call runs inside a user's request. AI work goes to a queue | Code scan plus a test with the AI mock slowed down | data room 5.4, section 4 |
| 4 | Every endpoint has one passing test and one failure test. Errors carry a plain message and a next step, never a stack trace | Count endpoints missing either test. Target 0 | general |
| 5 | Each mock can be switched to fail. After the failure, data is still correct and the user can retry | One test per mock | `docs/working-agreements.md` |
| 6 | The same file uploaded again is not stored or paid for twice. The same person, by email or phone, becomes one record with every source kept, and the recruiter can split it. Nothing is dropped | Load the duplicate sets. Result matches the expected-result files | owner. `DONE.md` section 5, line 3 |
| 7 | The unit tests pass: the mask step on phones, emails and names from three or more countries, opening a ZIP, the score rule, months, the AI reply checker | `uv run pytest`: 0 failed (`tests/checks/scripts/api/7.ts`) | gate 3, 4 Dec (fix now 1, review B6) |

## Watch for

- Speed measured on an empty database.
- A database role and a route parameter with the same name: `db.tx(db_role, /, **facts)` takes the role first, by position.
- A fresh login (`app_login`, `jobs_login`) has no rights: read the catalog (`pg_catalog`) for health, never a table.
- Test as each client's one recruiter (`u_cb_recruiter`, `u_si_recruiter`, the users the setting `sign_in_user` names): every action, every unit, top pay band. Use the narrow users only to test what is hidden. The third client's user is `u_nw_recruiter` (`tests/api/plain-client.mjs`).
- A 404 that also stores `access.blocked`: the event must be written in its own transaction (`app/core/errors.py: blocked`), or the 404 rolls it back.
- A write outside `app/core/ops/`: routes and work kinds stay thin (owner rule, 4 Dec).
- A check on user type in a route or an operation: there is one kind of staff user (DONE default 68). Only data differs, and the database filters it.
- A word for a unit written in code ("team", "pod", "branch"): take it from the client's setting (`app/core/words.py`). A refusal about one field carries `field`.
- A call on `core` named for one client, or an outside system reached from core code: outside systems are the module's, through `core.outside` and the setting `connectors`.
- After `node db/tools/make-seed.mjs`, run `node evals/tags/make-tags.mjs`, or the AI owner's extra tags in `db/seed/040_skill_tags.sql` are lost.
- A client code or name in `app/api`, `app/jobs` or `app/core`: client behaviour lives in `app/modules/` or a `settings` row.
- `ai_calls` that counts reused stored replies: only `keep.ai_usage.status = 'ok'` is a call.
- A mock that only ever succeeds.
- Dropping a record, or a merge the recruiter cannot split.
- A route that was never called by a test: `PUT /api/budget` answered 500 for both of its paths until 4 Dec (float arguments with no cast; the wrong error class for `slow_down`). Check 4 counts these.
- A pattern kept in two files. There is one list, `app/core/patterns.py`; `app/ai/patterns.py` imports it.
- Reading a whole upload into memory. Open a ZIP from the file on disk, one member at a time (`app/core/zips.py`).
- A test that changes the AI limit must set it back, and waits out the one-a-minute rule (`tests/api/step06-cost.mjs`).
