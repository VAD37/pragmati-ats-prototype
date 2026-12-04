# Working checks: Data owner

Guidelines drafted by agents. They are not rules and they are expected to shift. This role rewrites them when the goals, the project or the data room change (`../GUIDE.md`, section 3).

Last reviewed: round 0, at setup. Not yet tested against the real work.

## Checks

| # | Check | How it is measured | From |
|---|---|---|---|
| 1 | A fresh database builds with one command, and running it twice gives the same result | Build twice, compare | general |
| 2 | Access rules live in the database, not only in the API. One client never sees another's rows, one Silico pod never sees another pod's, a branch manager sees no executive-band rows | Automated queries as each user, straight in the database. Rows returned: 0 | data room 5.4, sections 2.3 and 5 |
| 3 | Every API answer comes from the database | Change a row, call the API, the answer changes. Fixed answers: 0 | `docs/working-agreements.md` |
| 4 | Main queries finish in 85 ms or less | Time them on the largest seed set | data room 5.4, section 4.2 |
| 5 | Every change to a record keeps who made it, when, and the old value. This covers people and the AI | Edit a record of each kind, then read its history | owner |

The starting point is the data-room sandbox schema (6 tables). Changes to it are logged in `decisions.md`.

## Watch for

- Similarity search run before the access filter (data room 5.4, section 2.3, requires the filter first).
- Tables shaped for one client that the other cannot use.
- A field only the AI can write.
