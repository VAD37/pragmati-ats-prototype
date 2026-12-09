Agent draft.

# System map

Round 001, 4 Dec. Every part, what it talks to, which parts are mocks, the memory limit of each, the folders, and the commands. Infra builds the compose files from this page. Nothing here is measured: every memory number is planned until the node shows it.

Changed in round 002 after the security owner's paper attack: `jobs` has its own database login and talks to no mock, `api` posts the mock messages, `link_send` is no longer a kind of work, the logs hold no query and no row, and a module gets named calls only. Listed in `d995f05:.agents/runs/002-skeleton-and-slice-a/architecture-report.md`.

## 1. The stack

| Layer | Choice | Same as the data room? |
|---|---|---|
| Front end | React 18, TypeScript, built by Vite to static files, served by the proxy | Yes |
| Back end | Python 3.11, FastAPI. One codebase, one image, started four ways: `api`, `jobs`, `ai`, `mocks` | Stack yes. Split differs: decision 003 |
| Database | PostgreSQL 15, the `pgvector/pgvector:pg15` image, so embeddings stay possible | Yes. No vectors used at the start: decision 006 |
| Queue, reuse store, budget | Tables in PostgreSQL. No Redis | No: decision 001 |
| CV files | Bytes in PostgreSQL, tied to the person | No: decision 002 |
| Metrics | Prometheus alone. The operations page is our own screen | No: decision 004 |
| Guest access | A short link plus a password | No: decision 005 |
| Sign-in | A mock, with our own sessions | No: decision 007 |
| Reading files | PyMuPDF for PDF. Python's own ZIP and XML readers for Word | Yes |

Decision notes: [../decisions/](../decisions/CLAUDE.md).

## 2. Parts

```
browser -> Cloudflare -> tunnel -> proxy -> static front end
                                         -> /api/*   -> api  -> db
                                         -> /mock/messages -> mocks
                             api  -> mocks (sign-in, HR, messages)
                             jobs -> db, spool
                             ai   -> db, AI provider (real) or mocks (AI mock)
                             metrics -> api, jobs, ai, mocks (scrapes counters)
                             api  -> metrics (reads counters for the operations page)
deployer -> GitHub, Docker
```

| Part | What it does | Talks to | Mock? | Limit, MB | Network | AI key |
|---|---|---|---|---|---|---|
| tunnel | Cloudflare tunnel. Exists | Cloudflare, proxy | no | 64 | edge | no |
| proxy | Caddy. Serves the built front end and `/deploy-version`. Passes `/api/*` to `api` and `GET /mock/messages` to `mocks`, with the caller's cookies. Logs the path without the query, and no header. Passes `CF-Connecting-IP` on only from the tunnel. Exists | api, mocks | no | 64 | edge, internal | no |
| deployer | Pulls `main` and redeploys. Exists | GitHub, Docker | no | 128 | deploy | no |
| api | FastAPI, 2 processes. Sessions, every screen's data, upload intake to the spool, guest pages, the two mock messages of a new link, client modules. Never opens a file. Never calls the AI. Logs the path without the query | db, mocks (sign-in, HR, messages), metrics, spool | no | 448 | internal | no |
| jobs | Background work, 1 parent and 2 child processes. Unpacks, reads files, finds duplicates, hides identity, scores in code, closes idle runs. Its own login, `jobs_login`, which can become `r_jobs` only. A file is opened only in a child: bytes in and lines out through pipes, no database password and no secret in the child's environment, 256 MB at most, 20 seconds | db, spool | no | 512 | internal | no |
| ai | The only part that calls the AI. Up to 8 calls at once. Builds each request from masked text. Holds the budget guard and the spend file | db, AI provider or mocks | no | 160 | internal, egress | yes |
| db | PostgreSQL 15. Every table, the queue, the files. Started with `log_error_verbosity=terse`, `log_min_error_statement=panic`, `log_statement=none`, `log_min_duration_statement=-1`, so its log never holds a row or a statement | none | no | 448 | internal | no |
| metrics | Prometheus, 48 hours kept | api, jobs, ai, mocks | no | 192 | internal | no |
| mocks | Sign-in, HR positions, message boxes (one per browser session), AI mock. Each with a fail switch ([mocks.md](mocks.md)) | none | yes | 96 | internal | no |
| init | Runs once at each start, then exits. Builds the tables if the schema file changed, loads the seed, loads the evaluation ledger as spent. Also runs the reset | db, mocks | no | 128, only while it runs | internal | no |
| **Running parts** | | | | **2,112** | | |
| Open slot | A small local embedding model inside `jobs`. Not planned: the AI contract starts with tags alone. Spare if never used | | | 384 | | |
| **Running, at most** | | | | **2,304** | | |
| Build container | Only while a deploy builds. Extra to the running stack (orchestrator, 4 Dec) | | | 768 | | |

