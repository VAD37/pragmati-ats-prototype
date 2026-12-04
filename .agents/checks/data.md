# Working checks: Data owner

Guidelines drafted by agents. They are not rules and they are expected to shift. This role rewrites them when the goals, the project or the data room change (`../GUIDE.md`, section 3).

Last reviewed: round 002, at build. Checks 1 and 2 measured by `sh db/tests/run.sh`.

## Checks

| # | Check | How it is measured | From |
|---|---|---|---|
| 1 | A fresh database builds with one run of the files, and building twice gives the same result | `db/tests/run.sh`: build twice from nothing, compare the schema dump, the seed counts and the seed rows; run the seed a second time | general |
| 2 | Access rules live in the database. One client never sees another's rows, a Silico pod never sees a person fenced to another pod, a branch manager sees no executive-band rows, a module sees only its client, the AI role never reads raw text or identity, events cannot be changed, an erase leaves 0 rows | `db/tests/*.sql`, run as each database role on test rows. Rows returned: 0 | data room 5.4, sections 2.3 and 5; `docs/architecture/security-design.md` questions 1, 2, 4, 8, 9 |
| 3 | Every API answer comes from the database | Change a row, call the API, the answer changes. Fixed answers: 0. Waits for the API | `docs/working-agreements.md` |
| 4 | Main queries finish in 85 ms or less | Time them on the largest seed set (1,000 CVs). Waits for the API and the upload | data room 5.4, section 4.2 |
| 5 | Every change to a record keeps who made it, when, and the old value. This covers people and the AI | Edit a record of each kind, then read its history (`decisions`, `overrules`, events). Waits for the API | owner |

## Watch for

- Similarity search run before the access filter (data room 5.4, section 2.3, requires the filter first).
- Tables shaped for one client that the other cannot use.
- A field only the AI can write.
- `DROP SCHEMA public CASCADE` also drops anything in `keep` that depends on `public`: foreign keys and any policy that calls a `public` function. `keep` policies read `current_setting` directly; `schema.sql` and `keep.sql` both re-attach the foreign keys.
- A SQL-language function is checked when it is made: one that reads `keep` fails before `keep.sql` runs. Use plpgsql for those.
- Owner's-rights functions see `current_user` as the owner. The caller's role is `current_setting('role')`.
- In Git Bash, `docker exec ... /db` is rewritten to a Windows path. Set `MSYS_NO_PATHCONV=1`.
- `pg_dump` 15.14+ prints a random `\restrict` line: drop it before comparing dumps.
