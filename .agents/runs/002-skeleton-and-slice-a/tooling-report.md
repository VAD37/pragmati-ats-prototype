# Report: tooling (infra and test), round 002 wave 3

Brief: `tooling-brief.md`. Plan source: `stack-review.md` sections 3 to 5, `core-schema-review.md` sections 4 to 7. Commits: `4eecf9f` (phase 1), `19dcd63` (row 9 fix), `6363ec1` and `e4fd074` (phase 2), plus this report's commit.

## Check results

Code health on a clean checkout of `e4fd074` (a fresh `git worktree`, `npm ci` folders linked, `uv sync --frozen`), `node tests/checks/health.ts`, 15 s:

```
 1 web types (tsc strict over web/): web.types 0 PASS
 2 script types (root tsconfig.json): types.ts-files 0; types.tests/checks 0; types.tests/api 115; types.tests/ux 101; types.scripts 31; types.db/tools 95; types.fixtures 496; types.evals 18; types.web/scripts 166 PASS
 3 ruff check app evals: py.ruff 10 PASS
 4 ruff format --check app evals: py.format-files 48 PASS
 5 pyright basic (app, evals): py.pyright.app 29; py.pyright.evals 25 PASS
 6 counts: any, casts, suppressions, dict bodies, built SQL, silent except: ts.any 0; ts.as-casts 54 (ceiling then 55; lowered to 54 in the report commit); suppressions 24; py.body-dict 27; py.silent-except 5; js.empty-catch 0; py.sql-built 19 PASS
 7 test wiring: tests.unwired 0 PASS
 8 pins and locks: pins.problems 0 PASS
 9 doc truth: docs.missing-paths 5; docs.unbacked-claims 2 PASS
10 coverage map: coverage.unlisted 0; coverage.bad-entries 0 PASS
11 secrets: secrets.hits 0 PASS
12 general core (client names 0, pilot words not above today): core.client-names 0; core.pilot-words.app 38; core.pilot-words.schema 36; core.pilot-words.web 30 PASS
13 shared core share of app/: core.shared-pct 98.8 (floor 80; 59 of 4970 lines in app/modules/) PASS
14 baseline only tightens: no ceiling raised since HEAD PASS
PASS 14 rows
```

The hook refuses the three deliberate bad changes (made in a scratch worktree, `git add`, `git commit`; HEAD stayed at `4eecf9f` each time):

```
== type error in a script (tests/checks/probe-type.ts: const n: number = 'not a number')
 2 script types (root tsconfig.json): types.ts-files 1 > 0; ...
FAIL 1 of 5 rows: 2
pre-commit: refused. Fix the FAIL rows above (ceilings: tests/checks/health-baseline.json; how: tests/checks/CLAUDE.md).
== one more any (tests/checks/probe-any.ts: export const v: any = 1)
 6 counts: ...: ts.any 1 > 0; ts.as-casts 55; ...
FAIL 1 of 5 rows: 6
pre-commit: refused. ...
== client name in app/core (app/core/probe_client.py: RULE = "carbon bank only")
12 general core (...): core.client-names 1 > 0; core.pilot-words.app 39 > 38; ... (client names in app/core/probe_client.py ...)
FAIL 1 of 7 rows: 12
pre-commit: refused. ...
```

CI (`gh run list --limit 3`):

```
completed  success  Tooling phase 2: remove the old .mjs check scripts (now .ts)   ci  main  push  47295089368  1m1s
completed  success  Code health row 9: paths git ignores by design ...             ci  main  push  47293828511  54s
completed  failure  Tooling phase 1: code-health command, pre-commit hook, ...     ci  main  push  47293489206  46s
```

Run https://github.com/VAD37/pragmati-ats-prototype/actions/runs/47295089368: jobs health, sql, image, live all success. Its SQL job: `SQL: 180 pass, 0 other fails`, with the notice "7 third-client checks fail (expected until the general-core schema pass)". `live` now points at `e4fd074`. The first run failed only row 9 (18 missing doc paths on a clean checkout against 5 here: paths git ignores, like `sources/`); fixed in `19dcd63`.

