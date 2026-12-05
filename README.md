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
