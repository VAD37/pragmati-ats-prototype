# Brief: server fixes after gate 3 (data and backend together), round 002 wave 5

Speed mode (owner, 4 Dec): plan and build in one step, no outside questions, decide and log in your report.

**Goal:** the four "fix now" items of the production review are closed with a test each that fails without the fix, then the next items of its list, in order, as far as they go.

**Read first:** `.agents/runs/002-skeleton-and-slice-a/gate3-server.md` (the review: every item has file, line and the smallest fix; sections B3, B5, B6, (a), (c)), `backend-gate1.md` items 3 and 5 to 12, `core-gates.md` (G1-B), `core-report.md` ("Differences for the UI owner"), `.agents/GUIDE.md` sections 5, 7, 8, `.agents/checks/gates.md`, `.agents/DONE.md` defaults 68, 70, 80, `db/CLAUDE.md`, `app/CLAUDE.md`, `tests/checks/CLAUDE.md`.

**Your files:** `app/**` except `app/ai/**` prompts and scoring rules (the mask patterns the AI part copies are yours: keep the two copies equal or make one import the other), `db/schema.sql`, `db/keep.sql`, `db/seed/**`, `db/tests/**`, `db/tools/**`, `tests/api/**`, `tests/unit/**` (new), `scripts/seed-demo.mjs`, `pyproject.toml` and `uv.lock` (pytest as a dev package only), `.github/workflows/ci.yml`, `tests/checks/health.ts` and `health-baseline.json` (new rows only), `.agents/docs/architecture/**`, `.agents/checks/api.md`, `.agents/checks/data.md`, `.agents/runs/002-skeleton-and-slice-a/server-fix-report.md`.

**Do not touch:** `web/**` (the UI owner is working there), `fixtures/**`, `evals/**`, `docs/`, `sources/`, `.agents/decisions.md`, `.agents/STATUS.md`.

**Build, in this order; commit after each group, push at the points marked:**

1. **Fix now 1, the mask.** Every phone format the review tried (14; its scratch is in `.agents/local/gate3/`) and the person's own stored email and phone are masked before the AI and in masked views; `scan_ok` is false when anything matching is left. Unit tests in `tests/unit/` with phone numbers, emails and names from at least three countries (Vietnam first).
2. **Fix now 2, the worker.** A queue row is claimed at most N times (a setting; default 3), then ends as failed with a code the runs page shows; ZIP members are read one at a time with a size limit that fits the container's memory; a too-large ZIP is refused at upload with a plain text.
3. **Fix now 3, the actor.** Every event and every erasure receipt stores the acting user's id (and shows the name at read time to a user of that client). The actions any user may now take (erase, stop a run, take back a link, split, budget) each write an event.
4. **Fix now 4, the budget.** One client's user cannot change another client's spending limit: the limit is per client (a `keep.budget` row per client with `ADD ... IF NOT EXISTS` so the live table is kept, or a client setting on top of the global cap; pick the smaller change), the global $10 cap stays as a hard stop nobody can raise from a screen, and a change writes an event with the actor in that client.
   **Push** (one schema push; the live data is wiped and reseeded: run the seed script against live after it).
5. **Tests that cannot fail** (review B6, backend gate 1 items 5 to 12): steps 3, 4 and 11 with exact counts and a read of the masked text; the two missing refusals (budget at 0; a run on an unconfirmed job); step 11 with an executive-band person and a restricted Silico person.
6. **Five first unit tests** (`mask_cv`, `score`, `months`, `zip_members`, `calls.check`) run by `uv run pytest`; health rows 15 (unit test files, floor 5) and 23 (API test files run by no CI job, 0).
7. **CI:** the API tests run against the stack in CI before `live` moves (compose up with the mock AI, seed script, `run-all`); the SQL step's name no longer says "not required".
   **Push.**
8. **Old names out** (core gates G1-B): remove `hr_position_id` on jobs and `GET /api/hr-positions` once `grep -rn "hr_position\|hr-positions" web/src --include=*.ts --include=*.tsx` outside `web/src/fake/` shows the screens no longer call them (if they still do, leave both and say so).
9. **`init` and data:** `init` refuses to drop a database that holds rows the seed did not make unless told to (`reset` stays the explicit way); a dump command documented in `deploy/CLAUDE.md` (one line).
10. **Timing** (review item 9): no outside call inside an open write transaction; the queue lease longer than the longest outside timeout by 30 s or more (health row 18).
11. **CV file route** (backend gate 1 item 3, default 80): `GET /api/cvs/{id}/file` no longer sends an attachment download; if the screens still need the original, it is served inline with no-store headers, and the event stays.
    **Push.**

Not in this pass: request models and generated web types (review item 10), list-route queries, moving intake writes into `app/core/ops/`.

**Rules that bite here:** shared working tree: never `git stash`, `git reset` or check out a file that is not yours; commit with explicit paths (`git commit -m "..." -- <paths>`); sync with `git pull --no-rebase --no-edit`. The pre-commit hook and CI must stay green with no ceiling raised. Every schema item you add is classed A, B or C in the report. No free text in events. `AI_MODE=mock` only; never read or print `.env` or a key. The live site follows the `live` branch: after a push, `gh run list --limit 3` until success, then `node scripts/deploy-check.ts --path /api/health` from PowerShell.

**Done when** (paste commands and output): for each of items 1 to 4, the test that fails before the fix and passes after; `sh db/tests/run.sh`: 0 fail; `uv run pytest`: all pass; locally after `init reset` and `up --build -d`: the seed script exits 0 and `run-all` passes; the same two against the live site after the last push; `node tests/checks/health.ts` ends PASS; `node tests/checks/run.ts` totals not worse than 147 checks, 13 pass.

**If stuck:** ship the items done, list the rest as left with what blocks each. Items 1 to 4 come before everything else.

**Report to:** `.agents/runs/002-skeleton-and-slice-a/server-fix-report.md`, shape of `.agents/runs/_report-template.md`, with decisions for the orchestrator to log. Three gates rerun every claim.
