# Plan: architecture, round 001

Plan step, 4 Dec. Nothing under `docs/` is written yet. Numbers marked "planned" are not measured.

## Do my checks still fit?

No. They dated from round 0. Since then the owner set the architecture rules and the nine security questions (`DONE.md` section 2), 3 GB for the whole stack, bulk upload of more than 1,000 CVs, a link with a password, three views of what is happening, a database that may be wiped at any time, and build and run inside Docker. I reworded six checks, kept one and added seven. The file gained one column, "Guards steps".

| # | Old check | New check | What caused it |
|---|---|---|---|
| 1 | One page shows every part, what it talks to, which parts are mocks | The same page also shows each part's memory limit and the one start command | Owner, 4 Dec: 3 GB for the whole stack. The brief puts the start command on the map |
| 2 | A contract is written before two roles build against it. Measured by contract tests | The same, with what "written" means per round: the table layout now, with AI-result tables open; the API and event contracts in round 002. A paper measure added | `runs/001-contract/plan.md`, hand-offs 5 and 6. No code exists to run contract tests on |
| 3 | One command starts the whole product from a clean copy | One command, on a machine with only Docker, from a clean copy and an empty database. No migration files | `docs/guide.md`: the database may be wiped at any time. Guide section 5: this machine has no Python 3.11, Postgres or Redis |
| 4 | Every flow step hands the next step data that passes a schema check. A failed check stops the step | The five run stages are named. A failed check stops one CV, not the run. Each CV is its own unit of work. A stopped worker picks up again with no CV lost and none paid for twice | Owner, 4 Dec: more than 1,000 CVs. `DONE.md` steps 2 and P4 |
| 5 | Everything the AI writes, a person can edit on screen | The table layout lets a person overrule every AI-written value and keeps both. Built on screen for the criteria and the band | `DONE.md` step 9 and default 2: both values are stored, and a decision cannot be changed. No must step edits a CV profile, so the screen is not needed, but the tables must not rule it out |
| 6 | A note for each choice that differs from the data-room stack: React, FastAPI, PostgreSQL, Redis | The same, and "the data-room design" now also covers the split into services, the monitoring tools and the guest link | Owner, 4 Dec: real operations metrics, and a link with a password. Data room 5.3 names Prometheus, Grafana and OpenTelemetry. Data room 5.4 names a signed guest token |
| 7 | An index-only `CLAUDE.md` per folder | Kept | Nothing changed |
| 8 | None | A status change touches only the link between one CV and one job | Owner's architecture rules 1 and 2 |
| 9 | None | Personal data is tied to one person record and one action erases it | Owner's architecture rule 3, security question 2, step 17 |
| 10 | None | Client behaviour is a module. No client branch in the core. A module reads only its own client | Owner's architecture rule 4, security question 9 |
| 11 | None | The split by client, pod and pay band is enforced by the database for every reader | `DONE.md` default 27, security question 1 |
| 12 | None | The security design note answers all nine questions with a mechanism and a test | Owner, 4 Dec. `STAGES.md` stage 1, exit line 6 |
| 13 | None | Every part has a memory limit. The sum is 3 GB or less, the build counted | Owner, 4 Dec. The 2,304 and 768 split is agent-set |
| 14 | None | The three views read stored data and keep no copy of their own | Owner, 4 Dec: activity log, run inbox, operations metrics |

No shift touches another role's check. Checks 9, 11 and 13 sit beside security 1 and 9, data 2 and infra 2. Those test the running product. Mine test the design.

Not shifted to make a fail pass: no check has run yet.

## What I will change