Live site on the image built from the hashed lock (`node scripts/deploy-check.mjs --path /api/health`, phase 1 commit):

```
 466s  live: 4eecf9f
      / -> 200
      /api/health -> 200
LIVE 4eecf9f after 467s
```

Check command, `node tests/checks/run.mjs` (now a shim to `run.ts`):

- Before (start of this pass): `Totals: 142 checks, 8 pass, 133 fail, 1 parked`; stage 1 exit lines true 4 of 9.
- After: `Totals: 147 checks, 10 pass, 134 fail, 3 parked`; stage 1 exit lines true 5 of 9. Every check that passed before still passes. New passes: infra 6 (secret scan), test 7, stage 1 line 7. New rows: infra 7 (parked until the node follows `live`), test 9 to 12.
- Test 9 (health) and test 10 (SQL) passed in my run at `4eecf9f` (147 checks, 11 pass) and fail in the last run only because of the core agent's uncommitted work in the shared working tree: `db/tools/make-seed.mjs` is at 126 checker errors (ceiling 95) and `db/seed/020_users.sql` names a column the half-edited schema lacks. On the clean checkout both pass (above, and CI).

| Check | Result |
|---|---|
| infra 6: no secret in git | pass |
| infra 7: nothing unchecked reaches the site | parked (node still follows `main`) |
| test 9: code health | pass on the clean checkout and in CI; fail in the shared tree while the core agent edits `make-seed.mjs` |
| test 10: SQL tests | pass in CI (180, 0 other fails); fail in the shared tree while the schema is half edited; parked with no `pragmati-data-test` container |
| test 11: API tests | parked: no `API_BASE` named (no CI job starts the stack yet) |
| test 12: third-client test | fail, by design: 7 of 14 fail; first: `units_kind_check` refuses kind `hospital` |

Third-client test (`db/tests/50_third_client.sql`, local throwaway container, `sh db/tests/run.sh pragmati-tooling-test`): client row, settings, grade ladder, users and every isolation line pass. Fails: unit kinds `hospital`/`department` (check constraint on `units.kind`), no `units.parent_id`, user to unit links and the job (both follow from the units), reviewer role `department_head` (check constraint on `reviewers.role`), no general column for the job's outside id (`hr_position_id` only), the recruiter's own job count. Exactly the five places of `core-schema-review.md` section 4.

## Checks I shifted

- infra 6 now names its measure: row 11 of `health.ts`. Script `scripts/infra/6.ts`.
- infra 7 added: CI moves `live` only when all pass; parked until the node follows `live`.
- test 9 to 12 added: code health, SQL tests, API tests, third-client test. Scripts in `scripts/test/`.
- `tests/checks/guards.json`: entries for infra 7 and test 9 to 12 ("none"; the rows also say `Guards: none.`).

## What changed

- `tests/checks/health.ts`, `health-baseline.json`: the command, 14 rows, ceilings at today's counts, coverage map. `--fast --staged` is the hook; `--tighten` lowers ceilings; `--only` picks rows.
- `.githooks/pre-commit`: runs `health.ts --fast --staged`; in that mode it reads the index (what is committed), not the working tree.
- `.github/workflows/ci.yml`: health, sql (throwaway `pgvector/pgvector:0.8.0-pg15`), image (both Dockerfiles), live (fast-forward only).
- `package.json`, `package-lock.json`, `tsconfig.json`, `.nvmrc` (23.11.1, `engines >=23.6.0`), `npm run setup`.
- `pyproject.toml`, `uv.lock`, `requirements.lock.txt`; `Dockerfile` installs the hashed list; `.dockerignore` lets it in.
- `deploy/deployer.sh`: `DEPLOY_BRANCH` default `main`; skips the build when every changed path is docs; `--docs-only-test` dry run. `scripts/deploy-check.ts` accepts that lag. `deploy/CLAUDE.md` says both, and the flip command.
- `db/tests/50_third_client.sql`.
- Phase 2: `tests/checks/run.ts`, `lib.ts`, `stages/*.ts`, `scripts/ai/*.ts`, `scripts/test/*.ts`, `scripts/deploy-check.ts`, `scripts/deploy-node.ts` (0 checker errors). `run.mjs`, `deploy-check.mjs`, `deploy-node.mjs` are one-line shims. Paths fixed in `.agents/GUIDE.md`, `system-map.md`, the index `CLAUDE.md` files, `checks/infra.md`, `checks/test.md`. `GUIDE.md` section 5 has the one setup line.

