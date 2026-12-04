# Report: platform (infra plus the backend core), round 002

Steps 1 to 3 of the role loop were skipped: speed mode, no outside questions this round (brief).

## Check results

**Infra 1, push to live with no manual step.** Seven pushes this round, each live with no hand step, 104 to 179 s from push (the node polls every 60 s, then builds; the web build takes 39 s on the Pi). The proxy is recreated on each deploy: about 20 s of 502. Output for c1cc53d, with `db/` and `web/` in the build:

```
waiting for c1cc53d at https://pragmati-demo.vad37.com (up to 900s)
   0s  live: 8a8d563
 147s  live: HTTP 502 ...
 178s  live: c1cc53d
      / -> 200
      /api/health -> 200
LIVE c1cc53d after 179s
exit 0
```

Live health: `{"ok":true,"commit":"c1cc53d...","db":"up","schema":"built"}`. The site serves the UI's build.

**Infra 2, memory per part on the node** (`docker stats`, c1cc53d, tables and seed loaded, idle after one thin-slice run and a reset):

| Part | Use | Limit |
|---|---|---|
| proxy | 13 MB | 64 MB |
| api (2 processes) | 162 MB | 320 MB |
| jobs | 32 MB | 512 MB |
| ai (stub) | 41 MB | 160 MB |
| db | 49 MB | 448 MB |
| metrics | 82 MB | 128 MB |
| mocks | 43 MB | 96 MB |
| init | exits after its run | 128 MB |
| tunnel | 34 MB | 64 MB |
| deployer | 57 MB | 384 MB |
| **Sum** | **513 MB** | **2,304 MB** (2,176 running plus init) |

Node: 4,049 MB in all, about 2,100 MB available with this stack and the clinic stack running. The builder (768 MB) runs only during a deploy. Pass: every part under its limit, limits under 4 GB. Use was measured idle; a 1,000-CV run is not measured yet.

**Infra 5, reset.** Locally: `docker compose -p pragmati-dev run --rm init reset` took 4 s: tables rebuilt, seed loaded, spool cleared, mocks reset, one `reset.done` event per client, AI spend kept (11 ledger rows, $0.007364 before and after). On the node (over Windows `ssh.exe`): `docker compose --env-file .env -f deploy/compose.yml -p pragmati run --rm init reset` took 26 s; CVs 0 after it (the live test run was wiped), spend $0.007364 before and after, 2 `reset.done` events, `/api/health` 200 throughout.

**Infra 6, no secret in git.** Tracked env files: `.env.example` only. `.env` and `.env.cloudflare` are ignored (`.gitignore` lines 4 and 5). Pattern scan over every tracked file (Anthropic key, GitHub token, private key, tunnel token): 0 hits. No `docker compose config` output was printed anywhere: it holds the node's secrets.

**Infra 3 and 4** (failed deploy keeps the old version; one-command rollback): not run this round. By design a failed `init` exits 1, and the parts that wait on it are not replaced (`compose.yml`).

**Images for arm64.** `docker manifest inspect`: `python:3.11.11-slim-bookworm`, `pgvector/pgvector:0.8.0-pg15`, `prom/prometheus:v3.5.0`, `node:22.12.0-bookworm-slim`, `caddy:2.11.9-alpine`, `cloudflare/cloudflared:2026.11.2` all list `arm64`. Python packages: `pip download --only-binary=:all: --platform manylinux2014_aarch64` found ready-made wheels for every pinned package (psycopg-binary, pydantic-core, pymupdf among them). The image installs with `--only-binary=:all:`. No way out from `system-map.md` section 3 was needed.

