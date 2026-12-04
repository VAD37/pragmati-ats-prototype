# Brief: data, round 002

**Goal:** the database of `.agents/docs/architecture/tables.md` builds from nothing with one file, keeps clients, pods and pay bands apart inside the database, and loads a seed that reads like real work.

**Read first:** `.agents/GUIDE.md` (sections 1, 3, 7, 8), `.agents/roles/data.md`, `.agents/checks/data.md`, `.agents/runs/002-skeleton-and-slice-a/plan.md` (hand-offs 2 and 5), then `.agents/docs/architecture/tables.md` (the contract: build exactly this), `security-design.md` (questions 1, 2, 4, 8, 9), `events.md`, `.agents/docs/ai/ai-contract.md` section 8, `.agents/docs/product/criteria.md` (steps 11 and 17), `fixtures/seed/` if it exists (the test data designer's seed JSON: use it), `sources/data-room/05_tech_sandbox/sandbox/` (how real seed data looks).

**Your files:** `db/**` (`schema.sql`, `keep.sql`, `seed/*.sql`, `tests/*.sql`, a short `README`-free `CLAUDE.md` index), `.agents/checks/data.md` (bring up to date briefly), `.agents/runs/002-skeleton-and-slice-a/data-report.md`.

**Do not touch:** `app/`, `web/`, `compose.yml`, `fixtures/`, `docs/`, `sources/`, git.

**Build:**
1. `db/schema.sql`: every table, role, row filter and function in `tables.md`, PostgreSQL 15. Running it on an empty database works; running the drop-and-rebuild twice gives the same result. No passwords in the file: roles are made with no login password, and `init` sets them.
2. `db/keep.sql`: the `keep` schema, made only if missing.
3. `db/seed/*.sql`: both clients, pods, pay bands, users for each user type, settings, sources, tags, skill tags, HR positions for the mock, a few jobs in different states. From `fixtures/seed/` where it exists. Safe to run twice.
4. `db/tests/*.sql`: tests that run as each database role and prove: one client sees none of another's rows; a Silico pod sees none of a fenced person; a branch manager sees no executive-band rows; a module role sees only its client; events cannot be changed or deleted; erasing one person leaves 0 rows for them in every table named in the step 17 paper walk. Each test prints pass or fail.

**How to run it:** a throwaway container named `pragmati-data-test` from `pgvector/pgvector:pg15` (the platform agent uses other names; do not touch its containers). Remove yours when done.

**Done when:** schema builds twice clean; every test in `db/tests/` passes, output pasted; data checks 1 and 2 pass, 3 to 5 say "waits for the API"; anything in `tables.md` you could not build as written is listed with what you did instead.

**If `tables.md` is wrong or unclear:** build the nearest thing that works, list it under "Pushback" in the report, and go on.

**Report to:** `.agents/runs/002-skeleton-and-slice-a/data-report.md`, in the shape of `runs/_report-template.md`.
