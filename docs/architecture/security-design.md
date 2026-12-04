Agent draft.

# Security design

Round 001, 4 Dec. Written by the architecture owner, to be attacked on paper by the security owner. It answers the nine questions in `.agents/DONE.md` section 2. Tables and roles are in [tables.md](tables.md), parts in [system-map.md](system-map.md), routes in [api.md](api.md).

Nothing here has run. Every number marked "agent-set" has no source and was picked as the cheapest to undo. A missing fact is written "unknown" with a range.

## 1. Who reads stored data

| Reader | Comes in as | Must never see | Source |
|---|---|---|---|
| Recruiter | `r_user` | Another client. A job outside the user's units or above the user's pay rank, and anything under it. A person fenced to another unit | `DONE.md` defaults 6, 27. Data room 5.4, 2.2 |
| Branch manager | `r_user`, role `manager` | The same, and any person not on a job the manager can see | Data room 5.4, 2.2 |
| Admin, presenter | `r_user`, role `admin` | Another client | `DONE.md` step P1 |
| Reviewer on a link | `r_guest` | Anything but one shortlist at one level. Notes, tags, pay, other jobs, originals | `DONE.md` defaults 23, 24, 39 |
| Background work | `r_jobs` | Notes, tags, links, answers, sessions. Another client's rows | `DONE.md` default 27 |
| AI service | `r_ai`, own login | Raw text, files, file names, identity fields, notes, tags, pay band, sources | `DONE.md` questions 3, 8 |
| Client module | `r_module` | Another client | `DONE.md` question 9 |
| Activity log, runs page, home page, numbers panel | `r_user` | What that user may not see | `DONE.md` step P1 |
| Operations page, Prometheus | Counters only | Any person. Labels are run, stage, client code, outcome | `DONE.md` question 8 |
| Someone reading container logs on the node | The node | Request bodies, names, text | `DONE.md` question 8 |
| Mock message box | Open to anyone on the demo site | Candidate data. It holds a link or a password, never both in one message | `DONE.md` default 23 |
| Cloudflare | Carries every request in clear: it ends HTTPS (`deploy/Caddyfile`) | Out of our reach | `docs/deploy.md` |
| AI provider | What the AI service sends | Identity. See question 3 | Data room 5.4, 3.2 |

## 2. The nine answers

### Question 1. Where the split by client, pod and pay band is enforced

| | |
|---|---|
| Mechanism | PostgreSQL row filters, forced on every table that holds client data ([tables.md](tables.md), section 2). A service logs in with a role that has no rights, takes one role per transaction and sets its facts through one core function. With no client set, every filter returns nothing. A job carries its unit and pay rank; every table under a job asks `job_visible(job_id)`. A person carries an optional fence; every table about a person asks `person_visible(person_id)`. A search filters before it reads, because the filter is in the database |
| Refusals | A search or an id that finds nothing calls `hidden_match`. If something exists outside the caller's scope in the same client, one `access.blocked` event is stored with a reason code and no id of the hidden row. The user sees "Nothing found" either way |
| Test | Plain SQL as each seeded user, as a guest, as `r_jobs`, `r_ai` and `r_module`: rows of another client, unit or pay rank returned: 0. With no client set: 0 rows. A catalog query lists tables that have a `client_id` column and no forced row filter: 0 |
| Limit | `api` and `jobs` share one login and switch role per transaction. This stops mistakes. It does not stop an `api` that has been taken over: `api` is the part that says who the user is. The AI service has its own login |
| Unknown | None |

### Question 2. Personal data, and the one action that erases a person

