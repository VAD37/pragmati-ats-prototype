# Report: architecture, round 001

Build step, 4 Dec. Paper only: no code exists, so nothing ran against code. The outside-question and settle steps were skipped (owner, speed mode); the three questions are answered inside the security note and marked "not checked by an outside reader".

## Check results

Counted by a script over the written files, 4 Dec:

```
question 1..9: mechanism, test                      -> 9 of 9
tables in the layout                                 -> 54
tables with person_id (or persons)                   -> 22
personal tables not named in the step 17 walk        -> 0
limits: tunnel 64, proxy 64, deployer 128, api 320, jobs 512, ai 160, db 448, metrics 128, mocks 96
  sum 1,920 + open slot 384 = 2,304 + build 768 = 3,072 MB
files under docs/ written: 16, first line "Agent draft." on all
events: 43      route rows: 63      must steps with no route row: 0
must steps with no event of their own: 18, P1, P2, P3 (they only read)
folders to 4 levels: 33, missing CLAUDE.md: 12 (none in .agents/docs/architecture or .agents/docs/decisions)
```

| # | Check | On paper | In code |
|---|---|---|---|
| 1 | System map | pass. Parts on the page with no memory limit: 0 | waits: no compose file yet |
| 2 | Contracts written first | pass. Tables the AI contract (section 8) and the criteria name that are missing from the layout: 0. The API and event contracts are written a round early | waits: contract tests |
| 3 | One start command, no migrations | not a paper check. The command is named; migration files planned: 0 | waits |
| 4 | Schema check at each hand-off, each CV its own work | pass. Hand-offs with no named schema: 0 of 7 (`system-map.md`, section 4) | waits: the stop-the-worker test |
| 5 | A person can overrule every AI value | pass. AI-written columns with no person value and no overrule row: 0 (`tables.md`, section 6) | waits |
| 6 | A note per difference from the data-room design | pass. Differences 8, notes 8 | none |
| 7 | Index-only `CLAUDE.md` per folder | **fail**. 12 folders have none: `.agents/local`, `.agents/runs/000-flow-triage`, `.agents/runs/001-contract`, `.claude`, `evals/prompts`, `evals/spike` and 3 under it, `fixtures`, `fixtures/cvs`, `fixtures/cvs/lib`. None is mine. `docs/CLAUDE.md` does not list `.agents/docs/decisions/` yet (orchestrator, hand-off 3) | same script |
| 8 | A status change writes one row | pass. One table, `applications`; no copy of a CV per job; the duplicate check is called from upload only | waits |
| 9 | Personal data on one person record | pass, with one gap said in the note: after a reset, stored AI replies are kept with no person tie until the same CV comes back | waits |
| 10 | Client behaviour is a module | pass (design) | waits |
| 11 | The split is enforced by the database | pass. Tables with client data and no row filter: 0 | waits |
| 12 | Nine security answers | pass. 9 of 9 have a mechanism and a test | waits: the security owner's paper attack |
| 13 | Memory limits add up to 3 GB or less | pass. 2,304 MB running at most; 3,072 MB with a build | waits: the node. Risk below |
| 14 | Three views, one source each | pass (`system-map.md`, section 6) | waits |

