# Brief: tooling (infra and test), round 002 wave 3

Speed mode (owner, 4 Dec): plan and build in one step, no outside questions, decide and log in your report.

**Goal:** nothing unchecked reaches `main` or the live site: one code-health command, a pre-commit hook, CI on every push, locked Python packages, and the scripts written in TypeScript. This is the owner's "massive red flag" (feedback item 11) and the script behind gate 3.

**Read first:** `docs/feedbacks.md`, `.agents/runs/002-skeleton-and-slice-a/stack-review.md` (the Fable review: sections 3, 4 and 5 are your work list, with exact commands and today's numbers), `.agents/checks/gates.md` (gate 3), `.agents/GUIDE.md` (sections 1, 3, 5, 7, 8), `.agents/roles/infra.md`, `.agents/roles/test.md`, `tests/checks/CLAUDE.md`, `deploy/CLAUDE.md`, `deploy/deployer.sh`.

**Owner decision that overrides the review in one place:** the review says keep `.mjs` with `// @ts-check`. The owner called plain JavaScript a blunder. So: every new script is TypeScript (`.ts`), run directly by Node 23.6 or later (this machine has 23.11; pin it in `.nvmrc` and `engines`; CI uses the same). Existing scripts are converted in phase 2 below. `fixtures/` (a generator written once) is type-checked in place with `checkJs`, not converted.

**Your files:** `tests/checks/**` (not the per-role check scripts' meaning, only their wiring and language), `scripts/**` except `scripts/seed-demo.mjs` until phase 2, root `package.json`, `tsconfig.json`, `.nvmrc`, `pyproject.toml`, `uv.lock`, `.githooks/**`, `.github/**`, `Dockerfile` (the install lines only), `deploy/deployer.sh`, `deploy/CLAUDE.md`, `db/tests/50_third_client.sql` (new), `.agents/checks/infra.md`, `.agents/checks/test.md`, `.agents/owner-feedback.md` (row 11 only), `.agents/runs/002-skeleton-and-slice-a/tooling-report.md`. Path fixes in `CLAUDE.md` index files and `.agents/docs/` when you rename a script.

**Do not touch:** the content of `app/**`, `evals/**`, `web/src/**`, `db/schema.sql`, `db/seed/**`, `fixtures/**` (two build agents are editing some of these; no reformat, no fix commits there: you measure them, the owners fix), `docs/` (owner's), `sources/`, `.agents/checks/gates.md`, `.agents/STATUS.md`.

**Phase 1, now** (review plan steps 1 to 5, in this order; push each when it works):
1. `tests/checks/health.ts` and `tests/checks/health-baseline.json`: the rows of the review's section 5, one line per row, ending `PASS` or `FAIL`, under 60 seconds, no Docker. Ceilings start at today's measured numbers and may only go down (the script refuses a baseline edit that raises one unless the commit message says why; simplest: it prints the old and new value and fails). Include the pilot-word scan from `core-schema-review.md` section 5 (client names and codes anywhere in core code and `db/schema.sql`: 0; pilot words such as pod, branch, bank, HR position in the core: at or under today's count) and the shared-code share (`app/modules/` against the rest of `app/`: 80% or more). Include the coverage map (row 10) and doc truth (row 8).
2. Root `tsconfig.json`: `strict`, `noUncheckedIndexedAccess`, `checkJs` over `tests/`, `scripts/`, `db/tools/`, `fixtures/`; the error count becomes a ceiling in the baseline. `web/` keeps its own config; add a `typecheck` script there if missing.
3. `pyproject.toml`: project metadata with the 10 packages of `app/requirements.txt` at the same versions, Python 3.11, ruff rules, pyright basic. `uv lock`. The `Dockerfile` installs from the lock (`uv export --frozen --no-dev` to a hashed requirements file committed or built in a stage, then `pip install --require-hashes --only-binary=:all:`); nothing new runs on the Pi. Prove it with a local `docker build` of the image for `linux/arm64` if the machine can, else `linux/amd64`, then one deploy and `node scripts/deploy-check.mjs --path /api/health`.
4. `.githooks/pre-commit` running the fast rows (about 10 seconds); `git config core.hooksPath .githooks` set here and written into `.agents/GUIDE.md` section 5 as one line (that one line only). `.github/workflows/ci.yml`: on every push, the health command, then the SQL tests on a Postgres service, then (if cheap) the stack and the API tests. The token has the `workflow` scope.
5. Wire into the check command: `health.ts` as scripts of the reviewer or test checks, `db/tests/run.sh` and `tests/api/` runs printing PARKED when no stack answers. `db/tests/50_third_client.sql`: seed a made-up third client (a hospital group with departments) with rows and settings only and assert the basics; it is expected to FAIL today (the review says the first seed row fails): leave it failing, wired, with the reason. That failing line is the measure for the schema pass that follows.
6. Deploy only when green, prepared but not switched: `deploy/deployer.sh` reads `DEPLOY_BRANCH` (default `main`); CI's last job fast-forwards a `live` branch when everything passed. Do NOT set `DEPLOY_BRANCH=live` on the node: two build agents are verifying on the live site. Write the one command that flips it in your report.

**Phase 2, only if the orchestrator has told you the backend agent is idle** (otherwise list it as left): rename to `.ts` and type: `tests/checks/run.mjs`, `lib.mjs`, `stages/`, `scripts/**` there; `scripts/*.mjs`; `tests/api/*.mjs`; `db/tools/make-seed.mjs`; `evals/tags/make-tags.mjs`. The runner finds `<n>.ts` first, then `<n>.mjs`. Update every path in docs and `CLAUDE.md` files (the doc-truth row will find the misses). Checker errors under the root `tsconfig.json`: 0 for converted files.

**Rules that bite here:** the check totals must not get worse: `node tests/checks/run.mjs` shows 139 checks, 9 pass before you start; no check that passes may fail after. A push to `main` deploys within 3 minutes: never push a broken `Dockerfile`; build locally first. Never read or print `.env` or a key. The pre-commit hook must not block the two build agents on problems that existed before today: that is what the ceilings are for.

**Done when:**
- `node tests/checks/health.ts` prints every row and `PASS` on a clean clone; paste it.
- A deliberate bad change (a type error in a script; one more `any`; a client name in `app/core`) fails the hook; paste the three refusals, then remove the changes.
- The CI run for your last commit is green; paste its URL and job list (`gh run list --limit 3`).
- The live site answers on an image built from the lock; paste the deploy-check line.
- `node tests/checks/run.mjs` totals before and after.

**If stuck:** on GitHub Actions limits or a runner problem, keep the workflow file, say what failed, move on. On the arm64 lock (a package with no wheel for the hash), keep `requirements.txt` as the fallback install and say so.

**Commits:** your own paths by name (never `git add -A`), `git pull --rebase` before each push, message ends with `Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>`.

**Report to:** `.agents/runs/002-skeleton-and-slice-a/tooling-report.md`, shape of `.agents/runs/_report-template.md`. Three gates rerun every claim: paste exact commands and output.
