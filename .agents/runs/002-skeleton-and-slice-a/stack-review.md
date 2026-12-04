Agent draft.

# Stack and tooling review (part A)

Cold reviewer, 4 Dec. Commit at the start: `2a40905`, plus uncommitted work (44 to 49 changed or new files while I read; two build agents were writing in `app/` and `web/src/`). By the end `main` had moved to `42f58dd`, which committed that work. All counts are for the working tree at the time of each command. I changed no code. Numbers marked "measured" come from a command I ran. "Inferred" means I read code or docs and reasoned.

Part B (schema and core design) is in `core-schema-review.md`.

## 1. Verdict

1. **The claim is half true.** The product itself is not plain JavaScript: the UI is TypeScript with `strict` on and 0 type errors, and the back end is Python with type hints on 84% of parameters. Plain JavaScript is used for all tooling: 65 files, 4,293 lines of tests, fixtures and scripts, with no type check at all.
2. **The stack choice is defensible.** React, TypeScript, Vite, FastAPI, Python 3.11 and PostgreSQL 15 are the data-room stack. Plain `pip` with pinned versions and "ready-made packages only" is a reasoned choice for a 4 GB Raspberry Pi (`system-map.md:79`).
3. **The real blunder is that nothing enforces anything.** No linter, no formatter, no Python type checker, no CI, no pre-commit hook. The one type check that exists is run by no script. A push to `main` is live in 60 seconds with no check in between.
4. **The costliest miss is the API contract.** The shapes are written by hand in four places and checked in none. FastAPI and Pydantic were chosen for exactly this and are not used for it: 0 Pydantic models, 13 routes that take `body: dict`.
5. **It is cheap to fix now and dear later.** About half a day of agent time gives a standing gate. The contract fix is one more day. Neither needs a stack change, a rewrite, or uv inside the image.

## 2. What was measured

