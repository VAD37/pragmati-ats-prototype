# Gates: tooling report (round 002 wave 3)

Validator: cold, 4 Dec. Report: `tooling-report.md`. Brief: `tooling-brief.md`. Plan: `stack-review.md` sections 3 to 5.
All runs in a clean worktree of `origin/main` (`ed08921`, a later commit than the report's `e4fd074`; the tooling files are unchanged between them). `npm ci` in root, `web`, `fixtures/cvs`, `tests/ux`; `uv sync --frozen`. Worktree removed at the end. No product file changed. Scratch output: `.agents/local/gate-tooling/` (run1.txt, health1.txt).

## Gate 2: validator

### 1. Health command

`node tests/checks/health.ts` (real 16.8 s, no Docker). Pass line: under 60 s. PASS.

```
 1 web types (tsc strict over web/): web.types 0 PASS
 2 script types (root tsconfig.json): types.ts-files 0; types.tests/checks 0; types.tests/api 115; types.tests/ux 101; types.scripts 31; types.db/tools 95; types.fixtures 496; types.evals 18; types.web/scripts 166 PASS
 3 ruff check app evals: py.ruff 10 PASS
 4 ruff format --check app evals: py.format-files 48 PASS
 5 pyright basic (app, evals): py.pyright.app 29; py.pyright.evals 25 PASS
 6 counts: ...: ts.any 0; ts.as-casts 53 (ceiling 54, can go down); suppressions 24; py.body-dict 27; py.silent-except 5; js.empty-catch 0; py.sql-built 19 PASS
 7 test wiring: tests.unwired 0 PASS
 8 pins and locks: pins.problems 0 PASS
 9 doc truth: docs.missing-paths 5; docs.unbacked-claims 2 PASS
10 coverage map: coverage.unlisted 0; coverage.bad-entries 0 PASS
11 secrets: secrets.hits 0 PASS
12 general core (client names 0, pilot words not above today): core.client-names 0; core.pilot-words.app 38; core.pilot-words.schema 36; core.pilot-words.web 25 (ceiling 30, can go down) PASS
13 shared core share of app/: core.shared-pct 98.8 (floor 80; 59 of 4970 lines in app/modules/) PASS
14 baseline only tightens: no ceiling raised since HEAD PASS
PASS 14 rows
```

Differences from the report's paste: `ts.as-casts` 53 (report 54) and `core.pilot-words.web` 25 (report 30); both lower, from commits after `e4fd074`. Every other number equals. PASS.

### 2. The hook refuses bad changes

`git config core.hooksPath` is `.githooks` (effective in the worktree). Each probe: `git add`, `git commit`, then the commit did not happen (HEAD stayed `ed08921`), then discarded in the worktree.

(a) Type error, `tests/checks/probe-type.ts` and again `scripts/probe-type.ts` (`const n: number = 'x'`). Both refused:
```
 2 script types (root tsconfig.json): types.ts-files 1 > 0; types.tests/checks 0; ... FAIL
FAIL 1 of 5 rows: 2
pre-commit: refused. Fix the FAIL rows above (ceilings: tests/checks/health-baseline.json; how: tests/checks/CLAUDE.md).
```
(b) One more `any`: a new file `web/src/probe-any.ts` and a line appended to existing `web/src/api/calls.ts`. Both refused:
```
 6 counts: ...: ts.any 1 > 0; ts.as-casts 53 (ceiling 54, can go down); ... FAIL
FAIL 1 of 5 rows: 6
pre-commit: refused. ...
```
(c) `carbon` in `app/core/`: a new file `probe_client.py` and a line `# carbon` appended to existing `app/core/errors.py`. Both refused:
```
12 general core (...): core.client-names 1 > 0; core.pilot-words.app 39 > 38; ... (client names in app/core/probe_client.py 1) FAIL
FAIL 1 of 7 rows: 12
pre-commit: refused. ...
```
(the appended-line case: `core.client-names 1 > 0 ... (client names in app/core/errors.py 1) FAIL`).

(d) Docs-only commit: `.agents/decisions.md` staged, with an unstaged type error in `tests/checks/probe-unstaged.ts`. The commit went through:
```
 1 web types ...: no staged file in scope SKIP   (rows 1-8, 12-14 SKIP)
 9 doc truth: docs.missing-paths 5; docs.unbacked-claims 2 PASS
10 coverage map: ... PASS
11 secrets: secrets.hits 0 PASS
PASS 3 rows, 11 skipped
HEAD: 4e26078 probe d
```
Then discarded with `git reset --hard origin/main` inside the worktree. PASS for a to d.

### 3. A ceiling cannot be raised silently

`py.ruff` 10 to 11 in `tests/checks/health-baseline.json`, `git commit`:
```
14 baseline only tightens: raised since HEAD: py.ruff 10 -> 11 (set HEALTH_ALLOW_RAISE="<why>" and write "Baseline raised: <why>" in the commit message) FAIL
FAIL 1 of 4 rows: 14
pre-commit: refused.
```
Same with the message `Baseline raised: probe`: still refused in the hook (the hook needs the env var `HEALTH_ALLOW_RAISE`; CI reads the commit message, `health.ts` line 399). Matches the report's "unless the commit says why". Note: `--no-verify` skips the hook, and CI then accepts any message holding "Baseline raised: <why>". That is loud (a message), not silent. PASS.

### 4. CI

`gh run list --limit 6`: all six `completed success` on `main` (newest `47296349616`, 59 s).
`gh run view 47296349616`:
```
✓ health in 31s   ✓ sql in 21s   ✓ image in 42s   ✓ live in 11s
- 7 third-client checks fail (expected until the general-core schema pass)
```
`ci.yml`: job `live` has `needs: [health, sql, image]`, `if: github.event_name == 'push' && github.ref == 'refs/heads/main'`, and pushes `$GITHUB_SHA:refs/heads/live` only when `live` is an ancestor of the commit (fast-forward). It runs only if all three needed jobs succeed. PASS.
`git ls-remote origin live main`: `ed08921dcc64... refs/heads/live` and `ed08921dcc64... refs/heads/main`. Equal. Report's run `47295089368` and its "SQL: 180 pass, 0 other fails" confirmed in the job log. PASS.

### 5. Python lock

- `uv lock --check`: `Resolved 22 packages in 3ms` (exit 0; uv 0.13.10).
- `uv export --frozen --no-dev --no-emit-project` equals the committed `requirements.lock.txt` (diff empty). 53 `--hash` lines.
- `Dockerfile` line 15: `RUN pip install --require-hashes --only-binary=:all: -r /tmp/requirements.lock.txt`. Line 14 copies `requirements.lock.txt`. Comment names `app/requirements.txt` as the fallback.
- `app/requirements.txt` has 10 pins (fastapi 0.115.6, starlette 0.41.3, pydantic 2.10.4, pydantic-core 2.27.2, uvicorn 0.34.0, psycopg[binary] 3.2.3, psycopg-pool 3.2.4, httpx 0.28.1, prometheus-client 0.21.1, pymupdf 1.25.1); `pyproject.toml` `dependencies` lists the same 10 at the same versions. PASS.
- The report's "all 19 wheels" for arm64: the lock holds 20 pins, of which `tzdata` is Windows-only, so 19 on linux. Equal. PASS.

### 6. Live

`curl -s https://pragmati-demo.vad37.com/api/health`: first reading `{"ok":true,"commit":"fdeb054f...","db":"up","schema":"built"}` (the node was still building); about 4 minutes later `{"ok":true,"commit":"ed08921dcc64d3548ff89fa37e5ea4aa43ecb61f","db":"up","schema":"built"}`, equal to `live` and `main`. `/` returns 200. No 502 seen. PASS.

### 7. Deployer

`deploy/deployer.sh`: `DEPLOY_BRANCH="${DEPLOY_BRANCH:-main}"`; `docs_only()` is true when every changed path is under `.agents/`, `docs/`, `sources/` or ends `.md`, and false for any path under `evals/prompts/`. Matches `deploy/CLAUDE.md`. Dry run, `sh deploy/deployer.sh --docs-only-test <from> <to>`:
```
ed08921~1 ed08921 (3 files, .agents/*)         -> skip: docs only
fdeb054~1 fdeb054 (4 files)                    -> skip: docs only
a8d1e96~1 a8d1e96 (14 files incl. web/src)     -> build
```
`scripts/deploy-check.ts` against a local stand-in server that answered `/deploy-version` with the commit before `ed08921` (docs-only lag):
```
   0s  live: a8d1e96
      a8d1e96..ed08921 changes docs only: the node skips that build
      / -> 200
```
It accepts the lag. With a real code lag (site at `fdeb054`, head `ed08921`, web changes between) it correctly failed after 20 s with exit 1 ("The build failed on the node, or the deployer is down"). Against the live site after the build: `LIVE ed08921 after 1s`, exit 0 (needs `MSYS_NO_PATHCONV=1` in Git Bash, else `/api/health` is turned into a Windows path). PASS.

### 8. Check totals

`node tests/checks/run.ts` (59 s): `Totals: 147 checks, 12 pass, 132 fail, 3 parked`; stage 1 exit lines true 5 of 9 (1, 2, 3, 6, 7).
Passing checks (12): AI evaluation 7, 8, 9, 10, 15, 16; Test 2, 7, 8, 9, 10; Infra 6.
Parked (3): Infra 7 (until the node follows `live`), Test 11 (no `API_BASE`), and Test data 15 (owner default 31). Fail by design: Test 12 (7 of 14 third-client checks).
Compared with `.agents/local/checks-before.txt` (142 checks, 8 pass): every check that passed before still passes; new passes are Test 7, 9, 10 and Infra 6. Regressions: 0.
The report says 11 pass on a clean tree (and 10 in its last shared-tree run). I got 12. Test 10 passes here only because a `pragmati-data-test` container exists on this machine; Test 7 and 9 also pass. The report's own arithmetic (8 + Infra 6 + Test 7 + 9 + 10) gives 12, not 11. No regression, but the stated number differs. FAIL (number).

### 9. Third-client test

`db/tests/50_third_client.sql`, 85 lines. It inserts one client (`Mercy Health Group (made up)`, `module 'none'`), units of kinds `hospital` and `department`, settings rows (`unit_kinds`, `reviewer_roles`, grade ladder, `job_ref`, `brand`), users, reviewers and one job, then asserts. No `CREATE`, `ALTER` or `DROP` anywhere (grep: none). It runs through `db/tests/run.sh`, whose glob `tests/[1-8]*.sql` includes it; CI job `sql` runs `run.sh` and splits `third client:` lines out as a notice (`7 third-client checks fail`). My run: `Test 12: 7 of 14 fail; first: units of its own kinds (hospital, department) (23514 ...)`. PASS.
Citation: the report says the failures are "exactly the five places of `core-schema-review.md` section 4". Section 4 names five places (unit kinds, reviewer roles, unit word list, single-unit fence, the module's outside call). The test's failures are unit kinds, no `units.parent_id`, user-to-unit links and the job, reviewer role, no general job-id column, recruiter job count. They overlap but are not those five. FAIL (citation wording).

### 10. TypeScript

`git ls-files '*.mjs'`: 38 files. By place: `tests/checks/run.mjs` and `scripts/deploy-check.mjs`, `scripts/deploy-node.mjs` (one-line shims, as the report says); `db/tools/make-seed.mjs`, `evals/tags/make-tags.mjs`, `scripts/seed-demo.mjs`, 12 files in `tests/api/` (the report's "Left" list: all there); `fixtures/cvs/` 14 files (checked in place by design, `types.fixtures 496`); `tests/ux/` 3 files plus `probe.js`. Not in the report's "Left" list: `tests/ux/*` (the user tester's; counted under `types.tests/ux 101`). Note, not a fail.
Root `tsconfig.json`: `"strict": true`, `"noUncheckedIndexedAccess": true`, `checkJs`, `erasableSyntaxOnly`. `.nvmrc` `23.11.1`; `package.json` `engines.node ">=23.6.0"`. PASS.

### Citations and files (items 3 and 4 of the gate)

Commits `4eecf9f`, `19dcd63`, `6363ec1`, `e4fd074` exist with the messages the report implies. The listed files exist: `tests/checks/health.ts`, `health-baseline.json`, `.githooks/pre-commit`, `.github/workflows/ci.yml`, `tsconfig.json`, `.nvmrc`, `pyproject.toml`, `uv.lock`, `requirements.lock.txt`, `deploy/deployer.sh`, `scripts/deploy-check.ts`, `db/tests/50_third_client.sql`, `guards.json` entries for `infra/7`, `test/9` to `test/12`. Files changed outside the role's folders in those four commits (`app/`, `evals/`, `web/src/`, `db/schema.sql`, `db/seed/`, `fixtures/`, `docs/`): none.

### Gate 2 summary

| # | Check | Result |
|---|---|---|
| 1 | Claims reproduced (health, hook x4, ceiling, CI, lock, live, deployer, third client) | pass, 0 not reproduced |
| 2 | Numbers recomputed | 1 differs: 12 pass, report says 11 (item 8). Two counts lower than pasted, from later commits (not the report's fault) |
| 3 | Citations | 1 wrong: "exactly the five places" (item 9) |
| 4 | Files exist, none outside role folders | pass |
| 5 | Regressions | 0 |

## Gate 1: source drift check (short)

Nothing here adds a screen, user, role, permission, setting or service. Items 1, 4 and 6 of the gate have nothing to trace (tooling only). Findings:

1. FAIL. `tests/checks/CLAUDE.md` line 3: the check command needs "No service, Docker or network". Test 10 runs `docker exec` on `pragmati-data-test` (`tests/checks/scripts/test/sql.ts`) and Test 11 calls the API at `API_BASE`. Fix the sentence ("no Docker or network unless a throwaway database or `API_BASE` is named").
2. FAIL. `stack-review.md` section 5 row 9 (contract: regenerate the API types and compare) is missing from the 14 rows of `health.ts`, and the report does not say it is deferred until plan step 8. Say so in the report or the baseline `_read_me`, or add the row parked.
3. FAIL. Stale claims after the orchestrator's flip (`decisions.md` row of 4 Dec, "live site now follows the `live` branch ... 15:35"): `deploy/CLAUDE.md` says "The node follows `main` until its `.env` says `DEPLOY_BRANCH=live`"; `.agents/GUIDE.md` section 5 says "A push to `main` updates the live demo site"; Infra 7 still prints "parked: until the owner flips the node". The report's "Default: not flipped" is also now false. The node does behave as following `live` (the live commit lagged `main` by one build, then caught up), but I did not open the node's `.env`.
4. FAIL (path). `deploy/deployer.sh` line 9 says the rule is also in `scripts/deploy-check.mjs`; it is in `scripts/deploy-check.ts` (the `.mjs` is a shim). The two rules are in fact equal.
5. FAIL (number). `deploy/CLAUDE.md`: a push reaches the site after CI is green "about 5 minutes more". CI takes 47 to 61 s on the last six runs, plus one deployer poll; no source for 5 minutes.
6. Note. `tests/checks/CLAUDE.md` says "Older scripts are `.mjs`; a `.ts` file wins over a `.mjs` of the same number". No `.mjs` check script is left under `tests/checks/scripts/`. Harmless.

Allowed and not counted: scripts are `.ts`, not `.mjs` with `@ts-check` (owner). Stated in the report and fine: pyright from npm and ruff from uv (review said `uvx`), no CI job starts the stack (review said CI starts it; report says why), the hook runs more rows than the review's 1, 2, 5, 11.

### Agent-set choices in the report's decisions list missing from `.agents/decisions.md`

`decisions.md` has one tooling row (the orchestrator's `live` branch flip, which also mentions the docs-only skip). Not logged:

1. Ceilings per folder (`types.<folder>`, `types.ts-files` 0), not one number.
2. pyright from the root `package.json` (npm), ruff from the uv dev group.
3. `requirements.lock.txt` committed at the root, `app/requirements.txt` kept as the fallback, row 8 keeps both in step.
4. arm64 proof by `pip download --platform manylinux2014_aarch64 --require-hashes`, then a build on the Pi.
5. The hook judges what the commit touches (`--fast --staged`, content rows read the index); `HEALTH_ALLOW_RAISE` and "Baseline raised: <why>" as the way to raise a ceiling.
6. API tests run only against `API_BASE`.
7. The SQL check uses `pragmati-data-test` when it exists, else parked.
8. The docs-only skip treats `evals/prompts/*.md` as code (the row of 4 Dec says only "docs only").
9. Shims `run.mjs`, `deploy-check.mjs`, `deploy-node.mjs` until `.claude/settings.json` lists the `.ts` files.
10. The `.mjs` files left, and why (`make-seed.mjs`, `make-tags.mjs`, `tests/api/*.mjs`, `seed-demo.mjs`).
11. Not in the report's list: doc-truth ceilings at 5 missing paths and 2 unbacked claims (not 0); CI pins `uv` 0.13.10 and the SQL image `pgvector/pgvector:0.8.0-pg15`.

GATE 1: FAIL (5 items)
GATE 2: FAIL (2 items)