| | |
|---|---|
| Where it is | Section 3 below names every table and store |
| Mechanism | One database function, `erase_person`, called by an admin. It counts the person's rows per table from the catalog, blanks the person's name, email and phone where they appear in notes on a job, deletes the `persons` row, and writes one receipt of counts. The delete cascades to every table with `person_id`. Files and search data are rows too, so there is no second store to sweep. Open links stop showing the person at once, because the guest functions read live rows |
| Cannot be reached | Text already sent to the AI provider: how long it is kept is unknown, range 0 to 30 days or more; the AI owner reads the provider's terms. Cloudflare's own logs: unknown. The browser's copies and any downloaded original. The folder the CV was uploaded from. A recording or screenshot made by a test. Deleted rows on disk until PostgreSQL reuses the space: `jobs` runs a vacuum on the person tables after each erase; the write-ahead log is recycled by PostgreSQL, hours to days, unknown |
| Backups | None are taken |
| Kept on purpose | Events (no person id, see question 8). The receipt (counts only). `run_items` with the CV link emptied. `keep.ai_usage` (money, no person) |
| One gap, said plainly | After a reset, `keep.ai_calls` and `keep.golden_pairs` keep AI replies with no person tie, so a repeat demo run costs $0. They hold role titles, kinds of employer, dates and skills, never an identity field: the AI never saw one. No person record exists at that moment. When the same CV comes back the row is tied to the new person, and an erase then removes it. `init reset --all` clears them |
| Test | Erase one person. Search every table in both schemas for the person id, the CV ids, both event keys, and the planted name, email and phone: 0 rows. Catalog query for tables with a personal column and no `person_id`: 0. One receipt, with no personal field. The open link no longer lists the person |

### Question 3. What is sent to the AI, and how names and employers are found

| | |
|---|---|
| What is sent | Read call: the prompt, the client's skill tag list, and one CV's masked lines with line ids. Draft call: the prompt, the tag list, one job text with pay lines dropped. Judge call: the prompt, the open criteria (id, kind, tag, one-line text) and the masked lines picked for them. One person per call (AI contract, section 4) |
| Never sent | Files, file names, raw text, identity fields, notes, tags, sources, pay band, the client's name, another person's lines |
| Enforced by | Only `ai` holds the key and a way out to the internet. Its login can become `r_ai` only, and `r_ai` has no rights on `cv_text`, `cv_files`, `cvs`, `persons`, `notes`, `tags`, `jobs`. So this is a database grant, not a promise in code |
| Finding identity, no AI call | Done in `jobs`, in four layers. (1) Patterns: email, phone, Vietnamese ID and passport numbers, tax and bank account numbers, links, dates of birth, street addresses, pay figures. (2) The person's own values: the name from the CV's first lines, the tokens of the email's first part, the file name's words. Each is replaced everywhere, in every order, with and without tone marks. (3) A list of Vietnamese family, middle and given names, used on lines that look like a name. (4) Employers: company words ("Công ty", "Ngân hàng", "JSC", "Ltd", "Bank", "Group") and a seeded list of employers with their kind. A listed employer becomes `[EMPLOYER: commercial bank]`, another becomes `[EMPLOYER]` (AI contract, question 6) |
| Last scan | `jobs` scans the masked text for the person's known values and sets `scan_ok`. `ai` can read only CVs with `scan_ok`. `ai` then runs the patterns of layer 1 on the whole outgoing request and blocks the call on a hit, with one event |
| Employers on a client link | Step 12 makes no AI call. The anonymous level never shows the CV text. It shows the short CV: role title, kind of employer, dates, skills, certificates, and quotes. A role's header line is never quoted. Every employer string the masker found, and every capitalised run on a role header line that is not a tag or a common word, is replaced in the quotes and the titles |
| Miss rate on the real CVs | Unknown. A guess before any run: 0 to 5% of emails, phones and ID numbers, 5 to 25% of name mentions, 10 to 40% of employer mentions before the AI. Measured in round 002 against an answer key and shown on the AI check page (`DONE.md` default 12). An employer name the masker misses before the AI is not on the data room's list (5.4, section 3.2); a name is |
| Test | Scan every `keep.ai_calls.request_text` for the planted names, phones, emails and ID numbers: 0. SQL as `r_ai` on `cv_text`, `persons`, `notes`, `cv_files`, `jobs`: refused. A CV with `scan_ok` false: no call, one event |