The running stack is at most 2,304 MB, inside the owner's 3 GB. With a build running it is 3,072 MB.

Not a running part: the front end (static files), the queue and the reuse store (tables).

Rules kept from `docs/deploy.md` for every part: no open port, all capabilities dropped, read-only file system, no new privileges, pinned image, memory limit equal to the swap limit. PostgreSQL runs as its own user with a volume and a temp mount. Only `ai` and the tunnel reach the internet. In mock mode `ai` needs no way out.

Volumes: `db-data` (db), `spool` (api writes, jobs reads and deletes), `ai-ledger` (ai, the spend file), `prom-data` (metrics), and the two that exist (`caddy-data`, `deployer-home`).

## 3. The node, and what might not fit

The node is a Raspberry Pi 5, with a Raspberry Pi 4 as a second test node (owner, 4 Dec). Both are arm64. Builds run on the node, capped at 768 MB (`deploy/deployer.sh`).

| Fact | Value | Source |
|---|---|---|
| Pi 5 memory | 4 GB in all, about 2 GB free | Measured, `d995f05:.agents/decisions.md`, 4 Dec |
| Pi 4 memory | Unknown. Sold with 1 to 8 GB | None |
| Disk on either node | Unknown | None. Infra reads it |
| Expected use of the running parts | 1.0 to 1.4 GB | A guess. Measured at stage 2 |

| Part that might not fit | Risk | Way out |
|---|---|---|
| The whole stack on the Pi 5 | Limits of 1,920 MB sit just under the 2 GB free. A build adds up to 768 MB on top | Limits are ceilings, not use. Infra measures at stage 2 and lowers them. First cuts: `jobs` to 384, `db` to 320, `metrics` to 96. Last resort: stop `jobs` while a build runs |
| Front-end build under 768 MB | Vite and the TypeScript check can pass it, and it shares the builder with the Python image | Cap Node at 512 MB (`NODE_OPTIONS=--max-old-space-size=512`). No type check in the image build: it runs in the tests. Build the images one at a time. If it still fails: build on the dev machine and commit `web/dist/`, so the node only copies files |
| Python packages with no arm64 build | A package with no ready-made arm64 file compiles on the node, slowly, and can pass 768 MB | Install with "binary only", so the build fails at once and plainly instead of compiling. Pin versions. Use Python's own library where it does the job: scrypt for the password hash, `zipfile` and XML for Word |
| PyMuPDF | Ships arm64 files; not checked on this node | A plain-Python PDF reader (`pypdf`). Slower, weaker on two columns. The extractor sits behind one function |
| `pgvector/pgvector:pg15` | Believed to ship arm64; not checked on this node | `postgres:15`. Nothing uses vectors at the start |
| Prometheus | Ships arm64. 128 MB is tight with many labels | Labels stay few (section 6). Drop to 24 hours kept |
| Local embedding model | Would need an arm64 runtime and 0.2 to 0.6 GB (AI contract, section 9) | Not built unless tags alone miss the 60% line |
| Files in PostgreSQL on a Pi's disk | 1,000 CVs is 0.2 to 1 GB of rows; slow on an SD card | Two functions, put and get, move to a folder (decision 002) |

Infra checks every image with `docker manifest inspect` for `linux/arm64` before the first push.

## 4. How a run moves

Each CV is its own unit of work: one row in `work`, one transaction. A run of 1,000 never sits in one request. A stopped worker loses nothing: its row's lock runs out and another worker takes it. Runs take turns: a worker takes the next row from the run that has the fewest rows being worked on, so a run of 5 is not held up behind a run of 1,500. A recruiter can stop a run, which drops its waiting rows. The same paid call is never made twice, because the reply is stored under its call key first.

