# app/init/ index

- `run.py`: `python -m app init` builds the tables when `db/schema.sql` changed, then `db/keep.sql` and `db/seed/*.sql`, all in one transaction; sets the login passwords; loads `evals/ledger.jsonl` as spent. `init reset [--all]` is the reset command. A rebuild also empties `keep.client_limits`: every client is back on the site's AI limit.