Count: 12 pass on paper, 1 waits wholly for code (3), 1 fails (7, other roles' folders). 11 checks have a code, node or attack part still to run.

Done-when lines of the brief:

- Nine questions, each with a mechanism and a test: 9 of 9 (`security-design.md`, section 2).
- Step 17 paper walk names every table and store: 22 rows, 22 of 22 personal tables named, plus the spool, the spend file, Prometheus and the mock message box (section 3).
- Each `DONE.md` architecture rule and where it is met: `tables.md` section 5, pointed to from the note's section 4.
- Planned memory: 2,304 MB running, 3 GB or less.
- A note per difference: 8 of 8 (`.agents/docs/decisions/`).

## Checks I shifted

None in this step. The 13 shifts of the plan step are in `architecture-plan.md` and still need copying to `decisions.md`.

For my next plan step: check 13 says "with the build container counted"; the orchestrator ruled the build is extra. It passes either way today (3,072 MB).

## What changed

- `.agents/docs/architecture/tables.md`: 54 tables in two schemas, database roles and row filters, 11 functions, where each rule is met. AI-result tables fitted to the AI contract and closed.
- `.agents/docs/architecture/security-design.md`: who reads stored data, nine answers, the step 17 walk, three own questions, what is left out.
- `.agents/docs/architecture/system-map.md`: stack, parts and memory, what might not fit on the arm64 node and the way out, how a run moves, modules, views, folders by role, commands, how a commit goes live.
- `.agents/docs/architecture/api.md`: 63 route rows for all 23 must steps, shapes for slice A, error codes.
- `.agents/docs/architecture/events.md`: 43 events with fields and steps, the usage event, four script checks.
- `.agents/docs/architecture/mocks.md`: four mocks, contracts, fail switches, who can reach them.
- `.agents/docs/architecture/CLAUDE.md`, `.agents/docs/decisions/CLAUDE.md`: indexes.
- `.agents/docs/decisions/001` to `008`: one note per difference.
- `.agents/checks/architecture.md`: four lines added to "Watch for".

## Decisions I made

Where the build differs from my plan, it is marked "changed".

- **The AI service has its own database login** (changed; the plan had one password for all): its fall-back password is `REDIS_PASSWORD`, already on the node and now unused. So a taken-over `ai`, the only part with a way out, cannot read raw CVs. Undo: one login for all.
- **A `keep` schema that the reset does not empty** (new): AI spend, stored AI replies, the golden set, evaluation runs. Why: `STAGES.md` says repeat runs on the live site cost $0, and the $10 has no tolerance. The reset cuts the person tie and the request text and keeps the reply; the same CV coming back ties it again. Undo: `reset --all`, or move the tables back to `public`.
- **Spend is also written to a file on its own volume** (new): a database wipe must not forget money spent. `evals/ledger.jsonl` is loaded as spent at each start. Undo: drop the volume.
- **Employers are replaced before the AI, by kind where known** (changed; the plan sent them): follows the AI contract, question 6. Best effort, by company words and a seeded list.
- **The anonymous level shows the short CV and quotes, never the full text** (changed): fewer places for a name or an employer to slip through, and step 12 needs no AI call. The masked level shows the full text with ID number, phone and pay hidden. Undo: render the masked lines at that level instead.
- **The link code rides after `#`** (new): it never reaches a server log. The page posts code and password in a body. Undo: put it in the path.
- **The reset is a command on the node, not a route** (changed; the plan ran it inside `api`): the site is public, so a route would let anyone wipe the demo. Undo: add an admin route.
- **`init` rebuilds `public` when `db/schema.sql` changes**: no migrations. A push that changes the schema wipes demo data on the live site. Undo: make the rebuild a manual command.
- **Modules run inside the transaction of the event**, in a savepoint (changed; the plan left it open): a Silico fence is in place before the next search, with no race. Undo: run them from the queue.
- **Uploads: one file or one ZIP per request, raw body, written to a spool volume as it arrives**: this is what makes 250 ms possible; `api` never opens a file. A ZIP over 95 MB is refused with a plain message. Way out if the 1,000-CV ZIP passes 95 MB: send it in parts.
- **Events hold no free text**: a decision's reason and a reviewer's comment live on rows tied to the person; the event holds the length. Events name a CV by an event key, never by an id.
- **Usage events are rows of `keep.ai_usage`, not of `events`**: one source for every cost on screen.
- **Mocks run from the same image**, and the AI mock speaks the provider's request shape over HTTP, so `ai` has one code path. Only `GET /mock/messages` is reachable from the internet.
- **Password hash is scrypt from Python's standard library; Word is read with Python's own ZIP and XML**: two fewer packages to find for arm64.
- **Agent-set numbers**: upload limits (security question 6), 20 wrong codes per address in 10 minutes, 60 minutes idle for a guest, 20 seconds per file, text under 4 points dropped, slow mock 5 seconds, every memory limit.
- **Recruiter tags and the AI's tag list are two tables**, `tags` and `skill_tags`.

## `DONE.md` lines that should change

| Line | Change | Why |
|---|---|---|
| Default 20, and the "3 GB" bullet in section 2 | Name the stack: React 18, FastAPI on Python 3.11 as api, jobs, ai and mocks from one image, PostgreSQL 15, no Redis, files in PostgreSQL, Prometheus only. The running stack is 3 GB or less; the 768 MB build container is extra. The Pi 5 has 4 GB, about 2 GB free | Orchestrator's ruling; decisions 001 to 004; the measurement in `decisions.md` |
| Default 23 | Add: the code is 10 characters and rides after `#`; the password is 12; wrong tries are per link and never reset; a guest session idles out at 60 minutes | Security design, question 5 |
| Default 24, step 12 | The anonymous level is the short CV with quotes, not the CV text. The masked level is the full text with ID number, phone and pay hidden. The original level is offered to nobody until should step 1 | Security design, questions 3 and 5 |
| Step P5, and a new default | The reset is one command on the node. It keeps AI spend, stored AI replies and the golden set. A push that changes the schema file wipes the live demo data | `STAGES.md` pass lines; `docs/guide.md` |
| Default 28 | Add the upload limits, and: the budget can be lowered from the site, never raised above `AI_BUDGET_USD`; the mock message box is open to anyone on the demo site | Security design, questions 5 and 6 |
| Step 2, stored proof | "Accept time" is from the last byte arriving to the answer leaving | A 95 MB body cannot arrive in 250 ms |
| Steps 9 and 14, stored proof | The reason and the comment are stored on rows tied to the person. The event holds role, old and new value | Security question 8 |
| Default 12 | Employers: replaced before the AI by kind where known, best effort; hidden fully on a client link | AI contract, question 6 |
| Default 47 | The short line needs one new field in the read call's reply | The AI contract's read schema has none yet |
| Section 6 | Add what decision 008 leaves out | Data room 5.4 |

## Pushback

- Clash: my check 12 (events hold no personal data, security question 8) against `.agents/docs/product/criteria.md`, steps 9 and 14, which list "reason" and the reviewer's comment as event fields.
- I need: no free text in an event, because events are kept after an erase (`DONE.md` step 17, step P1). The other side needs: a stored, unchangeable reason and comment (`DONE.md` step 9).
- I would accept: the criteria say "decision event (role, old value, new value) and a stored reason". `decisions` is add-only, so the reason cannot be changed.
- Breaks if I lose: a recruiter types a name in a reason, and it stays in the events after that person is erased.
- Meanwhile I did: wrote the event without the text and the `decisions` table with it. Cheap to undo: one key on one event.

## Needs from other roles

- **Security**: attack `security-design.md`. Worth a look first: the kept AI replies after a reset (question 2), the shared login of `api` and `jobs` (question 1), `hidden_match` as a yes-or-no oracle, the open mock message box. Blocks my check 12.
- **Infra**: root `compose.yml` and `Dockerfile`, `deploy/compose.yml` including it, the front-end stage in the proxy image, images built one at a time. Check each image for arm64. Read memory and disk on both nodes. Add `DB_PASS_APP` and `DB_PASS_AI` to the node's `.env` (the fall-backs work until then). Fix the stale "1 GB" lines in `deploy/`. Blocks checks 1, 3, 13.
- **Data**: `db/schema.sql` and `db/keep.sql` from `tables.md`; the seed (users, units, pay ranks, settings, sources, reviewers); SQL tests of the row filters. Blocks checks 8, 9, 11.
- **AI**: add `short_line` to the read schema (`DONE.md` line 47). Keep the golden set's results as files under `evals/` too, so a lost volume does not cost $2 again. Say how long the provider keeps what is sent. Seed a skill tag list per client. The contract's "AI calls" is two tables here (`keep.ai_calls`, `keep.ai_usage`), a fact stores line ids and the quote is copied on read, and `pod_id` is `unit_id`.
- **Backend**: the masker's lists (Vietnamese names, company words, employers with their kind). Its miss rate is the largest unknown.
- **Test data**: planted employers and pay figures in the manifest, beside names, phones, emails and ID numbers; an answer key for the 25 real CVs.
- **Test**: add architecture checks 8 to 14 to `tests/checks/guards.json` with the steps in my checks file. Contract tests under `tests/api/`, SQL tests under `tests/sql/`.
- **Product**: the pushback above; the plain messages for the error codes in `api.md`, section 4.
- **UI**: the guest page at `/r#<code>`; a front-end build that fits a 512 MB Node heap.
- **Orchestrator**: add `.agents/docs/decisions/` to `docs/CLAUDE.md` and fix its line for `.agents/docs/architecture/`; copy the plan's check shifts and the decisions above to `decisions.md`.

## For the owner's inbox

None. Nothing here is on the owner-only list. The two new database passwords fall back to secrets already on the node, so no owner action is needed to start.