| Stage on screen | Work kind | Part | What it does | Hand-off checked against |
|---|---|---|---|---|
| received | `unpack` | jobs | Takes one spooled upload. Opens a ZIP safely. Tells each file's type by content. Hashes it. Same file, same client: skipped, no further work. Past the client's stored total: refused, `storage_full`. New file: a person, a CV with its file name, the stored bytes. Then empties `run_uploads.file_name` | `ReceivedFile`: kind, size, hash, run, number |
| read | `read` | jobs | Reads every page into lines. Marks pages with no text. Finds email and phone, and joins the CV to a person who already has them | `ReadText`: pages with a status, lines with ids. Pages read plus pages flagged equals pages in the file |
| identity hidden | `mask` | jobs | Finds identity details, writes the masked lines, marks instruction lines as held back, scans them, stores counts by kind. No name found: `scan_ok` false, the CV stops with `no_name_found` until the recruiter types the name | `MaskedText`: same line ids as the read text, `scan_ok`, counts |
| (inside screened) | `ai_read` | ai | One read call per new CV, or a stored reply. Stores roles, facts, the card | `Profile`: the read schema of the AI contract. Line ids must exist |
| screened | `score` | jobs | Works out each criterion's result and the band from stored facts. Open criteria go to `ai_judge`, then back here | `Verdicts`: one result per confirmed criterion, a band or "not checked" |
| (inside screened) | `ai_judge` | ai | One judge call per CV for its open criteria. Stores the answers as facts | `JudgeReply`: the judge schema |
| done | none | jobs | Marks the item and, when all items are done, the run | none |
| Other work | `ai_draft` (ai), `job_file` (jobs), `sweep` (jobs) | | Drafts criteria. Reads an uploaded job file and cleans its text. Closes a run 10 minutes after its last upload or 30 minutes after it opened, and clears the spool. No work row ever carries a link code, a password or a file name: `api` sends a link's two mock messages itself | The draft schema; `ReadText` |

A failed check stops that one CV with a plain message and a fail code. The rest of the run goes on. Three tries, then failed.

Schemas are Pydantic models in `app/core/contracts.py`. The three AI schemas are the ones in `evals/spike/spike.py`.

## 5. Client modules

| Thing | Where |
|---|---|
| Module code | `app/modules/<name>/`. Which module serves a client: `clients.module` |
| What a module may do | `on_event(name, event, core)`: runs in the same transaction as the event, inside a savepoint, as `r_module` for its own client. `check(name, payload, core)`: returns plain messages that stop an action. Handlers run in `api` only; an event written by `jobs` or `ai` calls no handler |
| What `core` is | An object with seven named calls and nothing else, none named for a client: `setting`, `job`, `restrict_person`, `data_get`, `data_put`, `outside`, `levels` (`app/core/module_api.py`). It holds no database session, no connection and no way to run SQL |
| Outside systems | They belong to the module. The client's setting `connectors` (`{name: {base, path, label}}`) says how to reach one; `core.outside(name, path)` does the GET; only the module knows what to ask and what the answer means. The core has no route or call named for an outside system: `GET /api/job-refs` asks the module (`job_refs(core)`), and a client with no module or no connector gets an empty list |
| What it may import | `app/core/module_api.py` only. A lint enforces it |
| Its own data | `module_data` |
| If it fails | The savepoint rolls back, one `module.failed` event is stored, the core action still commits |
| Silico | On `review.confirmed`: keeps each accepted person to the job's unit (`core.restrict_person`, event `person.restricted`) |
| Carbon Bank | `check("job.make")` and `check("job.confirm")`: the job's `external_ref` must be a position its HR system (connector `job_refs`) knows and still budgets; it takes the pay band from that position's grade. `job_refs()`: the budgeted positions |

Differences that are only a value are rows in `settings`, not module code: link levels, what each level hides, the name of the next stage, the idle time of a session, the words for its units (`unit_kinds`) and reviewer roles (`reviewer_roles`), the job reference (`job_ref`), its outside systems (`connectors`), the one user on the sign-in page (`sign_in_user`). A third client (`fixtures/seed/third_client.json`) runs steps 1, 2, 5 and 9 with rows and settings only: `tests/api/plain-client.mjs`, `db/tests/50_third_client.sql`.

## 6. Views, and the one source of each

No view keeps a copy of its own.

| View | Reads |
|---|---|
| Activity log (P1) | `events` |
| Runs page and run inbox (step 2, `DONE@d995f05` line 52) | `runs`, with counts from `run_items` and cost from `keep.ai_usage` |
| Operations page (P2) | Prometheus counters that `api`, `jobs`, `ai` and `mocks` keep as they work, read through `api` for the caller's client code only |
| Cost panel (step 6) | `keep.ai_usage`, `keep.budget` |
| AI check page (step 8) | `keep.eval_runs`, `keep.golden_pairs` |
| Home page (step 18) | Counts over `cvs`, `jobs`, `runs`, `links`, `link_answers` |
| Numbers panel (P3) | `events` and `keep.ai_usage` |
| "Waiting" and "Needs you" (steps 13, 16) | `links`, `link_answers` |

Counters carry these labels only: part, run, stage, client code, outcome. Memory is each part's own reading of its memory use and limit; `db`, `proxy` and `tunnel` do not report theirs, and the page says "not measured" for them. A part that restarts in the middle of a run starts its counters again, so the page can differ from the events for that run; the runs page stays right.

## 7. Folders, and who builds in each

