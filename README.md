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

The case mandate asks for a shared core of 60 to 75%, counted across modules, workflows, services, API contracts and UI components (not lines of code). `docs/shared-core.json` classifies every unit; `node scripts/shared-core.ts` checks the file against the code (a module, service file, API file, route count, screen or UI file that is not in the file, or the other way round, fails; so does any client name in a core or config file) and prints the split. `--md` prints the table below.

- core: shared by both clients unchanged.
- config: shared code that a client's settings, brand tokens or module switches drive (unit words, upload limits, brand, the review level, targets).
- adapter: code written for one client (its HR integration, its own module, its own targets).

| axis | units | core | config | adapter | core+config |
|---|---|---|---|---|---|
| modules | 10 | 3 (30%) | 1 (10%) | 6 (60%) | 40% |
| workflows | 21 | 13 (61.9%) | 6 (28.6%) | 2 (9.5%) | 90.5% |
| services | 51 | 37 (72.5%) | 13 (25.5%) | 1 (2%) | 98% |
| contracts | 17 | 15 (88.2%) | 2 (11.8%) | 0 (0%) | 100% |
| ui | 61 | 55 (90.2%) | 6 (9.8%) | 0 (0%) | 100% |
| **all, each unit once** | 160 | 76.9% | 17.5% | 5.6% | 94.4% |
| **all, each axis equal** | | 68.6% | 17.1% | 14.3% | 85.7% |

Read it this way: the 40% (modules) and the ~95% (everything else) are both true; they measure different axes. With each axis weighted equally, core is 68.6% and config plus adapter 31.4%, inside the 60 to 75% band. Counted by unit, core is 76.9%, just above it. Judgement calls: `silico_pod_wall` and `silico_client_review` are tiny and mostly settings, so they could count as config (core would not change; config would rise by 2 units); API files are one unit each, so a split by route would raise the contracts weight; screens and `i18n/` count one unit per file or folder; `web/src/fake` is a dev stand-in and is left out. Rerun after any new module, service, route or screen: the script tells you which line to add.
