# Brief: platform (infra plus the backend core), round 002

**Goal:** the skeleton runs with one command on a machine with only Docker, and the same commit runs on the live site: proxy, api, jobs, ai, mocks, db, metrics, init, each inside its memory limit.

**Read first:** `.agents/GUIDE.md` (sections 1, 3, 5, 7, 8), `.agents/roles/infra.md`, `.agents/roles/api.md`, `.agents/checks/infra.md`, `.agents/checks/api.md`, `.agents/runs/002-skeleton-and-slice-a/plan.md`, then:
- `.agents/docs/architecture/system-map.md` (parts, limits, folders, commands, the arm64 risks), `tables.md`, `api.md`, `events.md`, `mocks.md`, `security-design.md`
- `docs/deploy.md`, `deploy/` as it is, `scripts/deploy-check.mjs`, `scripts/deploy-node.mjs`
- `docs/ai-model-budget.md`, `.agents/docs/ai/ai-contract.md` (only for the queue kinds and the budget tables)
- The root `CLAUDE.md` notes: you may commit, push, deploy, ssh to the nodes (rpi5 is the demo node) and debug the deployer

**Your files:** `compose.yml`, `Dockerfile`, `.dockerignore`, `deploy/**`, `metrics/**`, `app/**` except `app/ai/` (leave a stub the AI owner fills), `.env.example`, `scripts/` (new helper scripts only), `.agents/checks/infra.md` and `.agents/checks/api.md` (bring up to date briefly), `.agents/runs/002-skeleton-and-slice-a/platform-report.md`. Each new folder gets an index-only `CLAUDE.md`.

**Do not touch:** `db/` (data), `web/` (UI), `fixtures/`, `evals/`, `tests/`, `docs/`, `sources/`, `.env`, `.agents/DONE.md`, `.agents/decisions.md`.

**Build, in this order. Push after each step that works locally, and check the live site each time.**
1. Images and compose: the parts of `system-map.md` section 2, with its limits and the hardening of `docs/deploy.md`. Check every image for `linux/arm64` before the first push. `deploy/compose.yml` includes the root file. Install Python packages as ready-made files only.
2. `init`: builds the tables from `db/schema.sql` when its hash changed, runs `db/keep.sql`, loads `db/seed/*.sql`, sets the database role passwords from the environment, loads `evals/ledger.jsonl` as money already spent. Also the reset command. If `db/schema.sql` is not there yet, it says so and exits clean.
3. `api`: `/api/health` (says whether the database answers), the mock sign-in and sessions, and the route skeleton of `api.md` returning plain "not built yet" errors. `mocks`: sign-in, HR positions, message box.
4. The queue (`work` table: add, claim, finish) and the `jobs` loop that claims and runs a work kind, with one do-nothing kind to prove it.
5. The proxy serves `web/dist` if `web/` is in the repo at build time, or a one-line placeholder page if not, and always `/deploy-version` and `/api/*`.
6. Then the thin slice, as far as you get: upload intake to the spool (accept in 250 ms), `unpack`, `read` (PDF pages into lines), with run rows and events. Stop when the report is due rather than leave it half-working.

**Done when:**
- `docker compose -p pragmati-dev up --build -d` from a clean clone answers `http://localhost:8080/api/health` with the database up.
- `node scripts/deploy-check.mjs --path /api/health` exits 0 for your last commit. Paste its output.
- Memory per part on the node, read with `docker stats`, is in the report beside its limit.
- The reset command runs locally and on the node.
- Infra checks 1, 2, 5 and 6: paste the evidence.

**Git:** commit and push your own folders by path (`git add compose.yml Dockerfile deploy app metrics ...`), never `git add -A`: other agents are writing `db/`, `web/`, `fixtures/` and `docs/` beside you. If your image needs `db/` or `web/` and they are not committed yet, handle their absence; do not commit them. If a push breaks the live site, fix or revert before anything else. Changing `deploy/deployer.sh` or the deployer image needs the manual command in `docs/deploy.md`; you may run it over ssh.

**If stuck:** an arm64 package that will not install has a way out in `system-map.md` section 3. Use it and say so. Do not wait for a person.

**Report to:** `.agents/runs/002-skeleton-and-slice-a/platform-report.md`, in the shape of `runs/_report-template.md`.
