# Working checks: Data owner

Guidelines drafted by agents. They are not rules and they are expected to shift. This role rewrites them when the goals, the project or the data room change (`../GUIDE.md`, section 3).

Last reviewed: round 002, after the tables.md revision (security attack on paper). Checks 1 and 2 measured by `sh db/tests/run.sh`: 174 pass, 0 fail.

## Checks

| # | Check | How it is measured | From |
|---|---|---|---|
| 1 | A fresh database builds with one run of the files, and building twice gives the same result | `db/tests/run.sh`: build twice from nothing, compare the schema dump, the seed counts and the seed rows; run the seed a second time | general |
| 2 | Access rules live in the database. One client never sees another's rows, a unit never sees a person whose `person_scopes` rows name only other units (Silico: a person kept to one client pod), a branch manager sees no executive-band rows, a user below the top pay rank sees no person who is only on a job above it, a user of one pod reads no note, tag or event of another, a module sees only its client, the AI role never reads raw text or identity, events cannot be changed, an erase leaves 0 rows | `db/tests/*.sql`, run as each database role on test rows. Rows returned: 0 | data room 5.4, sections 2.2, 2.3 and 5; `.agents/docs/architecture/security-design.md` questions 1, 2, 4, 6, 8, 9; `DONE.md` line 44 |
| 3 | Every API answer comes from the database | Change a row, call the API, the answer changes. Fixed answers: 0. Waits for the API | `docs/working-agreements.md` |
| 4 | Main queries finish in 85 ms or less | Time them on the largest seed set (1,000 CVs). Waits for the API and the upload | data room 5.4, section 4.2 |
| 5 | Every change to a record keeps who made it, when, and the old value. This covers people and the AI | Edit a record of each kind, then read its history (`decisions`, `overrules`, events). Waits for the API | owner |

## Watch for

- Similarity search run before the access filter (data room 5.4, section 2.3, requires the filter first).
- Tables shaped for one client that the other cannot use.
- A list of a client's words in a CHECK (unit kinds, reviewer roles): the words are settings rows, checked by a trigger. Pilot-word scan of `db/schema.sql` stays at 0 (`sh .agents/local/core/pilot-scan.sh`, regex in `core-schema-review.md` section 7).
- A right that hangs on `users.role`: the role is a label. What differs between users is rows (client, units through the tree, pay rank, person scopes).
- A unit list read straight from `user_units`: a user's units are those and every unit below (`user_unit_ids`).
- A field only the AI can write.
- `DROP SCHEMA public CASCADE` also drops anything in `keep` that depends on `public`: foreign keys and any policy that calls a `public` function. `keep` policies read `current_setting` directly; `schema.sql` and `keep.sql` both re-attach the foreign keys.
- A SQL-language function is checked when it is made: one that reads `keep` fails before `keep.sql` runs. Use plpgsql for those.
- Owner's-rights functions see `current_user` as the owner. The caller's role is `current_setting('role')`.
- In Git Bash, `docker exec ... /db` is rewritten to a Windows path. Set `MSYS_NO_PATHCONV=1`.
- `pg_dump` 15.14+ prints a random `\restrict` line: drop it before comparing dumps.
- A plpgsql expression naming `NEW.col` fails on a table without that column even when an earlier `AND` is false. Read it through `to_jsonb(NEW) ->> 'col'` in shared triggers.
- In a JS `String.replace`, `$'` and `$$` in the new text are patterns. Use `split/join` when the text holds SQL.
- A `LANGUAGE sql` function that names a `keep` table fails at build: `schema.sql` runs before `keep.sql`. Write it in plpgsql (checked when called).
- An event written for a user without `ctx_user()` set: the table refuses it (`actor_user` is required for `actor_kind = 'user'`). Tests that insert events by hand must give the user.
- One shared row that any client's user can change (the old `keep.budget.limit_usd`): a setting a screen changes belongs to the caller's client.