| Area | What exists | What is missing | Evidence (command, number) |
|---|---|---|---|
| Languages, by folder | TypeScript: `web/src` 26 files, 4,360 lines; `web/vite.config.ts` 20 lines. Python: `app/` 53 files, 5,865 lines; `evals/` 3 files, 990 lines. SQL: `db/` 15 files, 3,987 lines | Plain JS (`.mjs`, `.js`), 65 files, 4,293 lines: `fixtures/` 14 files, 1,602 lines; `tests/checks/` 28, 615; `web/scripts/` 2, 606; `tests/api/` 13, 434; `tests/ux/` 3, 412; `scripts/` 3, 302; `db/tools/` 1, 264; `evals/` 1, 58 | `git ls-files -co --exclude-standard` with `wc -l`, leaving out `node_modules` and `dist` |
| TypeScript strictness | `web/tsconfig.json`: `strict: true`, `isolatedModules`, `skipLibCheck`. `tsc` 5.9.3: **exit 0, 0 errors**, 6 seconds | `noUncheckedIndexedAccess` (would find 33 errors), `exactOptionalPropertyTypes` (17). Unused locals and parameters: 0. Missing returns, fall-through: 0 | `npx --no-install tsc --noEmit -p .` then once per extra flag |
| `any` and casts | `any`: 74, **all in `web/src/fake/server.ts`** (the fake back end for screenshots). 0 in screens, client and types. `as` casts: 30 lines; 1 `as unknown as` (`session.tsx:12`). `@ts-ignore`: 0 | The client trusts the server: `client.ts:43,62,74` return `json as T` with no check | `grep` in `web/src` |
| Front-end lint and format | Nothing | ESLint, Prettier or Biome: none installed, no config. Yet 4 `eslint-disable` comments exist (`fake/server.ts:6`, `Screened.tsx:51,234`, `kit.tsx:74`) for a linter that never runs | `web/package.json`; `ls web/node_modules/.bin` (no eslint) |
| JS tooling scripts | Run by Node with no build | No `// @ts-check`, no JSDoc types: 0 of 65 files. Under `tsc --allowJs --checkJs --strict`: 1,274 errors, 959 of them "this value has no type", 91 missing Node type files | `web/node_modules/.bin/tsc --allowJs --checkJs --noEmit --strict ...` on the 65 files |
| Python packaging | `app/requirements.txt`: 10 packages, all `==`. Image: `python:3.11.11-slim-bookworm`, `pip install --only-binary=:all:` | No `pyproject.toml`. No lock file. No hashes. Packages pulled in by others are not pinned (anyio, h11, httpcore, idna, sniffio, click, certifi, typing-extensions, annotated-types) | `Dockerfile:6-12`, `app/requirements.txt` |
| Python type hints | Parameters typed: 593 of 709 (84%). Returns typed: 246 of 363 (68%). Fully typed functions: 185 of 363 (51%); in `app/api` 13 of 80 | Hints are shallow: 154 parameters and 51 returns are bare `dict`, `list` or `Any`. Pydantic models: **0**. TypedDict: 0. Dataclasses: 2 | AST script over `app/` and `evals/` (run with `uv run --python 3.11`) |
| Python type checker | None configured | pyright 1.1.414, basic mode: **54 errors, 22 warnings** in 56 files (29 errors in `app/`, 25 in `evals/`). Mostly "may be None" on a database row | `uvx --with <the 8 pinned packages> pyright app evals --pythonversion 3.11` |
| Python lint and format | None configured. Yet `# noqa: BLE001` comments exist | ruff 0.15.15 default rules: 10 findings (7 one-letter names, 2 unused imports, 1 lambda). Wider rules: 589. `ruff format --check`: **48 of 56 files would change** | `uvx ruff check app evals --statistics`; `uvx ruff format --check app evals` |
| Tests | `tests/api/` 13 Node scripts over HTTP, 5 to 23 assertions each (untracked). `db/tests/` 6 SQL files, 1,058 lines. `tests/ux/` browser walks. `evals/e2e.py` | Python unit tests: 0 (`test_*.py`: none). Front-end tests: 0 (`*.test.*`: none; no test runner in `web/package.json`). No pytest | File inventory |
| How tests run | `node tests/checks/run.mjs`: 21 seconds, no Docker | **139 checks: 9 pass, 129 fail, 1 parked.** Only 20 checks have a script (16 AI, 4 test). The API tests and the SQL tests are not called by it | Ran it; `find tests/checks -type f` |
| CI and hooks | None | No `.github/`. `.git/hooks` holds only samples. No pre-commit config | `ls .github`; `ls .git/hooks` |
| Edge validation | Hand checks inside `app/core/ops/*.py` (`body.get(...)`, `isinstance`) | 13 routes take `body: dict`. `response_model`: 0. So FastAPI's own API document has no shapes | `grep 'body: dict' app/api`; AST count |
| SQL building | 304 of 334 `execute()` calls use a constant string | 27 build the string (12 f-strings, 15 `+`). I read 11: every value is a bound `%s`; only fixed pieces are joined. No injection found | AST script; `ruff --select S608` (19 hits) |
| Error handling | 76 `except` blocks. 9 broad, each logged and commented | 5 silent (`pass`): `app/ai/service.py:55`, `app/api/session.py:183`, `app/jobs/worker.py:40,83`, `app/mocks/server.py:173`. All look deliberate | AST script |
| Images and locks | Every image has a version tag. `web/package-lock.json` exists; the image uses `npm ci` | Tags, not digests. `db/tests/run.sh:4` names an unpinned `pgvector/pgvector:pg15` | `Dockerfile`, `deploy/*.Dockerfile`, `compose.yml` |
| Dead code | vulture at 80% confidence: 0 findings in `app/` | Not checked for `web/` | `uvx vulture app --min-confidence 80` |
| Decision notes | 001 to 009 cover Redis, files, services, metrics, links, vectors, sign-in, security items, picture differences | None says a word about lint, type checking, tests, CI or lock files. Tooling was never decided; it was skipped | `grep -rniE 'ruff|mypy|pyright|eslint|pytest|pre-commit|lock file' .agents` (0 hits outside this file) |

## 3. Findings, most severe first

Effort: S is under 1 hour of agent time, M is 1 to 4 hours, L is more.

