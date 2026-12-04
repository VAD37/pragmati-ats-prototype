# Brief: core (data and backend), round 002 wave 4: the general core, in one schema push

Speed mode (owner, 4 Dec): plan and build in one step, no outside questions, decide and log in your report.

**Goal:** the core is a general ATS that a client we have not met fits with rows, settings and a module only; Carbon Bank and Silico are such rows, settings and modules. The owner's words (feedback item 12): "ATS core to support all general case happy path. Then module to support … Carbon, Silico … and not edit schema, invent new database for each new clients (even the security issues and pods requirement)."

**Read first:** `docs/feedbacks.md` (all of it, again), `.agents/owner-feedback.md`, `.agents/platform-core.md`, `.agents/runs/002-skeleton-and-slice-a/core-schema-review.md` (the Fable review: sections 3, 5, 6 and 7 are your work list, with line numbers), `.agents/DONE.md` defaults 59 to 64, 67 to 71, 81, `.agents/case-brief.md` ("Read in 5 minutes" and section 0), `.agents/GUIDE.md` (sections 1, 3, 7, 8), `.agents/roles/data.md`, `.agents/roles/api.md`, `.agents/checks/gates.md` (gate 3), `backend-report.md` in this folder ("Core and modules", "Needs from other roles"), `db/CLAUDE.md`, `app/CLAUDE.md`.

**Your files:** `db/schema.sql`, `db/keep.sql`, `db/seed/**`, `db/tools/**`, `db/tests/**`, `fixtures/seed/**`, `app/core/**`, `app/api/**`, `app/jobs/**`, `app/modules/**`, `scripts/seed-demo.mjs`, `tests/api/**`, `web/src/api/types.ts` and `web/src/fake/**` (field renames only, so the web build stays green; tell the UI owner the rest), `.agents/docs/architecture/{tables,api,events,system-map}.md`, `.agents/checks/data.md`, `.agents/checks/api.md`, `.agents/owner-feedback.md` (rows 3, 5, 8, 9, 10, 12 and the seed part of 1 and 4), `.agents/runs/002-skeleton-and-slice-a/core-report.md`.

