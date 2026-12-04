Agent draft.

# Core and schema review (part B)

Cold reviewer, 4 Dec. `db/schema.sql` and `db/keep.sql` as last changed in commit `a4c32b3` (unchanged while I read). `app/` and `web/` as in the working tree, now commit `42f58dd`. I changed no code and ran nothing against a database. "Measured" means counted by a command or read at the line given. "Inferred" means reasoned from what I read.

The measure is the owner's, `DONE.md` default 70: a made-up third client is added with rows and settings only, and the story runs. Part A (stack and tooling) is in `stack-review.md`.

## 1. Verdict

1. **The claim is true in a few places, not across the schema.** No table is built for a pilot. The pilot shape sits in 3 check constraints, 2 columns, 1 function, 3 grant lines, 3 calls of the module interface, 1 core route and 1 word list in the UI.
2. **No client is named anywhere in the core.** `carbon` and `silico`: 0 hits in `db/schema.sql`, `db/keep.sql` and `app/` outside `app/modules/`. The `clients.code` check that `vision.md:38` complains about is already gone (`db/schema.sql:86`).
3. **A third client fails today on its first seed row.** A unit kind other than pod, branch or head office is refused (`schema.sql:98`). A reviewer role other than the two pilots' is refused (`schema.sql:172`, `574`).
4. **The schema also lags the owner's own newer rules.** Units have no parent (default 62 wants branches grouped under main branches). Reviewers have no unit and no order (default 67). Seven functions still split recruiter from admin (default 68). So the schema must change anyway.
5. **It is not a rewrite.** About 45 of 54 tables need no change. The fix is 3 loosened checks, 1 rename, 1 column turned into a table, 2 additions, and 4 pilot-named calls moved out of the core. One schema push, at the slice A boundary.

## 2. What was measured

| Thing | Count | Pilot-shaped | Evidence |
|---|---|---|---|
| Tables | 47 in `public`, 7 in `keep` | 0 whole tables | `grep -c '^CREATE TABLE'` |
| Check constraints | 59, of which 44 are value lists | 3 | `grep -c 'CHECK ('`; lines 98, 172, 574 |
| Functions | 48 | 1 whole (`fence_person`), 4 with a pilot clause inside | `grep -c '^CREATE FUNCTION'` |
| Row filters | 63 in `public`, 6 in `keep` | 0. All read the client, the user's units, a rank, or a visibility function | `grep -c '^CREATE POLICY'` |
| Grant lines | 47 | 3 (`r_module` on the fence column and on pay bands) | lines 1191 to 1193 |
| Database roles | 6 roles, 3 logins | 0. They are named for parts of the system, not for clients | lines 15 to 41 |
| Settings keys | 13 per client | 0. All general | `db/seed/030_settings.sql:6-31` |
| Client names in schema or core code | 0 | | `grep -iE 'carbon\|silico'` |
| Pilot words in `db/schema.sql` | 31 hits: fence 21, reviewer roles 4, `hr_position` 2, unit kinds 3, `demo_lead` 1 | | `grep -oiE` on the word list in section 6 |
| Pilot words in core `app/` | `hr_position` 23, `fence_person` 7, `demo_lead` 1 | | same scan, leaving out `app/modules/` |
| Pilot words in `web/src` outside the fake | 30 hits in 10 files (39 when `pay_*` and `hr_system` are counted too) | | same scan |
| Shared share of `app/` | 98.8% (70 of 5,865 lines are in `app/modules/`) | | line counts |
| SQL test call sites | 205 `t_check(` in 4 files | 33 name a pod, branch, fence or reviewer; 20 name pay | `grep -c 't_check('` |

The 98.8% is true and misleading. It counts where code lives, not whose shape it has. A core function called `fence_person` that only a module may call counts as shared.

## 3. The classes, item by item

Class A: general, any ATS client needs it. Class B: a general mechanism filled with pilot rows (fine). Class C: pilot-shaped.

### Class C: pilot-shaped (14 items)