**1. Nothing stands between an agent's edit and the live site.** No CI, no hook, and the deployer rebuilds on every push to `main` (`deploy/deployer.sh`; `system-map.md:175-176`). The check command exists but only 20 of 139 checks have a script, and none of them type-checks, lints or calls the API tests. Gate 2, item 5 ("no check that passed last round fails now") therefore guards almost nothing. Why it matters: every other finding here went unseen for this reason. Cheapest fix: one `tests/checks/health.mjs` (section 5) and a hook. Effort S.

**2. The API contract is typed four times by hand and validated nowhere.** The four copies: the prose in `.agents/docs/architecture/api.md`; the dict builders in `app/api/jobs.py`, `runs.py`, `screening.py`; `web/src/api/types.ts` (265 lines, with honest "gap" comments at lines 1, 18, 28, 40, 60); and `web/src/fake/server.ts` (517 lines, a second back end typed `any`). The tests in `tests/api/*.mjs` are a fifth. Routes take `body: dict` (`app/api/jobs.py:184,197,204`, `runs.py:70`, `screening.py:192,339,346,395,409,414,419,437`). The client casts the reply (`web/src/api/client.ts:74`). `system-map.md:105` says "Schemas are Pydantic models in `app/core/contracts.py`": that file does not exist. Why it matters: a renamed field breaks a screen at run time, on the demo, and no tool says so first. Cheapest fix: Pydantic models for the 13 request bodies and the main reply shapes, then generate the TypeScript types from FastAPI's API document. Effort M for the models, S for the generation.

**3. The TypeScript check is run by nothing.** `system-map.md:78` and `web/vite.config.ts:4` say the type check is left out of the build "and runs in the tests". No file under `tests/` or `scripts/` calls `tsc` or `typecheck` (grep: 0). It passes today only because the UI agent ran it by hand. Cheapest fix: first line of the health check. Effort S.

**4. Python has no type checker, and the checker finds 29 errors in `app/`.** Most are "the row may be None" (`app/init/run.py:135,146,172,176,208,209`, `app/core/db.py:66`) or a regex match used unchecked (`app/ai/rules.py:67,200`). I did not trace each to a live crash. Why it matters: with `dict` everywhere, hints give little; a checker is what turns hints into safety. Cheapest fix: pyright in basic mode with today's count as a ceiling that may only go down. Effort S to add, M to reach 0.

**5. No fast tests for the logic that decides a candidate's band.** `app/ai/scoring.py`, `app/ai/rules.py`, `app/ai/dates.py`, `app/core/mask.py` are plain functions with 0 unit tests. They are tested only through a full Docker stack or the evals. Why it matters: the scoring rule and the identity mask are the two things the demo's trust rests on, and a change there needs minutes and a running stack to check. Cheapest fix: pytest files run with `uv run --with-requirements app/requirements.txt --with pytest pytest`. No system Python needed. Effort M.

**6. Python packages are pinned only one level deep.** Ten direct pins, no hashes, no lock (`app/requirements.txt`). A rebuild next month can pull a different anyio or h11. The note in the file says "pin every version"; that is not yet true. Cheapest fix: keep `pip` in the image, but generate the full pinned list with hashes using uv on the dev machine and install with `--require-hashes`. This is where uv earns its place; a full move to a uv project is not needed. Effort S, plus one test build on the Pi.

**7. Suppression comments for tools that do not run.** `eslint-disable` in four places with no ESLint; `# noqa: BLE001` with no ruff (ruff reports 4 of them as unused). Why it matters: it reads as if the code is linted. It is a small fake, but the same kind as finding 9. Cheapest fix: install the linters the comments already assume. Effort S for ruff, M for ESLint with the React hooks rule.

**8. All tooling is untyped JavaScript, including the tests.** 65 files, 4,293 lines. The API tests know field names by heart and share nothing with `web/src/api/types.ts`. Is it a blunder? Partly. Scripts that Node runs with no build step are a fair prototype choice, and `fixtures/` is a one-off generator with its own repeat check. But the tests and `scripts/seed-demo.mjs` are the safety net, and a net with no types tears quietly. Cheapest fix: `// @ts-check` and JSDoc types on `tests/api/lib.mjs`, `tests/checks/lib.mjs` and `scripts/`, importing shapes from the generated API types. Leave `fixtures/` alone. Effort M.