| Folder | Holds | Built by |
|---|---|---|
| `db/` | `schema.sql`, `keep.sql`, `seed/` (clients, users, units, settings, skill tags) | Data |
| `app/core/` | Database session and roles, events, queue, budget, contracts, module interface | Backend, from this folder's contracts |
| `app/api/` | Routes ([api.md](api.md)) | Backend |
| `app/jobs/` | The work kinds of section 4, the extractor, the masker | Backend |
| `app/ai/` | The three calls, the scoring rule, the budget guard, the AI mock's rules | AI |
| `app/modules/silico_placed_person/`, `app/modules/hcm/` | Client modules | Backend |
| `app/mocks/` | Sign-in, HR, message box, AI mock | Backend. AI mock: AI |
| `web/` | The React app | UI |
| `metrics/` | `prometheus.yml` | Infra, with telemetry |
| `compose.yml`, `Dockerfile`, `deploy/` | The stack, the image, the deploy files | Infra |
| `tests/checks/` | The check command, `node tests/checks/health.ts` | checker |
| `tests/ux/` | Headless browser walks | User tester |
| `tests/api/`, `tests/sql/` | Contract tests of the routes; SQL tests of the row filters and the erase | Test, security |
| `fixtures/` | CV generator, 100 CVs with `manifest.json`, job texts, seed JSON, expected bands, scenarios | Test data |
| `evals/` | Prompts, spike, the spend ledger `evals/ledger.jsonl`. The image copies `evals/prompts/` and the spike replies. The ledger counts as money already spent | AI |
| `docs/`, `scripts/`, `.agents/` | As today | |

Every folder, down to 4 levels, has an index-only `CLAUDE.md` (`docs/working-agreements.md`).

## 8. Commands

| What | Command | Notes |
|---|---|---|
| Start, on a machine with only Docker | `docker compose up --build` at the repo root | A clean copy and an empty database are enough. No `.env` needed: the root file has local-only defaults and `AI_MODE=mock`. The site is at `http://localhost:8080`. `init` builds the tables from `db/schema.sql` and loads the seed |
| Reset | `docker compose run --rm init reset` | Empties `public`, loads the seed again, clears the spool and the mocks. Keeps AI spend, stored AI replies, the golden set. No redeploy. `reset --all` also clears stored replies and the golden set, never the spend |
| Reset on the live site | The same, on the node: `docker compose --env-file .env -f deploy/compose.yml -p pragmati run --rm init reset`, over Windows `ssh.exe` | Not a route. Nobody on the public site can wipe the demo |
| Check | `node tests/checks/health.ts` | the `checker` agent |

No migrations. `init` compares a hash of `db/schema.sql` with `meta.schema_hash`. Different or missing: it drops and rebuilds `public` and loads the seed. So a push that changes the schema wipes the demo data on the live site. `keep` is rebuilt only when `db/keep.sql` changes.

How a commit reaches the live site (`docs/deploy.md`):

1. Push to `main`.
2. Within 60 seconds the deployer on the node sees the commit and runs `docker compose up -d --build` in the capped builder.
3. The proxy image is rebuilt with the commit id inside. `deploy/compose.yml` includes the root `compose.yml` and adds the tunnel and the deployer.
4. `node scripts/deploy-check.ts --path /api/health` waits until `https://pragmati-demo.vad37.com/deploy-version` shows the commit, then checks the pages answer. Exit 0 means live.
5. If it fails: `node scripts/deploy-node.ts`. A failed build leaves the old version running.

## 9. Settings in the environment

| Name | Used by | Notes |
|---|---|---|
| `POSTGRES_USER`, `POSTGRES_DB`, `POSTGRES_PASSWORD` | db, init | Exists on the node |
| `DB_PASS_APP` | init, api | New. Until it is set on the node, falls back to `APP_SECRET_KEY` |
| `DB_PASS_JOBS` | init, jobs | New in round 002: the password of `jobs_login`. Until it is set on the node, falls back to `REDIS_PASSWORD`, as `DB_PASS_AI` does. `jobs` holds no other secret |
| `DB_PASS_AI` | init, ai | New. Until it is set, falls back to `REDIS_PASSWORD`, which is on the node and no longer used |
| `APP_SECRET_KEY` | api | Keys the hash of a link code |
| `ANTHROPIC_API_KEY`, `AI_BUDGET_USD`, `AI_BUDGET_WARN_USD` | ai only | Exists. The model is a constant in code, not a setting |
| `AI_MODE` | ai, init | `mock` or `real`. Mock until a key is set. With `real`, `init` refuses to start when two of `POSTGRES_PASSWORD`, `DB_PASS_APP`, `DB_PASS_JOBS` and `DB_PASS_AI` are equal or one is a local-only default. So the fallbacks serve mock mode only |
| `AI_MOCK_FAIL` and the other mock switches | mocks | [mocks.md](mocks.md) |

Each part's environment in the compose file lists only the names in its row above. No app part loads a shared environment file. The child process that opens a file gets an empty environment.