**Do not touch:** `app/ai/**`, `evals/**`, `web/src/screens/**` and `web/src/ui/**` (the UI owner's; list what they must change), `tests/checks/**`, `pyproject.toml`, `Dockerfile`, `.github/**`, `.githooks/**` (the tooling owner's), `docs/` (owner's), `sources/`, `.agents/decisions.md`, `.agents/STATUS.md`.

**What to build, as one schema push** (a changed `db/schema.sql` rebuilds the live database, so push the schema once, when everything below passes locally):

1. **Vocabulary as settings** (review plan step 2). Drop the value lists on `units.kind`, `reviewers.role`, `links.reviewer_role`. Settings `unit_kinds` (`[{kind, word, plural}]`) and `reviewer_roles`; a save is checked against them. The session and `GET /api/session/users` send `unit.kind_label` and `unit.kind_label_plural` (the UI already reads them).
2. **Units inside units** (step 3). `units.parent_id`; a user's units include the units below theirs, worked out at sign-in.
3. **The job's id elsewhere** (step 4). `jobs.hr_position_id` becomes `jobs.external_ref`; setting `job_ref = {label, required}` drives the field. The API field becomes `external_ref`; the session sends `client.job_ref`. Keep accepting `hr_position_id` on `POST /api/jobs` until the UI owner renames it (say so in the report).
4. **Who may see a person** (step 5). `person_scopes` replaces `persons.fenced_unit_id`; `restrict_person` replaces `fence_person`; event `person.restricted`.
5. **Who checks a shortlist** (step 6, default 67). `reviewers.unit_id`, `review_routes (client_id, unit_id, step, reviewer_id, level)`. `GET /api/units/{id}/review-route` returns the named people in order, so the shortlist screen of slice B can fill "send to" by itself.
6. **One kind of staff user** (step 6, default 68). Remove the staff-role guards in the database functions (`split_person`, `run_stop`, `budget_set_limit`, and the others the review lists). What differs between people is the data they see: the client wall, the unit wall, the rank ceiling, link levels. Those stay and stay tested.
7. **Outside systems belong to modules** (step 7). `core.outside(name, path)` with setting `connectors`; the bank's HR lookup moves into `app/modules/carbon`; the list route becomes `GET /api/job-refs`, served through the module (empty for a client with no connector). Keep `GET /api/hr-positions` as an alias until the UI owner switches. The module interface: `setting`, `job`, `restrict_person`, `data_get`, `data_put`, `outside`, `levels`; none named for a client.
8. **Modules import only `app.core.module_api`.**
9. **The seed, from the owner's feedback and the data room** (`fixtures/seed/**` through `db/tools/make-seed.mjs`):
   - Carbon Bank: 42 branches grouped under main branches, plus head-office departments; a named manager per unit; the 4 rank rows; one recruiter with every unit and the top rank (default 60). Take real names and counts from the data room through `.agents/case-brief.md`; where it is silent, make them up plainly and list them.
   - Silico: 18 client pods (data room 4.2), a named manager per pod, one recruiter across all pods (default 64).
   - Per unit: a review route with named reviewers (default 67).
   - The sign-in list shows exactly one user per client, `primary: true` (default 60). Other users (a branch manager, a pod manager) stay in the seed only as far as the access tests need them, and are not on the sign-in list.
   - No "team" and no "demo" in any name, title or `can` line that reaches a screen (defaults 62, 71).
   - `session_users()` no longer sorts on a user type.
10. **Third-client test.** `db/tests/50_third_client.sql` (the tooling owner is adding it, failing; if it is not there yet, write it as the review's section 7 check 3 says: a hospital group or "acme" with a unit tree, its own unit kinds and reviewer role, a rank ladder of 2, users, one job with an outside id, isolation checks). It must pass with no DDL and no edit under `app/` outside `app/modules/`. Add `tests/api/third-client.mjs`: steps 1, 2, 5 and 9 as its user on the mock AI.
11. **A run that cannot end** (backend report, "Stubbed"): an item whose AI work failed for good ends as failed, so its run ends.
12. **The local database password** (backend report, "Needs"): make a fresh local `docker compose -p pragmati-dev up --build -d` work with the `.env` as it stands, without reading or printing `.env` (reset the dev volume, or have `init` say exactly what to run).

Leave as is (the review, section 6 last paragraph): the `pay_*` names, `clients.module` as one name, the single AI budget, link levels.

**Rules that bite here:** every schema item you add or change is classed A, B or C in your report (review section 7, check 7); a C needs a reason. The pilot-word scan (section 7, check 1) must end at or under today's counts, and at 0 in `db/schema.sql`. No free text in events. Every query through `session.user_tx(facts)` or the jobs login. `AI_MODE=mock` only. Never read or print `.env` or a key. Other agents have uncommitted files: commit your own paths by name.

**Done when** (paste commands and output):
- `sh db/tests/run.sh`: 0 fail, with the third-client file in it.
- After `run --rm init reset` and `up --build -d`: `node scripts/seed-demo.mjs` exits 0 and `node tests/api/run-all.mjs` passes all, the third-client test among them.
- The pilot-word scan and the module-interface check (section 7, checks 1, 4, 5): numbers before and after.
- Counts from the running database: units per client by kind, with parents; routes per unit; users on the sign-in list (1 per client).
- After the push: `node scripts/deploy-check.mjs --path /api/health`, then the seed script and `run-all` against `https://pragmati-demo.vad37.com`, exit 0.
- `node tests/checks/run.mjs` totals not worse than before you started.

**If stuck:** take the default nearest `DONE.md` and the review, write it in the report, move on. If a step would take more than its share (the review's effort column), ship the others and list it as left, with what blocks it.

**Commits:** your own paths by name (never `git add -A`), `git pull --rebase` before each push to `main`, message ends with `Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>`. Small pushes that do not touch `db/schema.sql` may go at any time; the schema goes once.

**Report to:** `.agents/runs/002-skeleton-and-slice-a/core-report.md`, shape of `.agents/runs/_report-template.md`, with: the class table, "Differences for the UI owner", decisions for the orchestrator to log. Three gates rerun every claim.
