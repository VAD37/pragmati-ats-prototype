# Brief: backend, round 002 wave 2 (slice A)

Speed mode (owner, 4 Dec): plan and build in one step, no outside questions, decide and log in your report.

**Goal:** a recruiter of either client signs in on the running stack, makes a job, confirms criteria, uploads CVs, and sees a ranked, explained list with quick look and actions: must steps 1 to 9 and 11, on the mock AI, locally and on the live site.

**Read first:** `.agents/GUIDE.md` (sections 1, 3, 7, 8), `.agents/roles/api.md`, `.agents/checks/api.md`, then:
- `.agents/runs/002-skeleton-and-slice-a/platform-report.md`: "Needs from other roles: Backend" (how to add a route and a work kind) and "What is stubbed or missing"
- `.agents/docs/architecture/api.md`, `events.md`, `tables.md`, `mocks.md`; `.agents/docs/product/criteria.md` (steps 1 to 9, 11) and `.agents/docs/product/messages.md` (the error texts)
- `.agents/runs/002-skeleton-and-slice-a/architecture-report.md`: "Change list for backend" (items 3, 5, 6, 8 to 18 and the rest of 9 are yours)
- `.agents/runs/002-skeleton-and-slice-a/ui-report.md`: "Needs from other roles"; `product-report.md`: "Things in `events.md` and `api.md` that look wrong"
- `.agents/docs/ai/ai-contract.md` and `app/ai/` (the AI owner is finishing it now: `service.py`, `work.py`, `scoring.py`, `mock.py`). Call it the way its contract says. Do not edit `app/ai/`.
- `web/src/api/types.ts`, `web/src/api/client.ts`, `web/src/fake/`: what the screens already call

**Your files:** `app/api/**`, `app/jobs/**`, `app/core/**` (small additions), `scripts/seed-demo.mjs` (new), `tests/api/**` (new), `.agents/checks/api.md`, `.agents/runs/002-skeleton-and-slice-a/backend-report.md`. You may also make these named changes outside:
- `.agents/docs/architecture/api.md`: add the shapes you settle (list below). Mark each added line "added by backend, round 002".
- `db/keep.sql`: add missing columns with `ALTER TABLE ... ADD COLUMN IF NOT EXISTS` so a `keep` change reaches a database that already has the table (platform's pushback). Never drop `keep.ai_usage` or `keep.budget`.
- `db/seed/`: make one Silico recruiter able to see and confirm a job in their own pod, so a Silico upload run can start. Keep `sh db/tests/run.sh` passing.
- `web/src/api/**` and one env switch: only what is needed to turn the fake mode off against the real routes. Screens stay the UI owner's.

**Do not touch:** `app/ai/**`, `evals/`, `fixtures/`, `.agents/docs/product/`, `sources/`, owner-written `docs/` files, `.agents/decisions.md`, `.agents/STATUS.md`, `web/src/screens/**`.

**Orchestrator decisions for this build** (logged):
1. Where `api.md` has no shape, the shape in `web/src/api/types.ts` is the contract. Where both exist and differ, `api.md` wins unless listed here; write each difference in your report for the UI owner.
2. Add to slice A: `GET /api/session/users`, `GET /api/hr-positions`, `GET /api/home`, `GET /api/tags`; fields `Session.user.title`, `Job.created_at`, `Run.consent_at`, `RunItem.cv.person_id`, tag names in quick look; a "problem" filter on run items; actions `move_down`, `hold`, `pass`; job title and actor name on `Event`.
3. Default sort of the screened list: best fit first (band strong, good, partial, low, then not checked; inside a band, fewer missing must-haves first, then name). A `sort=problems` option puts missing must-haves first. This replaces the `api.md` default.
4. Free text never goes into events (`conflicts.md` 1). Reasons and comments go on the add-only rows tied to the person.
5. A lower-rank bank user never sees executive-band people (the database filters this; never go around it with a wider role).

**Build order** (ship each to `main` when it works; a push is live in about 3 minutes):
1. Jobs and criteria: make a job (from text, from a mock HR position), draft criteria through the AI part, edit, confirm. Steps 1 to 3.
2. After `read`: same person by email or phone, `mask`, then the AI read and the judge through the AI part, band in code. Work kinds in `KINDS`. A run of 20 CVs reaches "done". Steps 4 to 6.
3. Screened list, quick look, evidence lines, actions, notes and tags, runs page with `ai_calls` and `cost_usd`, stop a run, activity. Steps 7 to 9, 11.
4. `scripts/seed-demo.mjs`: signs in through the product's own routes and makes, per client, 2 jobs with confirmed criteria and one run of 20 CVs from `fixtures/cvs/`. It prints one line per step and exits non-zero on the first failure. This is the story test for slice A and the demo data (`DONE.md` line 56). Arguments: base URL (default `http://localhost:8080`).
5. Fake mode off: the site on the node shows real data. Leave `VITE_FAKE_API=1` working for the UI owner.

The remaining 501 routes of slices B and C stay 501.

**Rules that bite here:** every query runs through `session.user_tx(facts)` or the jobs login, never a superuser. No CV text, name, email or phone in a log line or an event. An upload is accepted within 250 ms; the work happens in `jobs`. `AI_MODE=mock` only: no real AI call this round, no `ANTHROPIC_API_KEY` read or printed.

**Done when:**
- `node scripts/seed-demo.mjs` exits 0 locally on a clean `docker compose -p pragmati-dev up --build -d` after `run --rm init reset`, for both clients.
- The same script exits 0 against `https://pragmati-demo.vad37.com` after your last push (`node scripts/deploy-check.mjs --path /api/health` first).
- `tests/api/` holds a run-anywhere test per step 1 to 9 and 11 (the seed script may be most of it) and a test that a Carbon Bank session gets 404 or an empty list for every Silico id it tries.
- `sh db/tests/run.sh` still passes.

**If stuck:** on the AI part's interface, read `app/ai/work.py` and `service.py` as they stand and ask the orchestrator through your report only if they contradict the contract; meanwhile code against `.agents/docs/ai/ai-contract.md`. On anything else, take the default nearest `DONE.md`, write it in the report, move on.

**Commits:** commit your own paths by name (never `git add -A`; the AI owner has uncommitted files in `app/ai/` and `evals/`), push to `main`, message ends with `Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>`. Never commit `.env`.

**Report to:** `.agents/runs/002-skeleton-and-slice-a/backend-report.md`, in the shape of `.agents/runs/_report-template.md`: what works per step and client, command output for the done-when lines, what is stubbed, differences for the UI owner, decisions.