**9. The docs claim controls that do not exist.** `system-map.md:105` (`app/core/contracts.py`, absent). `system-map.md:114` ("A lint enforces it" for module imports: no such lint found). `system-map.md:78` (type check "runs in the tests"). `system-map.md:155` (`tests/sql/`; the folder is `db/tests/`). `system-map.md:187` says `DB_PASS_JOBS` falls back to `REDIS_PASSWORD`; `compose.yml:76` falls back to `APP_SECRET_KEY`. `README.md:5` says "Status: not started". Why it matters: the two gates trust these pages. Cheapest fix: a doc-truth scan (section 5, line 8). Effort S.

**10. Password fall-backs chain secrets together.** `compose.yml:74-76`: with nothing set, the `app_login` and `jobs_login` database passwords are both `APP_SECRET_KEY`, the same value that keys link-code hashes. `init` refuses this only when `AI_MODE=real` (`app/init/run.py:226-240`). In mock mode on the public node it is allowed. Inferred from the files; I did not read `.env`, so the node may already set all three. Cheapest fix: refuse equal or default passwords always, unless a `LOCAL_DEV=1` flag is set. Effort S.

**11. `noUncheckedIndexedAccess` is off.** Turning it on finds 33 places that read an array or map entry that may be missing (13 in `Activity.tsx`, 8 in `Screened.tsx`, 8 in `AiCheck.tsx`). These are the "blank screen on odd data" bugs. Effort M. `exactOptionalPropertyTypes` (17 errors) is not worth it now.

**12. SQL is joined from strings in 27 places.** Safe today: every value I read is bound. But nothing stops the next edit from joining a value. Cheapest fix: ruff rule S608 on, each of the 19 hits marked with a one-line reason; later `psycopg.sql`. Effort S.

**13. No migrations: a schema change wipes the live demo data** (`system-map.md:171`). Stated openly and fair for a one-week prototype. The cost later is a real migration tool before the first client's data. Leave it; see part B for why this is about to matter.

**14. Small ones.** Blocking file writes inside async handlers (`app/api/jobs.py:226`, `runs.py:88`). The commit-id shell block is copied in `Dockerfile:17-24` and `deploy/proxy.Dockerfile:29-36`. `md5id` is copied in `tests/api/lib.mjs:11` and `scripts/seed-demo.mjs:15`. `scripts/link-sources.ps1:1` and `scripts/deploy-node.mjs:10` work on the owner's machine only (stated in `scripts/CLAUDE.md`, acceptable). All S.

What is sound, so it is not lost: strict TypeScript with 0 errors; bound SQL values; pinned images and direct packages; binary-only installs; hardened containers; broad `except` blocks that log and say why; a deterministic fixture generator; a check runner with its own self-tests; a real SQL test suite.

## 4. The plan

Ordered cheap-first. Steps 1 to 4 touch no file the two build agents are editing, so they can start now.

