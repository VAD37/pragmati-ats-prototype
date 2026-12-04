# Round 002: skeleton, then slice A

Started 4 Dec by the orchestrator, in speed mode (owner, 4 Dec). Stages 1 and 2 overlap: the papers of round 001 are in, their open lines close beside the build. Usage at start: 15% (pause at 30%).

**Goal:** a running product on the live site: the skeleton first (stage 2), then slice A (steps 1 to 9 and 11).

**Checks at start** (`node tests/checks/run.mjs`): 136 checks, 3 pass, 132 fail, 1 parked. Stage 1 exit lines true: 3 of 9. Must steps passing: 0 of 23.

**What changed since round 001:** the stack, the tables, the routes, the events and the security design are written (`.agents/docs/architecture/`). The AI contract is written (`.agents/docs/ai/`). The criteria are written (`.agents/docs/product/criteria.md`). `DONE.md` gained lines 47 to 53 from the owner's `docs/features.md`: the CV card, the quick look, one actions menu per CV, CV search, the runs page.

## Wave 1 (all at once)

| Role | Model | Builds in | For |
|---|---|---|---|
| Platform: infra plus the backend core | Opus | `compose.yml`, `Dockerfile`, `deploy/`, `metrics/`, `app/` (not `app/ai/`) | A skeleton that starts with one command and reaches the live site |
| Data | Opus | `db/` | The tables, roles and row filters of `tables.md`, and the seed |
| UI | Opus | `web/` | The shell and the slice A screens, on the API shapes of `api.md` |
| Security | Fable | its report | The attack on the security design, on paper |
| Product | Sonnet | `.agents/docs/product/` | Criteria steps 2, 9 and 14 reworded; plain messages for the error codes |

Test data (started in round 001) is still writing `fixtures/`.

## Wave 2 (when wave 1 lands)

Backend (slice A routes and the work kinds), AI (`app/ai/`, the golden-set pilot), test (story scripts for slice A, the scenario path), architecture (close the holes the attack found), user tester (cold walk of slice A).

## Hand-offs fixed for this round

1. **Folders:** as in `.agents/docs/architecture/system-map.md`, section 7. One writer per folder.
2. **Database files:** `db/schema.sql` builds everything in `public` from nothing. `db/keep.sql` builds the `keep` schema if it is missing. `db/seed/*.sql` load in name order and can run twice. Platform's `init` runs them in that order. Passwords of the database roles come from the environment, set by `init`, never written in `db/`.
3. **Front end:** `web/` builds with `npm ci && npm run build` into `web/dist`, with no type check in the build and a Node heap of 512 MB. The proxy image serves `web/dist` and keeps `/deploy-version`. All data comes from `/api/*` on the same origin.
4. **Commits:** the platform agent commits and pushes its own folders itself, by path, because it must watch the deploy. Every other role leaves git alone; the orchestrator commits their work when they report.
5. **Local runs do not collide:** platform uses compose project `pragmati-dev` on port 8080. Data uses its own throwaway database container named `pragmati-data-test`. UI uses the Vite port 5173.
6. **Decisions and `DONE.md`:** as in round 001. Report them; the orchestrator writes them.
7. **No waiting on a neighbour:** a missing `db/schema.sql` or `web/` is handled (skip, or a placeholder page), not waited for.
