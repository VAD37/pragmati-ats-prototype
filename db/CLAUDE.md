# db/ index

The database, built from nothing. Owned by the data role. Contract: `.agents/docs/architecture/tables.md`.

- `schema.sql`: everything in `public`: roles, tables, row filters, functions. Drops and rebuilds `public`; safe to run again. No passwords.
- `keep.sql`: the `keep` schema (AI spend, stored AI replies, golden set). Made only if missing; never drops data. Run it after `schema.sql`, every time.
- `seed/*.sql`: written by `tools/make-seed.mjs` from `fixtures/seed/` and `evals/spike/tags.json`. Load in name order. Safe to run twice. Do not edit by hand.
- `tools/make-seed.mjs`: `node db/tools/make-seed.mjs` from the repo root rewrites `seed/`. Run `node evals/tags/make-tags.mjs` after it: the AI owner's extra tags live in `seed/040_skill_tags.sql`.
- `seed/070_third_client.sql`: a third client that is rows and settings only (from `fixtures/seed/third_client.json`); it proves the core is general and is the third card on the sign-in page, with no module (`seed/075_modules.sql` holds the modules of the other two).
- `seed/072_third_client_skill_tags.sql`: the plain client's skill tag list (the second pilot's, additions included); written by `node evals/tags/make-tags.mjs`, not by make-seed; loaded after 070 because the client row is made there.
- `tests/`: `sh db/tests/run.sh [container]` builds twice, compares, runs every check as each role, prints PASS or FAIL. Throwaway container only: it rebuilds the schema.

Run order for `init`, as the owner login: `schema.sql`, `keep.sql`, `seed/*.sql` by name. Then `ALTER ROLE ... PASSWORD ...` for `app_login`, `jobs_login` and `ai_login`.

Ids in the seed are `md5('<kind>:<name>')::uuid`: `client:carbon`, `unit:carbon:ou_cb_retail_td`, `user:u_cb_recruiter`, `reviewer:rv_ou_cb_retail_td`, `route:carbon:ou_cb_retail_td:1`, `job:silico:seed_si_job_03`.

No client name and no client word is in `schema.sql`: unit kinds, reviewer roles, the job reference, outside systems and the sign-in user are `settings` rows (`unit_kinds`, `reviewer_roles`, `job_ref`, `connectors`, `sign_in_user`).