| # | Step | Role | Effort | Touches |
|---|---|---|---|---|
| 1 | Write `tests/checks/health.mjs` and `tests/checks/health-baseline.json` (section 5). Start with today's numbers as ceilings, so it passes on day one and can only tighten | Test | S | `tests/checks/` |
| 2 | Add `pyproject.toml` at the root holding only tool settings (ruff rules, pyright basic, Python 3.11). No packaging change | Infra | S | root |
| 3 | Add `.githooks/pre-commit` that runs the fast lines of the health check, and `git config core.hooksPath .githooks` in the start guide. Add a GitHub Actions file that runs the health check on every push | Infra | S | `.githooks/`, `.github/` |
| 4 | Lock Python packages with uv. Gate 3 row 4 names `uv.lock`: list the 10 packages in `pyproject.toml`, run `uv lock`, and have the `Dockerfile` install from `uv export --frozen --no-dev` with `pip install --require-hashes --only-binary=:all:`. The image keeps `pip`; nothing new runs on the Pi. One test build on the Pi | Infra | S | `pyproject.toml`, `uv.lock`, `Dockerfile` |
| 5 | Register `tests/api/run-all.mjs` and `db/tests/run.sh` as scripts of the check command. Print PARKED, not FAIL, when no stack answers | Test | S | `tests/checks/scripts/` |
| 6 | Fix ruff's 10 default findings; remove the 4 unused `noqa` | Backend | S | `app/`, `evals/` (after slice A lands) |
| 7 | Create `app/core/contracts.py`: Pydantic models for the 13 request bodies, then the main reply shapes with `response_model` | Backend | M | `app/core/`, `app/api/` |
| 8 | Generate `web/src/api/schema.d.ts` from the API document; make `types.ts` re-export from it; add the "generated file is up to date" line to the health check | UI | S | `web/src/api/` |
| 9 | pytest for scoring, rules, dates and mask, from the fixtures that already hold expected bands | AI, Backend | M | `app/**/test_*.py` or `tests/py/` |
| 10 | ESLint with the TypeScript and React hooks rules, installed in a root dev package, not in `web/package.json`, so the Pi build does not grow. Turn on `noUncheckedIndexedAccess`; fix the 33 | UI | M | `web/`, root |
| 11 | `// @ts-check` on `tests/api/`, `tests/checks/lib.mjs`, `scripts/`; shapes imported from step 8 | Test | M | `tests/`, `scripts/` |
| 12 | One commit that runs `ruff format`, when both build agents are idle; list it in `.git-blame-ignore-revs` | Backend | S | `app/`, `evals/` |
| 13 | pyright errors in `app/` to 0; then strict mode folder by folder, `app/core` first | Backend | M | `app/` |

Deliberately left as is:

- **`pip` in the image, Python 3.11, FastAPI, React 18, Vite.** They work on the Pi and match the data room. uv is used on the dev machine and in CI only.
- **`fixtures/` in plain JS.** 1,602 lines, written once, guarded by `check-determinism.mjs`. Typing it buys little.
- **The 74 `any` in `web/src/fake/server.ts`.** It is a dev-only double. Better than typing it: delete it once the real API serves every screen, because it is a second back end to keep in step.
- **No migrations, tag-pinned images, the silent `except` blocks, `evals/spike/`.** Fair for a prototype; each is named above with its later cost.
- **Renaming `.mjs` to `.ts`.** Not until every machine's Node runs TypeScript files directly. `@ts-check` gives most of the safety with no build step.

## 5. The standing code-health gate (the script behind gate 3)

While I worked, the owner added "Gate 3: production review" to `.agents/checks/gates.md` (commit `7482ca9`). Its rows say what must hold. This section gives the commands that measure them, so the gate is a script and not a reading. Rows 1 to 4 below serve gate 3 row 1 and 2; row 5 serves its rows 1, 5 and 8; row 6 its row 3; row 7 its row 4; row 9 its row 5. Rows 8 and 10 are new: gate 3 has no line for "the docs claim a check that does not exist" or "a new folder nobody checks". I propose adding both.

One command: `node tests/checks/health.mjs`. No Docker, no network after the first run, under 60 seconds. It prints one line per row below and ends `PASS` or `FAIL`.

Against gate 3 as written, today's working tree fails rows 1 (no Python type checker; 65 JS files unchecked), 2 (no ESLint, no ruff), 3 (tests not run from one command), 4 (no `uv.lock`), 5 (shapes typed by hand) and 8 (5 empty `except`, 27 joined SQL strings, 13 unchecked bodies). That is expected on the day a gate is written; the ceilings in row 5 below let it start green and tighten.

