# db/ index

The database, built from nothing. Owned by the data role. Contract: `.agents/docs/architecture/tables.md`.

- `schema.sql`: everything in `public`: roles, tables, row filters, functions. Drops and rebuilds `public`; safe to run again. No passwords.
- `keep.sql`: the `keep` schema (AI spend, stored AI replies, golden set). Made only if missing; never drops data. Run it after `schema.sql`, every time.
- `seed/*.sql`: written by `tools/make-seed.mjs` from `fixtures/seed/` and `evals/spike/tags.json`. Load in name order. Safe to run twice. Do not edit by hand.
- `tools/make-seed.mjs`: `node db/tools/make-seed.mjs` from the repo root rewrites `seed/`.
- `tests/`: `sh db/tests/run.sh [container]` builds twice, compares, runs every check as each role, prints PASS or FAIL. Throwaway container only: it rebuilds the schema.

Run order for `init`, as the owner login: `schema.sql`, `keep.sql`, `seed/*.sql` by name. Then `ALTER ROLE ... PASSWORD ...` for `app_login`, `jobs_login` and `ai_login`.

Ids in the seed are `md5('<kind>:<name>')::uuid`: `client:carbon`, `unit:carbon:ou_cb_retail_td`, `user:u_cb_branchmgr_bao`, `job:silico:seed_si_job_03`.