### Question 4. Stored AI results per client

| | |
|---|---|
| Mechanism | Every result table has `client_id` and the row filter: `facts`, `cv_roles`, `cv_reads`, `verdicts`, `keep.ai_calls`, `keep.golden_pairs`. Every reuse look-up names the client with the call key. The same CV at two clients is two CVs, two persons, two reads and two payments. Skill tag lists are per client |
| Test | Load one file for both clients: two read calls, two usage rows. As client A, rows of client B in each result table: 0. A reuse look-up with client A's key under client B: no row |

### Question 5. The link

| | |
|---|---|
| Code | 10 letters and digits, made by the server from the system's random source: about 59 bits |
| Password | 12 characters in three groups of four, no look-alike characters: about 60 bits. Made by the server, shown once, never chosen by a person |
| Stored | The code as a keyed hash (HMAC-SHA256 with `APP_SECRET_KEY`). The password as a slow salted hash (scrypt, from Python's standard library). Neither in clear, anywhere in the database |
| In the address | The link is `https://<site>/r#<code>`. The part after `#` is never sent to a server, so the code is not in the proxy's or Cloudflare's logs. The page posts the code and the password in a request body |
| Tries | 5 wrong passwords lock the link. Counted per link, never reset. A wrong code is answered like a wrong password and counted per visitor address: 20 tries in 10 minutes, agent-set |
| Life | Ends 72 hours after it is sent. The recruiter can take it back. Both are checked on every guest request, not only at the password |
| Levels | `anonymous`, `masked`, `original`. A client's setting lists the levels it may offer: Silico `anonymous` only; the bank `masked` and `anonymous`. `original` is offered to nobody until should step 1 is built. Which details each level hides is the setting `level_hides`; the bank's masked level hides ID number, phone and pay, and shows the name (`DONE.md` default 13) |
| After the password | A guest session: a random token in a cookie that scripts cannot read, stored as a hash, tied to that link, idle limit 60 minutes (data room 5.4, 2.1). The guest role has no rights on any table. It may call three functions, which return `shared_views` rows for that link's job and level, and take one answer per person |
| A forwarded link | With its password it opens the same shortlist at the same level until the link ends or is taken back. Nothing more. Without the password it opens nothing |
| The mock message box | Holds the link in one message and the password in another, in clear, as a real mail or text service would. On the public demo anyone can open the box, so anyone can open a demo link. Said on the demo sheet. Cleared by the reset |
| Lock as an attack | Someone who has the code can lock the link with 5 wrong tries. The recruiter sends a new one |
| Test | SQL as `r_guest` on any table: refused. The guest functions with another link's session: 0 rows. A request for an original through an anonymous link: nothing. 5 wrong passwords, an ended link, a taken-back link: refused, one event each. The stored row holds no code and no password |

### Question 6. The public site

| | |
|---|---|
| Who may do what | Anyone may open the site, pick a seeded user, upload, and spend AI money inside the $10 guard (`DONE.md` default 28) |
| Budget | One row, changed by one update that refuses when spent + held + this call's worst case would pass the limit. 20 workers asking at once cannot overspend. The limit can be lowered from the site and raised only up to `AI_BUDGET_USD`. The evaluation ledger (`evals/ledger.jsonl`) is loaded as spent. Spend survives a reset and a database wipe: every paid call is also added to a small file on its own volume, and the total is rebuilt from it. A `daily_ai_cap_usd` setting exists; off by default |
| Upload limits, agent-set | 10 MB and 30 pages a file. 95 MB a request. A ZIP: 95 MB packed, 1,500 files, 10 MB a file unpacked, 1 GB unpacked in all, 100 to 1 at most. 1,500 files a run. 2 open runs a client. 2 GB of waiting uploads. Each refusal is a plain message |
| File types | PDF, Word (`.docx`), plain text, told by content and not by name. Refused: old Word (`.doc`), files with macros, encrypted files, an archive inside an archive, anything else |
| Unsafe files | `api` never opens a file. It writes the bytes to a spool under a random name and answers. `jobs` opens it: no internet, no AI key, not root, no capabilities, read-only file system, a memory limit, and a child process per file with a 20 second limit. A name inside a ZIP is never used as a path. An original is only ever sent as a download, never shown in the page |
| The reset | A command on the node, not a route. Nobody on the public site can wipe the demo |
| Test | One test per refused kind: nothing stored, nothing run. A ZIP that expands past a limit is stopped. 20 workers at the limit: spend stays at or under the limit. A raise above `AI_BUDGET_USD`: refused |
| Unknown | Whether Cloudflare passes a request over 100 MB: not in any source. Every request stays under 95 MB. Disk on the node: unknown; infra reads it |

### Question 7. A hidden instruction inside a CV

| | |
|---|---|
| Mechanism | CV text goes last, inside `<cv>`, as numbered lines, and the prompt says it is data. The reply must fit a fixed shape: tags from a list, dates, line ids. Code works out every result and the band, and copies each quote from stored text, so the AI can write neither. One person per call, so one CV cannot move another. The call has no tools. Lines that address a reader or an AI are returned in `instruction_lines`, stored, and shown to the recruiter as a flag. Text set smaller than 4 points or marked invisible is dropped when the file is read, and counted. White text is kept, because many CVs print white on a coloured band |
| Test | The hidden-instruction CVs keep their golden band (step 8). Every shown quote is found in the stored text. A reply with a line id that does not exist: that evidence is dropped |
| Unknown | How often the cheap model follows such a line: one spike case, not a rate (AI contract, section 6) |

### Question 8. Logs, events, metrics and notes

| | |
|---|---|
| Events | One function writes them. Each key in `details` must be on the list for that event name ([events.md](events.md)). A value must be a number, true or false, or a short code with no spaces and no `@`. An event names a CV or a person only by an event key, which stops meaning anything when the row is deleted. No free text: a decision's reason and a reviewer's comment live in `decisions` and `link_answers`, tied to the person |
| Logs | The services log an event name, ids and codes, never a request body, a file name or text. The proxy logs addresses and paths; paths hold ids, and the link code is never in a path. 10 MB by 3 files a part, then overwritten |
| Metrics | Labels are part, run, stage, client code, outcome |
| Notes | One table. A note about a person, a CV or an application has `person_id` and goes with the cascade. A note on a job is searched for the person's name, email and phone at erase, and the matches are blanked and counted on the receipt. `r_ai` and `r_guest` have no rights on `notes`, `tags` or `tag_links` |
| Test | Scan events, container logs and metric labels for the planted details: 0. SQL as `r_ai` and as `r_guest` on `notes`: refused. Note text in any AI request or on the guest page: 0 |

### Question 9. Client modules

| | |
|---|---|
| Mechanism | A module's handler is called by the core with a database session already set to `r_module` and that module's client. A session the module opens itself has no client set and reads nothing. Module code may import only the core's module interface; a lint enforces it. The core holds no client name or id in code: which module serves a client is the `clients.module` column |
| Limit | This stops mistakes. It does not stop hostile module code, which runs in our own process. That needs a process and a login per client, and is not built |
| Test | Run each handler with another client's rows in the database: rows read: 0. Lint hits: 0. Search the core for a client's name or code: 0 |

## 3. Paper walk of step 17: erase one person

`erase_person(person_id)`, in one transaction.

| Order | Table or store | What happens |
|---|---|---|
| 1 | Every table below | Rows counted for the receipt |
| 2 | `notes` on a job (no `person_id`) | The person's name, email and phone are blanked where found. Count on the receipt |
| 3 | `persons` | The row is deleted. Steps 4 to 12 follow by cascade |
| 4 | `person_keys`, `person_sources` | Deleted |
| 5 | `cvs`, `cv_files`, `cv_pages`, `cv_text` | Deleted: the record, the original file, the read text |
| 6 | `mask_spans`, `cv_masked`, `cv_masked_lines` | Deleted: the masked text and where each detail was |
| 7 | `cv_reads`, `cv_roles`, `facts`, `overrules` | Deleted: the profile, the card and short CV, the search data |
| 8 | `applications`, `verdicts`, `decisions` | Deleted: every link to a job, its results, its reasons |
| 9 | `notes`, `tag_links` about the person, a CV or an application | Deleted |
| 10 | `shared_views`, `link_answers` | Deleted. Open links no longer show the person |
| 11 | `recent_views`, `module_data` rows with the person | Deleted |
| 12 | `keep.ai_calls`, `keep.golden_pairs` | Deleted: what was sent to the AI and what came back |
| 13 | `run_items` | Kept. `cv_id` set to empty |
| 14 | `work` | Rows for the person's CVs deleted by the function. The payload holds ids only |
| 15 | `events` | Kept. They hold an event key that now points at nothing |
| 16 | `keep.ai_usage` | Kept. Money and tokens only |
| 17 | `erasure_receipts` | One new row: time, role, counts per table. One `person.erased` event |
| 18 | The upload spool (a volume shared by `api` and `jobs`) | A spooled file is deleted when its work is done or has failed, so nothing waits here. The erase checks no file of that run is left |
| 19 | The AI spend file (a volume of `ai`) | Not touched. Money and tokens only |
| 20 | Prometheus | Not touched. Counters only |
| 21 | The mock message box | Not touched. Links and passwords, no candidate |
| 22 | Embedding rows | None exist. If the embedding option is ever built, its table takes `person_id` and joins step 7 |

Out of reach: listed under question 2.

## 4. Where each architecture rule is met

[tables.md](tables.md), section 5, row by row. In short: a general core (`persons`, `cvs`, `applications`); a status change writes one `applications` row and one event; every personal table has its own `person_id` with delete-cascade, and section 3 above is that list; client behaviour is `clients.module`, `module_data` and `settings`; one schema file, no migrations.

## 5. Three questions this role would have sent outside

The outside-question step was skipped this round (owner, 4 Dec, speed mode). These answers are from the sources and are **not checked by an outside reader**.

| Question | Answer | Source |
|---|---|---|
| Who or what reads stored data, and what must each never see? | The table in section 1. Thirteen readers. Two are outside our reach: Cloudflare and the AI provider | `DONE.md` section 2 and defaults 6, 23, 24, 27, 39. Data room 5.4, sections 2.2 and 3.2. `deploy/Caddyfile` |
| After step 17, where could anything about the person still be held? | Section 3, rows 13 to 22, and "cannot be reached" under question 2. Inside the product: nothing with an identity field. Outside it: the AI provider, Cloudflare, browsers, the upload folder, recordings, disk space not yet reused | `DONE.md` step 17. `docs/deploy.md`. `deploy/compose.yml` (logs, volumes) |
| What would make this design fail? | (1) The node: 4 GB in all and about 2 GB free was measured (`.agents/decisions.md`, 4 Dec), below the planned limits plus a build. (2) A Python package or image with no arm64 build. (3) The masker missing names on real CVs: the rate is unknown until round 002. (4) A reset or a wipe that forgets AI spend: guarded by the `keep` schema and the spend file. (5) The public site: anyone can spend the budget, fill the spool, or lock a link whose code they hold. Accepted by the owner for spend; the rest is limited, not stopped | `.agents/decisions.md`. `docs/deploy.md`. `DONE.md` defaults 12, 28 |

## 6. Left out, and said so

Not built, each with its reason in `docs/decisions/008-data-room-security-items-left-out.md`: real sign-in with a second factor, a chained hash over events, a key per client for stored data, storage pinned to Vietnam, a no-retention contract with the AI provider, seven-year keeping of events.
