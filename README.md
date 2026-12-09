# Pragmati ATS prototype

A working prototype of three redesigned hiring flows for Pragmati's AI applicant tracking system (ATS), built for two pilot clients, Carbon Bank and Silico. Made for the sixonefour labs FDE course, Week 3. Pragmati, Carbon Bank and Silico come from the course's case study.

Live demo: https://pragmati-demo.vad37.com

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

- config: the unit's behaviour differs between the two seeded clients because of a settings row or a module row (it reads the `settings` table or the module rows; a module with no code that only carries settings).
- core: it reads neither, so both clients get the same behaviour from it.
- adapter: code written for one client (a module folder with its own `def` or `class`: `hcm`, `silico_placed_person`). Code only; data-only modules are config.

What the script checks: every module folder, service file, API file (and its route count), screen, UI file and top-level web file is listed, and nothing listed is missing; a module's class and clients are derived from `db/seed/075_modules.sql` and its code, not hand-set; a service or API file that reads settings cannot be core and one that reads none cannot be config; each workflow has a real function or name as its anchor in its file and takes the class of that file; no core or config file outside the module folders names a client code (`db/seed/010_clients.sql`, `070_third_client.sql`) or a client-only module. It does not prove the classes of screens and UI files (judged by hand) or that a workflow list is complete.

Left out on purpose: `app/mocks` and `web/src/fake` (stand-ins for outside systems and a dev server, not product code).

| axis | units | core | config | adapter | core+config |
|---|---|---|---|---|---|
| modules | 10 | 3 (30%) | 5 (50%) | 2 (20%) | 80% |
| workflows | 21 | 8 (38.1%) | 11 (52.4%) | 2 (9.5%) | 90.5% |
| services | 49 | 35 (71.4%) | 14 (28.6%) | 0 (0%) | 100% |
| contracts | 17 | 11 (64.7%) | 6 (35.3%) | 0 (0%) | 100% |
| ui | 61 | 56 (91.8%) | 5 (8.2%) | 0 (0%) | 100% |
| **all, each unit once** | 158 | 71.5% | 25.9% | 2.5% | 97.4% |
| **4 code axes, each unit once (strict)** | 137 | 76.6% | 21.9% | 1.5% | 98.5% |
| **all, each axis equal** | | 59.2% | 34.9% | 5.9% | 94.1% |

Read it this way:

- Each axis counted equally, core is 59.2%, config 34.9%, adapter 5.9%: below the 60% floor by a small margin.
- Each unit counted once, core is 71.5%, config 25.9%, adapter 2.5%.
- Strict reading, only the four axes read from code (no hand-listed workflows), each unit once: core 76.6%, config 21.9%, adapter 1.5%.
- "About 95%" is core plus config together (94.1% by axis, 97.4% by unit), not core alone. Adapters are 2 of 10 modules, but 5 more modules are config.
- The modules axis is the plug-in folder. It holds client code and client settings by design, so it pulls core down (30%) and the equal-axis figure with it; it is the one axis where a client's own material is meant to live.

Judgement calls: each API file and each screen file or folder is one unit; workflows are hand-listed; the config rule is applied by reading the code for a settings read, so a file that reads a setting only for a minor detail still counts as config (this pushes core down). Rerun after any new module, service, route or screen: the script says which line to add.
