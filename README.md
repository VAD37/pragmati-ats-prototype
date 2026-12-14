# Pragmati ATS prototype

A working prototype of three redesigned hiring flows for Pragmati's AI applicant tracking system (ATS), built for two pilot clients, Carbon Bank and Silico. Made for the sixonefour labs FDE course, Week 3. Pragmati, Carbon Bank and Silico come from the course's case study.

[Live demo](https://pragmati-demo.vad37.com) · [Course resources, local copies and showcase requirements](docs/sources.md)

## What it does

- Shared core for both clients: bulk CV upload and AI screening. The AI drafts must-have criteria from a job text, reads each CV, and the CV gets a fit band against those criteria. Identity is hidden before any AI call.
- Carbon Bank: import CVs from many sources, and send a shortlist to the bank manager.
- Silico: its own flows, built as modules around the same core.

Only systems outside the ATS are mocked (HR system, sign-in, job boards, messages, and the AI model by default). Front end, back end and database are real.

## Run it

Needs Docker. No `.env` is needed for a local start.

```
docker compose -p pragmati-dev up --build -d
```

Then open http://localhost:8080. The AI runs as a mock (`AI_MODE=mock`, $0). For real Claude calls, set `AI_MODE=real` and `ANTHROPIC_API_KEY` (see `.env.example`).

## Development setup

Use Git, the Node version in `.nvmrc` (with npm), and uv with Python 3.11. Run these commands from the checkout.

```sh
npm run setup
npm run health
uv run --frozen pytest
```

Setup installs the locked JavaScript packages and a Python environment in this checkout's `.venv`. It enables the repository's pre-commit hook for this clone when Git has no hooks path configured. The checks above run without Docker.

Use the main checkout for everyday development. For parallel work, `node scripts/wt.mjs new <name>` creates a branch from `origin/main` under `.worktrees/<name>` and runs setup there. If installation is interrupted, run `npm run setup` inside that checkout to resume. `git worktree list` shows every registered checkout, including ones created in sibling directories. Creating a worktree requires write access to the main clone's `.git` as well as the checkout destination.

## Stack

React + Vite (`web/`), FastAPI (`app/`), PostgreSQL (`db/`), Caddy, Prometheus, Docker Compose. CI on GitHub Actions; a Raspberry Pi follows the `live` branch behind a Cloudflare tunnel (`deploy/`, `docs/deploy.md`).

## Repo map

| Folder | What |
|---|---|
| `app/`, `web/`, `db/` | Back end, front end, schema and SQL tests |
| `fixtures/` | Test data: 100 generated CVs, job texts, seed, expected results. Every person in it is made up |
| `evals/` | AI prompts, recorded replies, the AI spend ledger |
| `tests/` | Unit, API and browser walks |
| `.agents/` | Notes, plans and reports from the AI agents that built most of this |

Each folder has a `CLAUDE.md` index.

## Shared core

The case mandate asks for a shared core of 60 to 75%, counted across modules, workflows, services, API contracts and UI components (not lines of code). `docs/shared-core.json` lists every unit; `node scripts/shared-core.ts` checks the list against the code and prints the split (`--md` prints the table below). CI runs it in the health job.

One rule for the classes:

- config: the unit's behaviour differs between the two seeded clients (Carbon, Silico) because of a settings or module row. The script derives it: it collects the settings keys a file reads (quoted key literals matching a seeded key or `key = '...'`), compares their seeded values for the two clients (a client with no row uses the code default, which counts as different), and marks the unit config if any read key differs. A file that reads settings but whose keys cannot be resolved is "unresolved" and taken for config. A file that reads module rows is config (the two clients have different modules).
- core: it reads no client setting, or only keys with the same value for both clients.
- adapter: code written for one client (a module folder with its own `def` or `class`: `hcm`, `silico_placed_person`). Code only; data-only modules are config.

What the script checks: every module folder, service file, API file (and its route count), screen, UI file and top-level web file is listed, and nothing listed is missing; a module's class and clients are derived from `db/seed/075_modules.sql` and its code, not hand-set; a service or API file's class must equal the one derived above; each workflow has a real function or name as its anchor in its file and takes the class of that file; no core or config file outside the module folders names a client code (`db/seed/010_clients.sql`, `070_third_client.sql`) or a client-only module. It does not prove the classes of screens and UI files (judged by hand) or that a workflow list is complete.

Left out on purpose: `app/mocks` and `web/src/fake` (stand-ins for outside systems and a dev server, not product code).

| axis | units | core | config | adapter | core+config |
|---|---|---|---|---|---|
| modules | 10 | 3 (30%) | 5 (50%) | 2 (20%) | 80% |
| workflows | 21 | 11 (52.4%) | 8 (38.1%) | 2 (9.5%) | 90.5% |
| services | 52 | 40 (76.9%) | 12 (23.1%) | 0 (0%) | 100% |
| contracts | 18 | 12 (66.7%) | 6 (33.3%) | 0 (0%) | 100% |
| ui | 63 | 58 (92.1%) | 5 (7.9%) | 0 (0%) | 100% |
| **all, each unit once** | 164 | 75.6% | 22% | 2.4% | 97.6% |
| **4 code axes, each unit once (strict)** | 143 | 79% | 19.6% | 1.4% | 98.6% |
| **all, each axis equal** | | 63.6% | 30.5% | 5.9% | 94.1% |

Keys that differ between the two clients (the per-client configuration surface):

```
settings keys that differ between carbon and silico (11):
  key                   carbon                                      silico
  brand                 {"accent":"#1F6F5C","logo":"carbon_ba...    {"accent":"#3B5BDB","logo":"silico"}
  connectors            {"job_refs":{"base":"mock","path":"/m...    (code default)
  job_ref               {"label":"Budgeted position","require...    (code default)
  level_hides           {"masked":["email","phone","id_number...    {"anonymous":["name","email","phone",...
  link_default_level    "masked"                                    "anonymous"
  link_levels_offered   ["masked","anonymous"]                      ["anonymous"]
  next_stage_label      "Ready for HR"                              "Interview"
  reviewer_roles        [{"role":"bank_manager","word":"manag...    [{"role":"client_manager","word":"cli...
  session_idle_minutes  15                                          30
  sign_in_user          "u_cb_recruiter"                            "u_si_recruiter"
  unit_kinds            [{"kind":"main_branch","word":"main b...    [{"kind":"pod","word":"client pod","p...
```

Read it this way:

- Each axis counted equally: core 63.6%, config 30.5%, adapter 5.9%.
- Each unit counted once: core 75.6%, config 22%, adapter 2.4%.
- Strict, only the four axes read from code (no hand-listed workflows), each unit once: core 79%, config 19.6%, adapter 1.4%.
- "About 95%" is core plus config together (94.1% by axis, 97.6% by unit), not core alone.
- Three units read settings whose keys the check cannot resolve and count toward config (`app/ai/tenant_budget.py`, `app/core/pageview.py` and `app/core/ops/ai_control.py`).
- The modules axis is the plug-in folder. It holds client code and client settings by design, so it pulls core down (30%) and the equal-axis figure with it.

Judgement calls: each API file and each screen file or folder is one unit; workflows are hand-listed; key reads are found by static scan of literals, so a key reached through a helper in another file is not seen (the helper file is classed on its own); a seeded key named in a file only in a comment would count as read. Rerun after any new module, service, route or screen: the script says which line to add.