| # | Item | Where | Why it is pilot-shaped |
|---|---|---|---|
| 1 | `units.kind` allows only `pod`, `branch`, `head_office` | `db/schema.sql:98` | The three words are Silico's and the bank's. A department, region, store or account is refused |
| 2 | `reviewers.role` allows only `bank_manager`, `client_manager` | `schema.sql:172` | One role per pilot, by name |
| 3 | `links.reviewer_role`, the same list | `schema.sql:574` | Same |
| 4 | `jobs.hr_position_id` | `schema.sql:183`; searched at `1779` | Named for the bank's HR system. The idea (this job's id in the client's own system) is general; the name is not |
| 5 | `persons.fenced_unit_id` | `schema.sql:286`, `290` | Exists for Silico's "accepted by one pod, hidden from the others". Holds one unit only |
| 6 | `fence_person()`, callable by a module only | `schema.sql:1928-1940`, grant `1963` | A core function whose only caller is one client's module |
| 7 | `r_module` may read and change `persons.fenced_unit_id` | `schema.sql:1192-1193` | The module role's rights were cut to fit Silico's module |
| 8 | `r_module` may read `pay_bands` | `schema.sql:1191`, policy `1060` | Cut to fit the bank's module |
| 9 | The fence clause in `person_visible`, `split_person`, `_hidden_reason` | `schema.sql:1021`, `1912-1913`, `1762`, `1788` | Follows from item 5 |
| 10 | Event `person.fenced` | `schema.sql:910` | Follows from item 6 |
| 11 | `clients.module`: one module name per client | `schema.sql:88` | The Week 2 notes say one module per client need, so many per client (`raw.md`, "Adapter Modules") |
| 12 | The module interface has `hr_position()`, `pay_band_codes()`, `fence_person()` | `app/core/module_api.py:41,50,53`; `app/core/modules.py:41,65,79` | 3 of its 7 calls serve exactly one pilot each. A third client's module cannot call its own outside system without a core edit |
| 13 | The bank's HR connector is core code | `app/core/modules.py:41-50`; route `app/api/jobs.py:115-131`; field named in `app/core/ops/jobs.py:87-101`, `230-234` | The core calls `/mock/hr/positions` and knows the HR system's field names (`org_unit_id`, `grade`) |
| 14 | The UI's words for a unit are a list in code | `web/src/ui/brand.tsx:30-34`; `hr_system` flag and `hr_position_id` in `web/src/api/types.ts` and 5 screens | Default 62 says the word comes from a setting |

One more, demo-shaped and not pilot-shaped: `session_users()` sorts on `user_type <> 'demo_lead'` (`schema.sql:1341`).

### Class B: general mechanism, pilot data (fine as built)

| Mechanism | Where | Pilot data |
|---|---|---|
| The unit wall: a user sees jobs, notes, tags, runs and events of their own units | `units`, `user_units`, `ctx_units()`, `job_visible` (`schema.sql:1002-1009`), policies `1091-1127` | Silico's pods, the bank's branches |
| The rank ceiling: a job above the user's rank, and people only on such jobs, are hidden | `pay_bands` (`104-113`), `users.pay_top_rank` (`123`), `jobs.pay_rank` (`188`), `ctx_pay()` (`73`), `jobs_pay_rank` trigger (`944-958`), `person_visible` (`1016-1032`) | The bank's 4 bands. Silico has none and is untouched |
| Link levels and what each hides | `links.level` (`572`), `shared_views`, settings `link_levels_offered`, `level_hides` | Bank: masked and anonymous. Silico: anonymous only |
| Per-client settings | `settings` (`149-156`), 13 keys | Idle minutes 15 and 30, "Ready for HR" and "Interview", colours, upload limits |
| Module data | `module_data` (`841-853`), as the Week 2 database picture | The bank's HR positions (`db/seed/060_hr_positions.sql`) |
| Skill tags, sources, recruiter tags | `skill_tags`, `sources`, `tags` | Each client's lists |
| Outside reviewers with no account | `reviewers`, `links`, `guest_sessions`, `link_answers` | One reviewer per pilot (`db/seed/020_users.sql:74-76`) |

The rank ceiling is named "pay" in 41 lines of the schema. Pay grades are a general HR idea, not a bank one, so I class it B. Its limit is that there is only one such ladder per client.

### Class A: general (everything else)

People and CVs (11 tables), jobs and criteria (3), applications, verdicts and decisions (3), notes and tags (3), runs, uploads, items and the work queue (4), AI results (5), events and their key list (2), sessions (2), erasure receipts, recent views, meta, and all 7 `keep` tables. Also the 6 database roles, the add-only guards, the event writer, the queue functions, the link functions, the erase and split functions.

### General, but too narrow for the owner's newer rules (not pilot-shaped)

| Limit | Where | Which rule it misses |
|---|---|---|
| Units are a flat list: no parent | `schema.sql:93-102` | Default 62: 42 branches grouped under main branches |
| Reviewers have no unit, no order, no "what they see" | `schema.sql:168-176` | Default 67: every unit names who checks its shortlists, in what order, at what level |
| Staff roles are fixed in the schema and in 7 function guards | `schema.sql:120`; `_need_user` at `1422`, `1448`, `1461`, `1665`, `1730`, `1823`, `1905`; policies `1144-1146` | Default 68: one kind of staff user |
| One AI budget row for all clients | `db/keep.sql:57-65` | Not a rule yet. A third client would share the pilots' budget |
| Module handlers run only for events the `api` writes | `system-map.md:112` | Planned for slice B (the outbox) |

## 4. A third client tomorrow

What must change in `db/schema.sql` or core `app/` today. "Rows" means it already works with seed rows and settings. Inferred from the constraints and code; I did not run it.

| Need | Hospital group, departments | Staffing agency, client accounts | Retailer, regions and stores |
|---|---|---|---|
| Its own unit kinds | **Schema edit** (line 98). Or misuse `head_office`, which the UI happens to call "department" | **Schema edit**, or misuse `pod` | **Schema edit** |
| Units inside units | Hospital, then departments: **no parent column**. Works only by giving a user every department one by one | Not needed | Region, then stores: **no parent column** |
| Its own word on screen | **UI code edit** (`brand.tsx:30`) | **UI code edit** | **UI code edit** |
| Who checks a shortlist | Department head, then medical director: **schema edit** for the role (172, 574); no order exists | `client_manager` fits by luck | Store manager: **schema edit** |
| Hide some jobs by rank | Rows (grades as pay bands) | Rows, or none | Rows, or none |
| Wall around a candidate | Rows today only if "after acceptance, one unit" is the rule | A candidate placed with two accounts: **schema edit** (the fence holds one unit) and a core edit | Candidates never shown outside their region: **core edit** (`person_visible` shows every unfenced person to the whole client, line 1023) |
| Its own outside system | Credentialing system: **core edit** (`module_api.py` offers only the bank's HR call) | Its CRM: **core edit** | Its workforce system: **core edit** |
| Job id in its system | Works, in a column called `hr_position_id` | Same | Same |
| A module | New folder plus one line in `app/modules/__init__.py` (fine: that is module code) | Same | Same |
| Settings, link levels, stage label, colours, tags, sources | Rows | Rows | Rows |

Score: each of the three needs 2 to 4 edits outside rows, settings and a module. The same five places come up every time: unit kinds, reviewer roles, the unit word list, the single-unit fence, and the module's outside call.

## 5. The general core model

In plain words: the core knows units, who belongs to them, what a user may see, who checks a shortlist, and what happened. It does not know what a unit is called, why a person is walled off, or which outside system a job came from. Those are rows, settings, or a module.

| Part | Table or setting | What changes from today |
|---|---|---|
| Organisation | `units (client_id, parent_id null, code, name, kind text)` | Add `parent_id`. Drop the value list on `kind`. A user's units include the units below them, worked out once at sign-in, so no row filter changes |
| Unit kinds and their words | setting `unit_kinds`: a list of `{kind, word, plural}` | New key. `kind` is checked against it when a unit is saved. The UI reads the word from the session |
| Who may see a job | The unit wall plus the rank ceiling, as today | None. Optional rename of `pay_*` to `access_*`: 41 schema lines, about 43 in `app/`, one API field. No client is blocked by the name, so I would leave it |
| Who may see a person | `person_scopes (person_id, client_id, unit_id, reason, set_by)`. No rows: open to the client. Rows: only users with one of those units | Replaces `persons.fenced_unit_id`. Many units, not one. Plus setting `person_scope_default`: `client` (today's shared pool) or `unit` (scoped at upload to the run's unit) |
| The core operation behind it | `restrict_person(person, units)` | Replaces `fence_person`. Any core operation or module may call it, through the core |
| Who checks a shortlist | `reviewers (client_id, unit_id null, label, role text, address)` and `review_routes (client_id, unit_id, step, reviewer_id, level)` | Drop the two role lists; the role is checked against setting `reviewer_roles`. The route gives order and level per unit: this is default 67, not an invention |
| Staff | `users.role` stays as a label; the function guards go | Default 68. What differs between people is data they see, not actions |
| The job's id elsewhere | `jobs.external_ref` | Rename of `hr_position_id`. Setting `job_ref`: `{label, required}` drives the field on screen |
| Outside systems | setting `connectors`: `{name: {url}}`; module call `core.outside(name, path)` | Replaces `core.hr_position()`. The core holds no client's connector |
| Modules | `client_modules (client_id, module, position)` | Replaces `clients.module` when a client first needs two. Until then leave it |
| Module interface | `setting`, `job`, `restrict_person`, `data_get`, `data_put`, `outside`, `levels` | 7 calls, none named for a client |
| Vocabulary and stages | settings `next_stage_label` (exists), `unit_kinds`, `reviewer_roles`, `job_ref` | Three new keys |
| Anything else a client needs | `module_data` | As today |

**Carbon Bank on this core.** Rows: units of kind `branch` and `head_office` under main branches; 4 rank rows (staff to executive); users with a top rank; reviewers with role `bank_manager`; routes per branch. Settings: idle 15 minutes, levels masked and anonymous, "Ready for HR", `job_ref = {label: "HR position", required: true}`, connector `hr`. Module `carbon_bank` (about 40 lines, as now): on `job.make` and `job.confirm`, ask the HR system through `core.outside("hr", ...)`, refuse an unknown or closed position, set the rank from the grade. **Executive pay band rule:** pure data. A job at rank 4 is hidden from a user whose top rank is 3; so are people only on such jobs. No module code.

**Silico on this core.** Rows: 12 units of kind `pod`; no rank rows; reviewers with role `client_manager`; one route per pod. Settings: idle 30 minutes, level anonymous only, "Interview". Module `silico` (about 15 lines, as now): on `review.confirmed`, call `core.restrict_person(person, [job's unit])`. **Pod wall:** jobs, notes, tags and answers by unit membership, as data. **Fencing:** scope rows written by the module.

## 6. The migration plan

There are no migrations: a changed `db/schema.sql` rebuilds `public` and wipes the live demo data (`system-map.md:171`). So batch steps 2 to 6 into **one** schema push at the slice A boundary, then reseed with `scripts/seed-demo.mjs`. Step 1 can start now.

| # | Step | Role | Effort | Breaks in `app/` and `web/` | SQL tests |
|---|---|---|---|---|---|
| 1 | Write the drift checks of section 7 first, with today's hits as a ceiling | Test, Security | S | Nothing | Adds one file |
| 2 | Drop the three value lists (lines 98, 172, 574). Add settings `unit_kinds` and `reviewer_roles`; check against them on save | Data | S | Nothing: today's values stay valid. UI: `brand.tsx` reads words from the session (S) | All survive |
| 3 | `units.parent_id`; sign-in gives a user the units below theirs | Data, Backend | S | `session_users` and the sign-in card count units; small | All survive. Add 2 for the tree |
| 4 | Rename `jobs.hr_position_id` to `external_ref`; setting `job_ref` | Data, Backend, UI | S to M | `app/core/ops/jobs.py` 7 lines, `app/api/jobs.py` 5, `module_api.py` and `modules.py` 9, `web/` 9 lines in 5 files, `db/tools/make-seed.mjs`, `tests/api/step01-jobs.mjs` | All survive |
| 5 | `person_scopes` replaces `fenced_unit_id`; `restrict_person` replaces `fence_person`; fix `person_visible`, `split_person`, `_hidden_reason`, the grants, the event name | Data, Security | M | `app/core/modules.py:65`, `module_api.py:41`, `app/modules/silico`, `Activity.tsx` | About 11 call sites name the fence: each needs its setup line changed. None loses its meaning |
| 6 | Reviewers get `unit_id`; add `review_routes`; remove the staff-role guards (defaults 67, 68) | Data, Backend | M | Slice B's link code is not built yet, so little breaks. Step 17 (erase) opens to every staff user | Tests that expect "an admin only" change with default 68 |
| 7 | Move the HR connector out of the core: `core.outside()`, route `/api/job-refs` served by the module | Backend | M | `app/api/jobs.py:115-131`, `app/core/modules.py:41-50`, `app/modules/carbon`, `NewJob.tsx` | None |
| 8 | Third-client test: SQL and API (section 7, check 3) | Test | M | Nothing | Adds one file |

What stays as is: 45 of 54 tables; all 69 row filters except the person rule; the 6 roles; the queue, events, links, erase and split functions; the settings table; `module_data`; the `pay_*` names; link levels; `clients.module` until a client needs two modules; the single AI budget until a third client is real.

How many SQL tests survive: of 205 call sites, about 170 touch none of this. The 20 pay ones survive untouched if the names stay. The "pod" and "branch manager" ones test the general unit wall under pilot names and survive as they are. About 11 need a one-line change in step 5, and the admin-only ones change in step 6. The owner's figure of 174 tests is the count when run; I did not run them.

Honest size: steps 2 to 4 are small and remove the "fails on the first seed row" problem. Steps 5 to 7 are the real work, about a day of agent time together. Step 6 is owed to defaults 67 and 68 whether or not anyone cares about a third client.

## 7. Keeping it from drifting again

Gate 3 row 6 already says "pilot names or rules in the core: 0; third-client test passes once it exists". These are the scripts that make that row measurable.

| # | Check | Command or shape | Pass line | Today |
|---|---|---|---|---|
| 1 | Pilot-word scan of the core | `grep -rnoiE "carbon\|silico\|\bpods?\b\|branch\|head_office\|bank_manager\|client_manager\|hr_position\|fenced?_\|fence_person\|demo_lead" db/schema.sql db/keep.sql app web/src`, leaving out `app/modules/`, `web/src/fake/`, `db/seed/`, `fixtures/` | 0 hits. Until then: not above the stored count | Schema 26 (31 when the bare word "fence" in comments is counted), core `app/` 31, `web/src` 30. My scans used slightly different word lists per folder; the first run of the script sets the real ceiling |
| 2 | Value lists in the schema | List every `CHECK (... IN (...))`. Each is on an allow-list with one word of why (a state, a file kind) or it fails | Unlisted lists: 0. Lists naming a client's vocabulary: 0 | 44 lists, 3 pilot-shaped |
| 3 | Third-client test | `db/tests/50_third_client.sql`: insert client "acme" with units of kinds `region` and `store` in a tree, a reviewer role `store_manager`, a rank ladder of 2, users, one job with an outside id; run the isolation checks for it. Then `tests/api/third-client.mjs`: steps 1, 2, 5 and 9 as its user, AI mock on | Every insert works with no DDL and no edit under `app/` outside `app/modules/`; 0 leaks; the story passes | Would fail at `units.kind` and `reviewers.role` (inferred) |
| 4 | Module interface names | List the public calls of `Core` in `app/core/module_api.py`. A call used by exactly one module, or holding a pilot word, fails | 0 | 3 of 7 |
| 5 | Module imports | Every file under `app/modules/` imports only `app.core.module_api`. `system-map.md:114` says a lint does this; none exists | 0 other imports | Holds by hand (2 files read) |
| 6 | Shared share | Lines under `app/modules/` against all of `app/` | 80% or more shared | 98.8%. Keep it, but never alone: it cannot see checks 1 to 4 |
| 7 | Class on every schema change | The data role's report lists each new table, column, check and function as A, B or C. A C needs a decision note | Unclassed: 0. C with no note: 0 | Not done |
| 8 | Schema against `DONE.md` | When a default changes, the data role names the schema lines it touches, or "none" | Defaults newer than the schema with no note: 0 | 62, 67, 68 and 70 are newer than `a4c32b3` |

Checks 1, 2, 4, 5 and 6 are greps: seconds, no database, fit the pre-commit hook and the health command of part A. Check 3 needs a throwaway database and the stack: it runs in CI and at each slice exit.

Why this drifted: the data role was asked for tables that pass 174 tests about two clients, and every test names those clients' users. Nothing asked "would a client we have not met fit?". Check 3 asks that on every change.

## 8. What I could not check

- **I ran no SQL.** Whether a third client's rows fail exactly where I say is read from the constraints, not tried. The 205 is call sites, not tests run.
- **`big-picture.png` and `ai-pipeline.png`.** I read the owner's notes (`raw.md`) and looked at `database.png`; I took the other two from `vision.md`'s description.
- **`tables.md` and `security-design.md` in full.** I searched them for the pilot items and read those rows, not every line.
- **The Week 2 decision record (`sources/week2-design/adr/`).** Not opened; `platform-core.md` and `raw.md` quote it.
- **Slice B code.** Links, review answers and the outbox are not built, so step 6's cost in `app/` is a guess.
- **Whether the pay rule should be one ladder.** A client with two separate secrecy ladders would not fit. No source asks for it, so I left it.
- **The repo moved under me.** `main` went from `2a40905` to `42f58dd` while I read. The schema did not change; `app/` and `web/` line counts are from the working tree.