- `.agents/docs/architecture/CLAUDE.md`: index of the folder, serves check 7
- `.agents/docs/architecture/system-map.md`: parts, what each talks to, mocks, memory per part, the start command, the source of each of the three views, serves checks 1, 3, 13, 14
- `.agents/docs/architecture/tables.md`: the table layout, where each architecture rule is met, AI-result tables marked open, serves checks 2, 5, 8, 9, 10, 11
- `.agents/docs/architecture/mocks.md`: each mock, its contract, its fail switch, serves check 1
- `.agents/docs/architecture/security-design.md`: nine answers, each with a mechanism, a test and its unknowns; the paper walk of step 17, serves checks 9, 11, 12
- `.agents/docs/decisions/CLAUDE.md` and five notes, listed below, serves checks 6, 7
- `.agents/runs/001-contract/architecture-report.md`: paper results per check, decisions, `DONE.md` lines to change, needs from other roles

The rest of this section is the design those files will hold. A fresh agent can build the files from it.

### The stack I lean to

The data-room stack, with one part dropped and two choices added. `DONE.md` default 20 makes it the default, the deploy files already plan for it, and every rule it must meet (row filters in the database, work off the request) is written for it in data room 5.4.

| Layer | Choice | Same as the data room? |
|---|---|---|
| Front end | React 18, TypeScript, built by Vite to static files, baked into the proxy image | Yes |
| Back end | Python 3.11, FastAPI, one codebase and one image, started three ways: `api`, `jobs`, `ai` | Stack yes. Split differs: note 3 |
| Database | PostgreSQL 15, the `pgvector` image so embeddings stay possible | Yes |
| Queue, reuse store, counters | Tables in PostgreSQL. No Redis | No: note 1 |
| CV files | Bytes in PostgreSQL, tied to the person | Not stated in the data room: note 2 |
| Metrics | Prometheus alone. The operations page is our own screen | No: note 4 |
| Guest access | Short link plus password, hashes stored | No: note 5. Owner's rule |
| Reading files | PyMuPDF for PDF, a plain XML reader for Word. Final pick is the AI owner's (scoring question 11) | Yes |

Why no Redis. The queue, the reuse of AI results and the budget guard all need the same thing: one transaction that says "this work is mine, this money is held, this result is stored". PostgreSQL gives that with a row lock and a unique key. Redis would be a second store to erase, reset and keep in step with the first. The work is 1,000 rows, not millions. Undo: the queue sits behind three functions (add, claim, finish); moving them to Redis is about half a day.

Why files in the database. One sweep then erases a person (architecture rule 3). The reset is one wipe. The row filter covers files too. Cost: about 0.2 to 1 GB of database for 1,000 CVs (planned). Undo: two functions, put and get, move to a folder or a bucket.

Why three services from one image. `api` answers people and never calls the AI. `jobs` opens untrusted files and has no way out to the internet and no AI key. `ai` holds the key and the way out, and its database role cannot read raw CV text, identity fields, files or notes. So "what is sent to the AI" and "notes never go to the AI" are database grants, testable in SQL, not promises in code.

Decision notes to write in `.agents/docs/decisions/`:

1. No Redis: queue, reuse and counters in PostgreSQL.
2. CV files kept in the database.
3. One codebase, three services, no LangChain, in place of the data room's four services.
4. Prometheus only, our own operations page, no Grafana and no tracing.
5. A short link with a password in place of a signed guest token (owner's rule).

Each note: options, choice, cost, how to undo.

### Parts and memory

Planned limits, in MB. Each is a hard limit with no swap, as `docs/deploy.md` requires.

| Part | What it does | Limit | Network | Holds the AI key |
|---|---|---|---|---|
| tunnel | Cloudflare tunnel. Exists | 64 | edge | no |
| proxy | Caddy. Serves the built front end, passes `/api` to `api`. Exists | 64 | edge, internal | no |
| deployer | Pulls and redeploys. Exists | 128 | deploy | no |
| api | FastAPI, two processes. Sign-in session, every screen's data, upload intake, guest pages | 320 | internal | no |
| jobs | Reads files, finds duplicates, hides identity, runs module work, sends mock messages, ends links | 512 | internal | no |
| ai | The only part that calls the AI. Builds each request from masked text, holds the budget guard | 160 | internal, egress | yes |
| db | PostgreSQL 15 with pgvector. Every table, the queue, the files | 448 | internal | no |
| metrics | Prometheus, 48 hours kept. Scrapes `api`, `jobs`, `ai`, proxy | 128 | internal | no |
| mocks | Sign-in, HR positions, message box, AI mock. Each with a fail switch | 96 | internal | no |
| Running now | | 1,920 | | |
| Open slot | A small local embedding or name-finding model inside `jobs`, if the AI owner's round 002 numbers pick one. Spare if not | 384 | | |
| Running, most | | 2,304 | | |
| Build container | Only while a deploy builds (`deploy/deployer.sh`) | 768 | | |
| Total | | 3,072 | | |

Rules kept from `docs/deploy.md`: no open ports, all capabilities dropped, read-only file system, pinned images. PostgreSQL runs as its own user with a volume and a temp mount, so it needs no capability. Only `ai` and the tunnel reach the internet.

Not a running part: the front end (static files), the queue and the reuse store (tables).

Start command: `docker compose up --build` at the repo root, with a root compose file that holds the app parts and a local proxy. `deploy/compose.yml` includes it and adds the tunnel and the deployer. First start builds the tables from one schema file as the owning role, then loads the seed. No migrations. Reset is one command inside `api` that drops and rebuilds the tables and clears the mocks. Infra builds both files in round 002 from the system map.

The three views, one source each: the activity log reads the events table, the run inbox reads the run rows, the operations page reads Prometheus counters that each service keeps as it works. Counters carry a run id, a stage, a client code and an outcome, never a person.

### Main tables

Every table that holds client data has a `client_id` and a row filter. Every table that holds anything about a person has its own `person_id` with delete-cascade, so one catalog query lists the erase set.

| Group | Tables | Notes |
|---|---|---|
| Who | `clients`, `units` (a pod or a branch), `users`, `user_units`, `sessions`, `settings` | Seeded. A user has units and a top pay band |
| People | `persons`, `person_keys`, `person_sources` | Identity fields live in `persons` only. `person_keys` holds hashed email and phone for the same-person match. A person can be fenced to one unit |
| CVs | `cvs`, `cv_files`, `cv_text`, `cv_masked` | File hash unique per client. Source, consent time and the original file name on `cvs`. Text by page and line. Masked text with its masking version and counts by kind |
| Jobs | `jobs`, `criteria` | Unit, pay band, text hash, optional HR position. Criteria: kind, tag, level, must or nice, set by AI or person, confirmed by |
| The link | `applications` | One row per CV and job. Status, band, decision, shortlist flag, decision reason. The only table a status change writes |
| Notes and tags | `notes`, `tags`, `tag_links` | On a person, a CV, a job or an application. No grant to the `ai` role or the guest role |
| Sharing | `links`, `shared_views`, `link_answers` | Link: job, level, code hash, password hash, wrong tries, end time, taken back. `shared_views` holds the ready-made anonymous or masked text per application and level |
| Runs | `runs`, `run_items`, `work` | A run has a status per stage. `run_items` hold a number, a stage and an outcome code, no file name. `work` is the queue |
| AI results, open until round 002 | `facts`, `verdicts`, `ai_calls`, `budget`, `eval_runs`, `golden_pairs` | Each result names its prompt, model, tag list and masking version. `ai_calls` stores what was sent and what came back, one person per call. Shapes wait for the AI contract |
| What happened | `events`, `erasure_receipts` | Events are add-only. They carry a random per-person event key, never the person id. Details pass an allow-list per event name |
| Modules | `module_data` | Module, client, key, version, data. A module's own rows (Week 2 design) |

Where each architecture rule is met:

- General core: `persons` have `cvs`; `applications` join one CV to one job.
- Status change: writes `applications` and `events` only. The duplicate check is called from upload intake and nowhere else.
- One person record: the `person_id` cascade above, plus files in the database.
- Modules: code under `modules/<client>/`, registered for one client, handed a database session already locked to that client. Own data in `module_data`.
- Nothing locked in: one schema file, rebuilt from nothing.

### The nine security answers I intend

| # | Question | Mechanism | Test |
|---|---|---|---|
| 1 | Where the split is enforced | PostgreSQL row filters, forced on every client table. Services log in as a role with no rights, then take a role per transaction: user, guest, jobs, ai. One core function sets the facts for the transaction: client, units, top pay band, link and level. Jobs carry unit and pay band; tables under a job inherit the job's filter. No client set means no rows. A refused look-up asks a narrow function "does this exist outside your scope?" and stores a blocked-access event; the user sees the same "nothing found" either way | Plain SQL as each seeded user and as a guest: rows of another client, unit or pay band: 0. A catalog query lists client tables with no forced filter: 0 |
| 2 | Personal data and erasing | Personal data sits in the people, CV, link, notes, sharing and AI-result tables, all with `person_id`. One database function deletes the person row; the cascade removes the rest; it writes a receipt of counts with no person id. Free text with no person tie (job notes) is searched for the person's name, email and phone and the matches are blanked, counted on the receipt. Cannot be reached: text already sent to the AI provider (how long it is kept: unknown, range 0 to 30 days or more, the AI owner checks), proxy and container logs (ids and addresses only, 30 MB per part, rotate), the browser's own copies, the folder the real CVs were uploaded from, any recording. Backups: none are taken | Erase, then search every table for the id, the event key, and the planted name, email and phone: 0 rows. The catalog query for tables with personal columns and no `person_id`: 0 |
| 3 | What is sent to the AI | Only `ai` can reach the provider, and its role can read only `cv_masked`, `criteria`, `facts` and its own tables. One person per call. Never sent: files, file names, raw text, notes, tags, source, pay band, client name. Identity is found with no AI call in three layers: patterns (email, phone, ID numbers, links, dates of birth, addresses, pay); the person's own known values from the upload and the CV header, replaced everywhere in every spelling, with and without tone marks; a list of Vietnamese family, middle and given names. A last scan blocks the call if a known value is still there. Employers stay visible to the AI and are hidden only on a client link, using the employer fields of the stored profile plus company-word patterns, so step 12 needs no AI call. Miss rate on the real CVs: unknown. My guess before tuning: 0 to 5% for emails, phones and IDs, 5 to 25% of name mentions. Measured in round 002 against an answer key | Scan every stored request in `ai_calls` for the planted details: 0. SQL as the `ai` role on `cv_text`, `persons`, `notes`, `cv_files`: refused |
| 4 | AI results per client | Every result row has `client_id` and the row filter. Every reuse key starts with the client. The same CV at two clients is read twice and paid twice | Load one CV for both clients: two reads, two usage events. As client A, rows of client B: 0 |
| 5 | The link | Code: 10 letters and digits, about 59 bits. Password: 12 characters in three groups, about 60 bits, made by the server, shown once. Stored: a keyed hash of the code, a slow salted hash of the password. 5 wrong tries lock the link, counted per link. Ends at 72 hours. Can be taken back. After the password, a guest session tied to that link. The guest role can read only `shared_views` for that link's job at that link's level, and write only its own answers. A forwarded link with its password gives the same view until it ends, and nothing more. The password is never in an address. The mock message box holds the password in clear, as a real message service would; it is cleared on reset | SQL as the guest role on any other table: refused. Another link's rows: 0. Wrong password 5 times, an ended link, a taken-back link: refused, one event each |
| 6 | The public site | Anyone may use the seeded users, upload and spend inside the $10 guard (default 28). Limits, agent-set: 10 MB and 30 pages a file, PDF, Word or text by content not by name, 95 MB a request, 1,500 files a run, two runs at a time per client, a daily AI cap as a seeded setting. A ZIP is spooled to disk, never unpacked in the request; nested archives, encrypted files and macro files are refused; names inside a ZIP are never used as paths. Files are opened only in `jobs`, with no internet, no key, a time limit per file. An original file is only ever sent as a download. The budget guard holds money before each call in one row update, so 20 workers cannot overspend | One test per refused kind. A file that expands past the limit is stopped. 20 workers at the limit: spend stays at or under $10 |
| 7 | A hidden instruction in a CV | CV text goes last, fenced, with line numbers, as data. The reply must fit a fixed shape of choices and line numbers. Code works out the band and pulls each quote from stored text, so the AI cannot write either. One person per call, so one CV cannot move another. Invisible text is dropped when the file is read, and counted. No tools on the call | The hidden-instruction CVs keep their golden band. Every quote is found in the stored text |
| 8 | Logs, events, metrics, notes | One function writes events. Details must pass an allow-list: ids, counts, choices, numbers. Events use the event key, which dies with the person. Logs use the same allow-list and never hold a request body. Metric labels are run, stage, client code, outcome. Notes are in one table with `person_id` where they are about a person, no grant to `ai` or guest, erased by the cascade | Scan events, logs and metric labels for planted details: 0. SQL as `ai` and as guest on `notes`: refused |
| 9 | Client modules | A module gets a session already locked to its client by the core. A module that opens its own session has no client set and reads nothing. Module code may import only the core's module interface; a lint enforces it. This stops mistakes. It does not stop hostile module code in our own process; that needs a process and a database role per client, which is not built | Run each handler with another client's rows present: 0 read. Lint hits: 0 |

Known limit I will write down, not hide: all three services share one database password and switch role per transaction. That guards against mistakes, not against a service that has been taken over. One password per service needs three new secrets on the node, which is an owner action.

### Paper walk of step 17, first pass

Deleted by the cascade: `persons`, `person_keys`, `person_sources`, `cvs`, `cv_files`, `cv_text`, `cv_masked`, `applications`, `notes` and `tag_links` about the person, `shared_views`, `link_answers`, `facts`, `verdicts`, `ai_calls`, `golden_pairs`, any embedding rows. Blanked: matches in job notes. Emptied: the upload spool, already empty after each run. Kept, with no tie left: `events` (event key only), `run_items` (CV link set to empty), `erasure_receipts`. Out of reach: listed under question 2.

### Unknown, with a range

- Node memory and disk. No source says. The node is a Raspberry Pi 5 (`deploy/compose.yml`). Infra reads it on the node.
- Whether the 3 GB counts the build container. Assumed yes.
- Whether one request through Cloudflare may pass 100 MB. Not in any source. The plan keeps every upload request under 95 MB, so a run takes many requests.
- Every memory limit above. Planned. First measured at stage 2.
- Name miss rate, and how long the provider keeps sent text: see questions 2 and 3.

## What this plan rests on

Two questions and the open one. The stack rides on the open question: it is the default in `DONE.md`, and what could break it is the node, which that question names.

| # | Assumption | Outside question (neutral, no hint of the plan) |
|---|---|---|
| 1 | Five facts set per transaction (client, units, top pay band, link and level, database role) are enough for the database to keep every reader inside its limits | In the product `.agents/DONE.md` describes, who or what reads stored data (each user type, link guests, background jobs, client modules, pages of numbers and logs)? For each, what must it never see, and which source says so? |
| 2 | Everything about a person lives in database rows tied to the person record, so one delete erases it, and what is left over is short and known | After step 17 in `.agents/DONE.md` erases a person, where could anything about that person still be held? Use `.agents/DONE.md`, `docs/` and `deploy/`. For each place, can the product reach it? |
| 3 | The plan reaches the goal: the data-room stack without Redis fits the node, and the note stands up to attack | What would make this fail: a stack, parts, tables and a security note answering the nine questions in `.agents/DONE.md` section 2, built and run in Docker inside 3 GB on the node in `docs/deploy.md`? |

## Outside answers

Added by the orchestrator. The role does not edit this part.

| # | Answer | Source |
|---|---|---|

## Settled plan

| # | Answer agrees with the plan? | What I changed, or why I kept it (with source) |
|---|---|---|

Final list of changes, for the builder:

