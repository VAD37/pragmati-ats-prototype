# Working checks: Architecture owner

Guidelines drafted by agents. They are not rules and they are expected to shift. This role rewrites them when the goals, the project or the data room change (`../GUIDE.md`, section 3).

Last reviewed: round 001, plan step, 4 Dec. Checks 1 to 6 reworded, checks 8 to 14 new, check 7 kept. None has run against code yet. Each shift, with its cause, is in `../runs/001-contract/architecture-plan.md`.

## Checks

"Guards steps" names the must steps in `../DONE.md` section 3 that fail if the check fails.

| # | Check | How it is measured | From | Guards steps |
|---|---|---|---|---|
| 1 | One page, the system map, shows every part, what it talks to, which parts are mocks, the memory limit of each part, and the one start command | Count parts in the compose files or the code that are not on the page, and parts on the page with no memory limit. Target 0 | general. Owner, 4 Dec (3 GB) | none |
| 2 | A contract is written before two roles build against it. Round 001: the table layout, with the AI-result tables marked open. Round 002: the API and event contracts | On paper: every table another role's brief or contract names is in the layout. Missing: 0. In code: contract tests pass. Mismatches: 0 | general. `../runs/001-contract/plan.md`, hand-offs 5 and 6 | none |
| 3 | One command, on a machine with only Docker, builds and starts the whole product from a clean copy of the repo and an empty database. There are no migration files. The tables are built from nothing | Run it on a clean copy with no Python, Postgres or Redis installed. Manual steps: 0. Migration files: 0 | general. `docs/guide.md` (the database may be wiped at any time). Guide, section 5 (Docker) | P5 |
| 4 | Each stage of a run (received, read, identity hidden, screened, done) hands the next one data that passes a written schema check. A failed check stops that one CV with a plain message, and the rest of the run goes on. Each CV is its own unit of work, so a run of more than 1,000 never sits in one request or one transaction | Count hand-offs with no schema check: 0. Stop the worker in the middle of the 1,000-CV run and start it again: the run finishes, CVs lost: 0, stored AI usage for the same CV and purpose: 1 at most | owner. `DONE.md` steps 2 and P4 | 2, 4, 5, P4 |
| 5 | The table layout lets a person overrule every value the AI writes, and keeps the AI's value beside the person's. No value can be set only by the AI. On screen this is built for the criteria and the band | Count AI-written columns with no person-set twin and no overrule row. Target 0 | owner. `DONE.md` step 9 and default 2 | 1, 9 |
| 6 | Each choice that differs from the data-room design has a short note: options, choice, cost, how to undo. This covers the stack (React 18 with TypeScript, FastAPI on Python 3.11, PostgreSQL 15 with pgvector, Redis 7), the split into services, the monitoring tools (Prometheus, Grafana, OpenTelemetry) and the guest link (a signed token in the data room) | Count differences with no note. Target 0 | data room 5.1, 5.3 section 3, 5.4 section 2.1. `DONE.md` default 20 | none |
| 7 | Every folder, down to 4 levels from the root, has its own index-only `CLAUDE.md`, and the index above it lists it | Script over the folders in git. Missing or unlisted: 0 | `docs/working-agreements.md`, the one MUST line | none |
| 8 | A status change on a job changes one row: the link between that CV and that job. That row holds the status, the band, the decision and the shortlist flag. The change never copies the CV and never runs the duplicate check. Duplicates are checked at upload only | On paper: the layout has one such table and no copy of a CV per job. In code: change a status, then count rows changed outside that table and the event table: 0. Duplicate checks run: 0 | owner, 4 Dec. `DONE.md` section 2, architecture rules | 3, 9, 16 |
| 9 | Every table and store that holds personal data is tied to one person record, and one action erases them all | On paper: the walk of step 17 names every table and store. Tables that hold personal data with no tie to the person record: 0. In code: erase one person, then search every table and store. Rows left: 0. One receipt with no personal detail | owner, 4 Dec. `DONE.md` step 17, security question 2 | 17 |
| 10 | Client behaviour lives in an add-on module that listens to events. The core has no branch on a client. A module reads and writes only its own client's data | Search the core code for a client's name or id. Hits: 0. Run each module's handler while another client's data is in the database. Rows of the other client it can read: 0 | owner, 4 Dec. `DONE.md` section 2, security question 9. Week 2 ADR | 1, 11, 12, 16 |
| 11 | The split by client, pod and pay band is enforced by the database on every query, for every reader: signed-in users, link guests, background work and modules. A query with no client set returns nothing | List tables that hold client data and have no row filter: 0. As each seeded user and as a link guest, straight in the database: rows of another client, pod or pay band returned: 0. With no client set: 0 rows | `DONE.md` default 27, security question 1. Data room 5.4, section 2.3 | 11, 14, 15, P1 |
| 12 | The security design note answers each of the nine questions in `DONE.md` section 2 with a mechanism and a way to test it. A missing fact is written "unknown" with a range | Count questions with no mechanism or no test: 0. After the security owner's paper attack, holes left open on a must step: 0 | owner, 4 Dec. `STAGES.md` stage 1, exit line 6 | 4, 10, 11, 12, 13, 14, 15, 17, P1 |
| 13 | Every part has a hard memory limit. The limits add up to 3 GB or less, with the build container counted. Agent-set split: 2,304 MB for the running parts, 768 MB for a build. No part is killed for memory during the 1,000-CV run | Add up the limits in the compose files and compare with the system map. During the 1,000-CV run, parts killed for memory: 0 | owner, 4 Dec (3 GB). `docs/deploy.md` (the build container). The split is agent-set | P2, P4 |
| 14 | The three views read stored data and keep no copy of their own. The activity log reads the stored events. The run inbox reads the run rows. The operations page reads counters kept by the running services | On paper: the system map names the one source of each view. In code: for the last run, the three views show the same counts as the stored events. Differences: 0 | owner, 4 Dec. `DONE.md` steps 2, P1 and P2 | 2, P1, P2 |

Only systems outside the product are mocked. The front end, back end and database are real (`docs/working-agreements.md`). The guest link is built for real. Of the ways in, only sign-in is mocked (`DONE.md` default 11).

Checks 9, 11 and 13 sit beside the security owner's checks 1 and 9, the data owner's check 2 and the infra owner's check 2. Those roles test the running product. These checks test that the design leaves no gap for them to find.

## Watch for

- Adding a part because it is common, not because a criterion needs it.
- Contracts that live only in one agent's head.
- A flow step that works only when the AI ran before it.
- A second store (a cache, a file folder, a search index, a message box) added without adding it to the erase walk and to the reset.
- A table that holds personal data and reaches the person record only through a chain of other tables. The erase walk misses it.
- A design fact taken from memory instead of a source, such as an outside service's limits or how long it keeps data. Write "unknown" and a range.
- A number in the memory budget that nobody measured. Mark it planned until the node shows it.
- A reset or a database wipe that forgets something paid for: AI spend, stored AI replies, the golden set. The round 001 plan missed it. Anything bought with the $10 lives in the `keep` schema, and spend is also in a file on its own volume.
- A service that must write one column on a table it may not read, such as the draft state of a job for the AI service. Put the column on a small table that service may see.
- Facts about the node that sit only in `.agents/decisions.md` (4 GB in all, about 2 GB free on the Pi 5). Read that file from the bottom before sizing anything.
- A function that runs with the owner's rights and does not check the ids it is given. Owner's rights skip the row filters. Round 002: no function made a link, so the level check had no home, and any user could set a fence.
- A filter that is "client only" on a table that sits under a job, a person or a unit. Round 002: the job text, notes, events and the kept results were all too wide. A catalog query does not see this; a row count per seeded user does.
- A secret that has to cross from one part to another through the queue. Let the part that makes it use it. Round 002: the link code and password.
- A database step that PostgreSQL does not allow where the design puts it. Round 002: a vacuum by a role that does not own the table, and a vacuum inside a function.
- A refusal a user can read back, in the log or in a counter. It turns a search into a yes-or-no question about hidden data.
- Another role's contract that landed after the plan. Round 001: the AI contract masks employers before the AI, and the plan did not. Read `.agents/docs/ai/` and `.agents/docs/product/` fresh at the build step.