**Done-when, clean clone.** `docker compose -p pragmati-dev up --build -d` with an empty env file answers `http://localhost:8080/api/health`:
`{"ok":true,"commit":"...","db":"up","schema":"built"}` (with the data owner's `db/` present) and `"schema":"missing"` without it.

**API check 2 (accept within 250 ms), thin slice.** Locally: three uploads into one run (one PDF, a ZIP of 20 bank CVs, the same PDF again): `accept_ms` 11, 8 and 9. 22 run items: 20 read (17 PDF, 3 Word), 2 skipped as the same file. 1,393 lines stored, email and phone found on 20 of 20 people. On the live site (8a8d563): a PDF and the same ZIP: `accept_ms` 205 (first request, cold) and 26; 21 items, 20 read, 1 skipped, run at stage `read` within 25 s. The cold first upload is close to the 250 ms line: watch it.

## Checks I shifted

- Infra 2: "the whole deployment stays within 3 GB" became "every part under its limit, running limits at 4 GB or less, measured with `docker stats`", because `DONE.md` line 58 (owner, 4 Dec) sets 4 GB.
- Infra 1 and 5 now name the exact command; meaning unchanged.

## What changed

- `compose.yml` (new): db, init, api, jobs, ai, mocks, metrics, proxy; limits of `system-map.md`; hardening of `docs/deploy.md`; local-only defaults, `AI_MODE=mock`; port `127.0.0.1:8080`.
- `deploy/compose.yml`: includes the root file with `deploy/compose.node.yml` on top; keeps the tunnel and the deployer unchanged. The owner's uncommitted budget comment is folded in.
- `deploy/compose.node.yml` (new): no port on the node, `PUBLIC_HOST` required.
- `deploy/proxy.Dockerfile`, its ignore file, `deploy/placeholder.html`: builds `web/` with Node 22 and a 512 MB heap when present, else serves the placeholder; keeps `/deploy-version`.
- `deploy/Caddyfile`: `/api/*` to api, `GET /mock/messages` to mocks, the front end with an app fallback; localhost added for the local start.
- `Dockerfile`, `.dockerignore` (new): the back-end image; wheels only; copies `db/`, `evals/`, `fixtures/seed/` when present.
- `app/` (new): `core` (settings, database transactions as a role with facts, queue, metrics), `api` (health, sessions, runs, upload intake, 501 skeleton), `jobs` (loop, `noop`, `unpack`, `read`, child-process reader), `mocks` (sign-in, HR positions, message box per browser session, fail switches, reset), `init` (build, ledger, reset), `ai` (stub).
- `metrics/prometheus.yml` (new): scrapes api, jobs, ai, mocks; 48 hours kept.
- `.env.example`: `DB_PASS_APP`, `DB_PASS_JOBS`, `DB_PASS_AI`, `AI_MODE`, the four mock switches.
- `.agents/checks/infra.md`, `.agents/checks/api.md`: brought up to date, "Watch for" filled.

## Decisions I made

Also added to `.agents/decisions.md`.

- One compose file for laptop and node, through `include`: the node and a clean clone run the same stack; `deployer.sh` unchanged. Undo: copy the services back into `deploy/compose.yml`.
- `init` rebuilds when the hash of all `db/` files changes (schema, keep, seed), all in one `psql` transaction: a broken file leaves the old tables and fails the deploy. Undo: `build_hash` in `app/init/run.py`.
- Before any rebuild, `init` unties `keep.ai_calls` and `keep.golden_pairs` from people (person, CV, request text set to null), so `keep.sql` can add its foreign keys again. Spend is never touched; `reset --all` also deletes stored replies and the golden set.
- `keep.sql` also runs at every start (data report, step 4). After the ledger load, `keep.budget.spent_usd` is set to the greater of itself and the sum of paid usage, so it is safe at every start and caught up the node.
- Not-built routes answer 501 `not_built` from one list. Undo: delete the skeleton router.
- `reset` is also reachable as `run --rm init reset` (the run replaces the command).
- Mock sign-in users are `fixtures/seed/users.json`; a user's code is its `id`, the same codes as `db/seed`.

## Pushback

- Clash: infra check 2 and the live site against `db/keep.sql` "made only if missing". I need: a change to a `keep` table to reach a database that already has it. Locally, `schema.sql` began updating `keep.eval_results.person_id`, a column the existing table did not have; init failed and left the old tables. The other side needs: `keep` never dropped (spend kept, `tables.md`). I would accept: `keep.sql` adds missing columns with `ALTER TABLE ... ADD COLUMN IF NOT EXISTS`, or the data owner says a `keep` change may drop the stored replies but never `ai_usage` and `budget`. Breaks if I lose: the first deploy after any `keep` column change fails on the node until someone drops `keep` by hand. Meanwhile I did: dropped `keep` in my own local database only.

## Needs from other roles

- Data: the `keep` column point above. `db/` is live since 7ad1316 and builds clean on the node.
- Data or test data: no Silico recruiter sees a confirmed job in the seed (pod and pay rank filters), so a Silico upload run cannot start. Carbon Bank works (`u_cb_recruiter_khanh`).
- Backend (wave 2), entry points:
  - A route: a module in `app/api/` with an `APIRouter`, included in `server.py` above the skeleton; delete its line in `skeleton.py`. `Depends(session.current)` gives the caller's facts; `session.user_tx(facts)` opens a transaction as `r_user` with them. Errors: raise `ApiError(status, code, message)`.
  - A work kind: a function in a module of `app/jobs/`, added to `KINDS` (see `intake.py`). Add work with `queue.add(cur, kind, key, payload, run_id)` inside a transaction that has `app.client_id`. Raise `WorkFailed(code)` for a final, plain failure.
  - Mock message box: `session.box_of(request)` gives the caller's box; post `{box, to, kind, body}` to `{MOCKS_URL}/mock/messages`.
- AI: `app/ai/service.py` is a stub with the contract in its docstring: login `ai_login` (`DB_PASS_AI`), role `r_ai`, `AI_MODE`, `ANTHROPIC_API_KEY`, `AI_BUDGET_USD`, `AI_BUDGET_WARN_USD`, `AI_LEDGER_DIR=/data/ai` (volume), metrics on port 9102. A FastAPI `router` in `app/ai/mock.py` is mounted by `mocks` when it exists. The ledger is loaded as spent by `init` (`origin = evals_ledger`).
- UI: the proxy builds `web/` on the node (`npm ci`, `npm run build`, 512 MB heap): 39 s on the Pi. `/api/session/users`, `POST /api/session` (sets `sid` and `box`), `GET`/`DELETE /api/session`, and the run routes are real; every other route answers 501 `not_built`.

How to run one part: `docker compose -p pragmati-dev up -d --build <part>` (api, jobs, ai, mocks, init, db, metrics, proxy). Logs: `docker compose -p pragmati-dev logs -f <part>`. Reset: `docker compose -p pragmati-dev run --rm init reset [--all]` locally; on the node `docker compose --env-file .env -f deploy/compose.yml -p pragmati run --rm init reset` over Windows `ssh.exe`. A local `.env` is read by compose by itself; pass `--env-file` an empty file to test a clean clone.

Architecture report, "Change list for backend": done 1 (jobs login `jobs_login` with `DB_PASS_JOBS`, init sets three passwords, `AI_MODE=real` refuses equal or local-only passwords; the `keep` foreign keys are re-added by `keep.sql` after each rebuild, init unties them first), 4 (`box` cookie and one box per id in mocks), 7 (no access log, no query, body or cookie logged: uvicorn runs at warning level), and part of 2 (files opened only in a child process with an empty environment, 256 MB, 20 s; a Word part read to 20 MB at most). Item 3's `link_send` kind was never built. Not done: 3, 5, 6, 8 to 18, and the rest of 9 (`stop` route, sweep, `storage_full`; `X-File-Name` does go to `run_uploads.file_name` and is copied to `cvs.file_name`, then set to null).

## What is stubbed or missing

- After `read`: duplicate people by email or phone, `mask`, the AI, scoring. The run stops at stage `read`.
- `ai` is a stub. The AI mock route is not mounted until the AI owner writes it.
- Run `ai_calls` and `cost_usd` are 0 until `keep.ai_usage` is summed per run.
- The sweep (closing idle runs, clearing the spool) is not built. The spool file is deleted after `unpack`.

## For the owner's inbox

- Nothing needs the owner. The node's `.env` has no `DB_PASS_APP`, `DB_PASS_JOBS` or `DB_PASS_AI`: they fall back to `APP_SECRET_KEY` and `REDIS_PASSWORD`, so `app_login` and `jobs_login` share a password. Default: keep the fallback while `AI_MODE=mock`. Before any real AI run, add the three lines to the node's `.env` from the hub (init refuses real mode until they differ).