## Decisions I made

- **Ceilings per folder, not one number.** `types.<folder>` and `types.ts-files` (0): a converted file must be clean, and a folder's count can only fall. Undo: merge the keys in `health-baseline.json`.
- **pyright from npm (root `package.json`), ruff from the uv dev group.** Both locked; pyright needs no download at run time. Undo: move pyright to the uv group.
- **`requirements.lock.txt` at the root, committed**, not built in a stage: nothing new runs on the Pi. `app/requirements.txt` stays as the fallback; row 8 keeps both in step. Undo: point the Dockerfile back at `app/requirements.txt`.
- **arm64 proof without QEMU:** `pip download --platform manylinux2014_aarch64 --require-hashes` resolved all 19 wheels; then the Pi built the image from the lock (`4eecf9f` live). amd64 built locally and in CI.
- **The hook judges only what a commit touches** (rows skip with no staged file in scope; content rows read the index). Two agents share one working tree; the orchestrator asked for this. Undo: drop `--staged` in the hook.
- **API tests run only against `API_BASE`.** They write jobs and uploads; the dev stack is the build agents'. No CI job starts the stack yet. Undo: default `API_BASE` in `scripts/test/11.ts`.
- **SQL check uses `pragmati-data-test` when it runs** (throwaway by `db/CLAUDE.md`), else parked. My own runs used `pragmati-tooling-test` (removed after).
- **Docs-only skip keeps `evals/prompts/*.md` as code**: the image reads those prompts.
- **Shims for `run.mjs`, `deploy-check.mjs`, `deploy-node.mjs`:** `.claude/settings.json` (not mine to edit) and `gates.md` name the `.mjs` commands. Undo: delete the shims after the permission list names the `.ts` files.
- **Left `.mjs`:** `db/tools/make-seed.mjs` (the core agent was editing it: I renamed it and put it back), `evals/tags/make-tags.mjs` (it writes its own path into generated files owned by others), `tests/api/*.mjs` and `scripts/seed-demo.mjs` (core agent next, per the orchestrator).
- Decisions are logged here only: `.agents/decisions.md` was staged by another agent during my commits.

## Pushback

- Clash: my check test 9 against the core agent's open work. `make-seed.mjs` is at 126 checker errors against a ceiling of 95. Their commit will be refused by row 2 unless the new lines are typed (JSDoc) or the file becomes `.ts`. I need: no ceiling raised (owner, feedback 11). I would accept: a commit that says "Baseline raised: <why>". Meanwhile I did nothing to their file.

## Needs from other roles

- Core agent: type the new lines in `make-seed.mjs` (row 2), then convert it and `seed-demo.mjs`, `tests/api/*.mjs` to `.ts`.
- Backend: ruff 10, pyright 29 in `app/`, 27 `body: dict` (stack review plan steps 6, 7, 13). AI owner: pyright 25 in `evals/`, `make-tags.mjs` to `.ts`.
- UI: as-casts 54 (ceiling now 54), pilot words in `web/src` 30.

## For the owner's inbox

- Flip the node to deploy only what CI passed. Default: not flipped (two build agents verify on the live site). Command (Windows `ssh.exe`):
  `ssh rpi5 "cd ~/pragmati-ats-prototype && (grep -q '^DEPLOY_BRANCH=' .env && sed -i 's/^DEPLOY_BRANCH=.*/DEPLOY_BRANCH=live/' .env || echo DEPLOY_BRANCH=live >> .env) && docker compose --env-file .env -f deploy/compose.yml -p pragmati up -d deployer"`
- Add `node scripts/deploy-check.ts *`, `node scripts/deploy-node.ts *`, `node tests/checks/run.ts *` to `.claude/settings.json`, then delete the three shims. Default: shims stay.