| # | Command | Pass line | Today (measured) |
|---|---|---|---|
| 1 | `npm --prefix web run typecheck` | exit 0 | pass, 0 errors |
| 2 | `uvx ruff@0.15.15 check app evals` | 0 findings | 10 |
| 3 | `uvx ruff@0.15.15 format --check app evals` | 0 files would change | 48 (switch on after plan step 12) |
| 4 | `uvx --with-requirements app/requirements.txt pyright@1.1.414 app --pythonversion 3.11 --outputjson` | error count at or under the baseline; baseline may only go down | 29 in `app/` (I ran it with each package named by `--with`; the `--with-requirements` form is untested) |
| 5 | Counts by `grep`, compared with `health-baseline.json` | none may rise: `any` outside `web/src/fake/` (0), `as` casts (30), `eslint-disable` + `noqa` + `type: ignore` + `@ts-` comments (4 + noqa count), routes with `body: dict` (13), string-built `execute()` (27), silent `except` (5) | as shown |
| 6 | Test wiring: list every `tests/api/step*.mjs`, `db/tests/*.sql`, `test_*.py`; each must be reached from the check command; each must hold at least one assertion | unwired test files: 0; tests with no assertion: 0 | 19 unwired (13 API, 6 SQL) |
| 7 | Pins: every `FROM` has a version tag; `web/package-lock.json` exists; the Python lock matches its input (`uv pip compile ... \| diff`) | unpinned: 0; lock drift: 0 | no Python lock yet |
| 8 | Doc truth: every repo path in backticks in `.agents/docs/architecture/*.md`, `.agents/GUIDE.md` and each `CLAUDE.md` exists; every sentence with "a lint enforces", "checked by" or "runs in the tests" sits beside a script path that exists | missing paths: 0; unbacked claims: 0 | at least 2 missing paths, 2 unbacked claims |
| 9 | Contract: regenerate the TypeScript API types and compare with the committed file | no difference | not possible until plan step 8 |
| 10 | Coverage map: `health-baseline.json` lists every code folder and file ending with the row that covers it, or "exempt" with a reason. A folder or ending not on the list fails | unlisted: 0 | not yet written |
| 11 | Secrets: tracked files named `.env*` other than `.env.example`: 0; no line in tracked files matches a key pattern | 0 | untested |

Where it runs:

- **The check command.** `health.mjs` is registered as reviewer checks, so `node tests/checks/run.mjs` shows it on the scoreboard, and gate 2, item 5 starts to mean something.
- **Pre-commit.** `.githooks/pre-commit` runs rows 1, 2, 5 and 11 (about 10 seconds). An agent cannot commit a type error.
- **CI.** GitHub Actions runs all rows on each push, then starts the stack and runs `tests/api/run-all.mjs` and `db/tests/run.sh`. To make it a real barrier, the deployer should follow a `live` branch that CI moves forward only when green, instead of `main`. That is a two-line change in `deploy/deployer.sh` and the cheapest way to stop a broken push going live.

How it catches the next miss, not only this one:

- **Ceilings that only go down (row 5).** No one has to foresee the next bad habit in detail; any count that rises fails, and adding a new count is one line.
- **The coverage map (row 10).** The miss here was "a whole area with no tool watching it". A new folder, a new language or a new file ending now fails until someone names what checks it or writes down why nothing does.
- **Doc truth (row 8).** The miss was also "a page said it was checked". A claim with no script behind it now fails.
- **Test wiring (row 6).** Tests that exist but never run are found by listing, not by memory.
- **A day-one list for new rounds.** Add to the brief template: lint, type check, lock file, one test, wired into the check command, before the first feature. The orchestrator checks the list at round start.

## 6. What I could not check

- **The API tests and the SQL tests.** They need a running stack or a throwaway database container. I was told not to touch the `pragmati-dev` stack, so I did not run them. The "174 SQL tests" figure is not mine.
- **`.env` and the node.** Not read. So finding 10 is about what the files allow, not what the node has.
- **Whether each pyright error is a real crash.** I read the list, not every call site.
- **Dead code and copies in `web/`.** No tool run for it. vulture covered `app/` only.
- **`web/dist` contents.** One 263 KB script, so the 1.3 MB fake data is not in the main bundle, but I do not know which mode built it.
- **Whether the lock with hashes installs on the Pi.** A package with no arm64 file would fail the build; that is the wanted behaviour, but it needs one test build.
- **`tests/ux/`.** Not run (needs a browser and a site).
- **The repo moved under me.** Counts are for the working tree at the time of each command, not exactly `2a40905`.
