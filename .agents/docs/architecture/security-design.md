Agent draft.

# Security design

Round 001, 4 Dec. Written by the architecture owner, to be attacked on paper by the security owner. It answers the nine questions in `d995f05:.agents/DONE.md` section 2. Tables and roles are in [tables.md](tables.md), parts in [system-map.md](system-map.md), routes in [api.md](api.md).

Changed in round 002 after that attack (`d995f05:.agents/runs/002-skeleton-and-slice-a/security-report.md`, 38 rows). Rows 1 to 24 are closed in the answers below. What is left open is in section 7, "Known and accepted". The list of every change is in `d995f05:.agents/runs/002-skeleton-and-slice-a/architecture-report.md`.

Nothing here has run. Every number marked "agent-set" has no source and was picked as the cheapest to undo. A missing fact is written "unknown" with a range.

## 1. Who reads stored data

| Reader | Comes in as | Must never see | Source |
|---|---|---|---|
| Recruiter | `r_user` | Another client. A job outside the user's units or above the user's pay rank, and anything under it. A person fenced to another unit. Another unit's notes and tags | `DONE@d995f05` defaults 6, 27. Data room 5.4, 2.2 |
| Branch manager | `r_user`, role `manager` | The same, and any person not on a job the manager can see | Data room 5.4, 2.2 |
| Admin, presenter | `r_user`, role `admin` | Another client | `DONE@d995f05` step P1 |
| Reviewer on a link | `r_guest` | Anything but one shortlist at one level. Notes, tags, pay, other jobs, originals | `DONE@d995f05` defaults 23, 24, 39 |
| Background work | `r_jobs`, its own login | Notes, tags, links, answers, sessions. Another client's rows | `DONE@d995f05` default 27 |
| AI service | `r_ai`, its own login | Raw text, files, file names, identity fields, notes, tags, pay band, sources. Any line of a CV whose scan failed. Any line held back as an instruction | `DONE@d995f05` questions 3, 7, 8 |
| Client module | `r_module` | Another client | `DONE@d995f05` question 9 |
| Activity log, runs page, home page, numbers panel | `r_user` | What that user may not see | `DONE@d995f05` step P1 |
| Operations page, Prometheus | Counters only | Any person. Labels are part, run, stage, client code, outcome. The page shows a user only the counters of their own client | `DONE@d995f05` question 8 |
| Someone reading container logs on the node | The node | Request bodies, search text, names, row contents | `DONE@d995f05` question 8 |
| Mock message box | One box per browser session | Candidate data. Another session's messages. A message holds a link or a password, never both | `DONE@d995f05` defaults 23, 28. `d995f05:.agents/conflicts.md`, ticket 2 |
| Cloudflare | Carries every request in clear: it ends HTTPS (`deploy/Caddyfile`) | Out of our reach | `docs/deploy.md` |
| AI provider | What the AI service sends | Identity. See question 3 | Data room 5.4, 3.2 |

## 2. The nine answers

### Question 1. Where the split by client, pod and pay band is enforced

| | |
|---|---|
| Mechanism | PostgreSQL row filters, forced on every table that holds client data ([tables.md](tables.md), section 2). A service logs in with a login that has no rights, takes one role per transaction and sets its facts through one core function. With no client set, every filter returns nothing. A job carries its unit and pay rank; every table under a job asks `job_visible(job_id)`, the job's text included. A person carries an optional fence; every table about a person asks `person_visible(person_id)`. A note, a tag on something and an event carry a unit and are filtered by the user's units. A search filters before it reads, because the filter is in the database |
| Functions | A function runs with the owner's rights, which skip the filters. So each one applies them itself: it refuses unless every id it is given is a row of the caller's client that the caller's own filter would show ([tables.md](tables.md), section 4). Only a module can set a fence. Only an admin can erase, and only a person of the admin's own client |
| Results kept across a reset | A user reads money and counts from the `keep` schema, never a band, a verdict, a person id or a CV's event key. The column grants say which ([tables.md](tables.md), "Kept across a reset") |
| Refusals | A search or an id that finds nothing calls `hidden_match`. If something exists outside the caller's scope in the same client, that function stores one `access.blocked` event with a reason code and no id of the hidden row, and returns nothing to the route. The user sees "Nothing found" either way. Only an admin can read `access.blocked` events, and no counter is kept for them, so a user cannot search, look at the log or the operations page, and learn whether a hidden thing matched |
| Logins | Three logins for running parts: `api` (`app_login`: gate, user, guest, module), `jobs` (`jobs_login`: `r_jobs` only), `ai` (`ai_login`: `r_ai` only). `jobs` opens uploaded files, so its login can become no user, guest or module. Each file is opened in a child process that gets bytes in and lines out, with no database password, no AI key and no network |
| SQL from a request | No request text is pasted into SQL. `sort` and `group_by` take values from fixed lists in code; everything else is a bound value ([api.md](api.md), section 1) |
| Test | Plain SQL as each seeded user, as a guest, as `r_jobs`, `r_ai` and `r_module`: for every table of both schemas, the rows returned equal an expected count for that user, worked out from the seed and the fixtures. This catches a filter that is too wide, which a catalog query does not. With no client set: 0 rows. A catalog query lists tables that have a `client_id` column and no forced row filter: 0. Each function called with another client's id, a hidden job's id and a fenced person's id: refused. `fence_person` as a user: refused. `jobs_login` asking for `r_user`: refused. A branch manager searches a hidden job's title, then reads the log and the operations page: nothing changed that the manager can see |
| Limit | `api` says who the user is, so an `api` that has been taken over can act as any user of any client. `jobs` handles both clients' files, and the client is a transaction setting, so a `jobs` that has been taken over can read what `r_jobs` may read of both clients: files, text, persons. It cannot read notes, links, sessions or answers, cannot erase, and has no way out to the internet |
| Unknown | None |

### Question 2. Personal data, and the one action that erases a person

| | |
|---|---|
| Where it is | Section 3 below names every table and store |
| Mechanism | One database function, `erase_person`, called by an admin, in one transaction. It counts the person's rows per table from the catalog. It deletes the person's waiting work. It sweeps the client's free text on other rows for the person. It deletes the `persons` row, and the delete cascades to every table with `person_id`, in both schemas. It writes one receipt of counts. Files and search data are rows too, so there is no second store to sweep. Open links stop showing the person at once, because the guest functions read live rows |
| The sweep of free text | Free text about one person can name another. So the erase searches `notes.body`, `decisions.reason`, `link_answers.comment`, `overrules.reason` and `tags.name` on every row of the client, and replaces each match with `[erased]`. It matches the person's email, the phone (spaces, dots and dashes ignored) and the full name in any word order, in any letter case, with and without tone marks, as masker layer 2 does. On rows of a job the person applied to, it also matches each single word of the name that is not on the family and middle name list. The receipt counts the matches. This is the only update a `decisions` or `link_answers` row ever gets |
| Work in the air | The erase deletes the person's `work` rows first. A read call already at the provider comes back to a person who is gone: `ai` stores a reply together with its `person_id` in one insert, the foreign key refuses it, and nothing is kept. That call's cost stays in the usage rows |
| A ZIP still waiting | A ZIP that is not yet unpacked has no person records, so the erase cannot search it. If the erased person's CV is inside, unpacking makes a new person, and the admin erases again. The receipt holds `uploads_waiting`, the number of the client's uploads not yet unpacked, so the admin knows to look |
| Cannot be reached | Text already sent to the AI provider: how long it is kept is unknown, range 0 to 30 days or more; the AI owner reads the provider's terms. Cloudflare's own logs: unknown. The browser's copies and any downloaded original. The folder the CV was uploaded from. A recording or screenshot made by a test. Deleted rows on disk: PostgreSQL's own cleaner marks the space within minutes ([tables.md](tables.md), section 1), and the bytes stay until PostgreSQL writes over them, minutes to days, unknown. The write-ahead log is recycled by PostgreSQL, hours to days, unknown. Container logs: they hold no personal data (question 8) and are not swept |
| Backups | None are taken |
| Kept on purpose | Events (no person id, see question 8). The receipt (counts only). `run_items` with the CV link emptied. `keep.ai_usage` (money, no person) |
| One gap, said plainly | After a reset, `keep.ai_calls`, `keep.golden_pairs` and `keep.eval_results` keep AI replies and results with no person tie, so a repeat demo run costs $0. They hold role titles, kinds of employer, dates and skills, never an identity field: the AI never saw one. No person record exists at that moment, so no erase can find them. When the same CV comes back the row is tied to the new person, and an erase then removes it. `init reset --all` clears them all. Section 7, row 35 |
| Test | Erase one person who is on a job, in the golden set, named in another person's note, reason and reviewer comment, and whose CV came as a single file with the name in its file name. Then search every table in both schemas for the person id, the CV ids, both event keys, and the planted name, email and phone: 0 rows. Search the container logs for the same: 0. Catalog query for tables with a personal column and no `person_id`: 0. One receipt, with no personal field. The open link no longer lists the person. A read call answered after the erase: no row stored |

### Question 3. What is sent to the AI, and how names and employers are found

| | |
|---|---|
| What is sent | Read call: the prompt, the client's skill tag list, and one CV's masked lines with line ids. Draft call: the prompt, the tag list, one job text as stored in `job_texts`. Judge call: the prompt, the open criteria (id, kind, tag, one-line text) and the masked lines picked for them. One person per call (AI contract, section 4) |
| Never sent | Files, file names, raw text, identity fields, notes, tags, sources, pay band, the client's name, a contact's phone or email, another person's lines, a line held back as an instruction, any line of a CV whose scan failed |
| Enforced by | Only `ai` holds the key and a way out to the internet. Its login can become `r_ai` only, and `r_ai` has no rights on `cv_text`, `cv_files`, `cvs`, `persons`, `notes`, `tags`, `jobs`. Its row filter on `cv_masked_lines` shows a line only when that CV's `scan_ok` is true and the line is not held back. So this is a database grant and a database filter, not a promise in code |
| Finding identity, no AI call | Done in `jobs`, in four layers. (1) Patterns: email, phone, Vietnamese ID and passport numbers, tax and bank account numbers, links, dates of birth, street addresses, pay figures. The phone pattern is any country's format: a run of 8 to 20 digits with spaces, dots, dashes or brackets between, with or without "+"; a run of years and one or two digit parts is a date and stays. There is one list of patterns, `app/core/patterns.py`; the AI part's last scan imports it. (2) The person's own values: the name from the CV's first lines, the tokens of the email's first part, the file name's words, and the email and phone stored on the person (the phone by its last 9 digits, whatever is written between them; the email also written with "(at)" and "(dot)"). Each is replaced everywhere, in every order, with and without tone marks. A name in Latin, Vietnamese, Thai or Cyrillic letters is found; a CV whose name is in Chinese, Japanese or Korean letters stops with `no_name_found` and waits for a typed name. (3) A list of Vietnamese family, middle and given names, used on lines that look like a name. (4) Employers: company words ("Công ty", "Ngân hàng", "JSC", "Ltd", "Bank", "Group") and a seeded list of employers with their kind. A listed employer becomes `[EMPLOYER: commercial bank]`, another becomes `[EMPLOYER]` (AI contract, question 6) |
| Job text | A job text is cleaned before it is stored, by one function in `app/core/` that `api` (pasted text) and `jobs` (an uploaded job file) both call. A line with pay, an email, a phone or a link is dropped whole: it is a pay line or a contact line. Layer 1 runs on the rest. The client's name, its units' names and every listed employer become `[CLIENT]` or `[EMPLOYER]`. The text as pasted is never stored. `source_text_hash` is the hash of the cleaned text |
| Last scan | `jobs` scans the masked text for the person's known values and sets `scan_ok`. A CV in which no name was found (0 spans of kind `name`) gets `scan_ok` false, because the scan has nothing to look for: no call is made, the CV stops with `no_name_found`, the recruiter types the name on the person and the mask runs again. `ai` cannot read a line of a CV with `scan_ok` false. `ai` then runs the patterns of layer 1 on the whole outgoing request, of every kind of call, and blocks the call on a hit, with one event |
| Employers on a client link | Step 12 makes no AI call. The anonymous level never shows the CV text. It shows the short CV: role title, kind of employer, dates, skills, certificates, and quotes. It never shows the card's `short_line`. A role's header line is never quoted. On every line quoted at the anonymous level, and on every title, every employer string the masker found and every capitalised run that is not a tag or a common word is replaced. Each quote is then scanned for the person's known values, the employer strings and the patterns of layer 1. A quote that fails shows as its place only, "page 2, line 5", with no text |
| Miss rate on the real CVs | Unknown. A guess before any run: 0 to 5% of emails, phones and ID numbers, 5 to 25% of name mentions, 10 to 40% of employer mentions before the AI. Measured in round 002 against an answer key and shown on the AI check page (`DONE@d995f05` default 12). An employer name the masker misses before the AI is not on the data room's list (5.4, section 3.2); a name is |
| Test | Scan every `keep.ai_calls.request_text` for the planted names, phones, emails and ID numbers, and for the client's name and the planted contact of a job text: 0. SQL as `r_ai` on `cv_text`, `persons`, `notes`, `cv_files`, `jobs`: refused. SQL as `r_ai` on `cv_masked_lines` of a CV with `scan_ok` false: 0 rows. A CV with no name line: no call, one `cv.failed` event with `no_name_found`; after the name is typed, the call is made. The anonymous page of a CV with an employer inside a quote: the planted employer is found 0 times |

### Question 4. Stored AI results per client

| | |
|---|---|
| Mechanism | Every result table has `client_id` and the row filter: `facts`, `cv_roles`, `cv_reads`, `verdicts`, `keep.ai_calls`, `keep.golden_pairs`, `keep.eval_results`. Every reuse look-up names the client with the call key. The same CV at two clients is two CVs, two persons, two reads and two payments. Skill tag lists are per client. The cost panel lists only runs the caller can see, and the operations page shows a user only the counters of their own client; the budget total is one number for the whole demo (section 7, row 30) |
| Test | Load one file for both clients: two read calls, two usage rows. As client A, rows of client B in each result table: 0. A reuse look-up with client A's key under client B: no row |

### Question 5. The link

| | |
|---|---|
| Code | 10 letters and digits, made by the server from the system's random source: about 59 bits |
| Password | 12 characters in three groups of four, no look-alike characters: about 60 bits. Made by the server, shown once, never chosen by a person |
| Stored | The code as a keyed hash (HMAC-SHA256 with `APP_SECRET_KEY`). The password as a slow salted hash (scrypt, from Python's standard library). Neither in clear, anywhere in the database |
| How the two reach the messages | `api` makes the code and the password, calls `link_make` with the hashes, and posts the two mock messages itself, in the same request and the same transaction. Neither value is ever in the queue: `link_send` is no longer a kind of work. If the message box does not answer, the transaction rolls back: no link is made, and the recruiter sends again |
| In the address | The link is `https://<site>/r#<code>`. The part after `#` is never sent to a server, so the code is not in the proxy's or Cloudflare's logs. The page posts the code and the password in a request body |
| Tries | 5 wrong passwords lock the link. Counted per link, never reset. `link_result` counts and checks under a row lock, so many guesses sent at once still stop at 5, and a right password is refused once the link is locked, ended or taken back. A wrong code is answered like a wrong password and counted per visitor address: 20 tries in 10 minutes, agent-set, kept in `api`'s memory. The visitor address is the `CF-Connecting-IP` header. The proxy passes it on only for requests that came through the tunnel and removes it from any other; with no tunnel (a local start) the address is the socket's |
| Life | Ends 72 hours after it is sent. The recruiter can take it back. Both are checked on every guest request, not only at the password |
| Levels | `anonymous`, `masked`, `original`. A client's setting `link_levels_offered` lists the levels it may offer: Silico `anonymous` only; the bank `masked` and `anonymous`. `original` is offered to nobody until should step 1 is built. The check lives in the database: `link_make` refuses a level that is not offered, and refuses `original` always; the three guest functions refuse the same on every request; the recruiter's preview route refuses the same. Which details each level hides is the setting `level_hides`; the bank's masked level hides email, phone, ID number, links and pay, and shows the name (contact reaches a guest at no level) (`DONE@d995f05` default 13) |
| After the password | A guest session: a random token in a cookie that scripts cannot read, stored as a hash, tied to that link, idle limit 60 minutes (data room 5.4, 2.1). The guest role has no rights on any table. It may call three functions, which return `shared_views` rows for that link's job and level, and take one answer per person |
| Naming a person | A guest route names a person by a token, never by a position in the list. The token is worked out from a random key made with the link and the person's place on the job, so it stays the same whatever the recruiter does to the shortlist. An answer for a person taken off the shortlist is refused. A yes cannot land on another person |
| A forwarded link | With its password it opens the same shortlist at the same level until the link ends or is taken back. Nothing more. Without the password it opens nothing |
| The mock message box | One box per browser session (`d995f05:.agents/conflicts.md`, ticket 2). The box holds the link in one message and the password in another, in clear, as a real mail or text service would. `api` gives each browser a random box id in a cookie that scripts cannot read, and sends a link's two messages to the box of the browser that made the link. `GET /mock/messages` shows only the box named by the caller's own cookie. So the presenter sees the messages their own session caused, and a stranger sees only their own: a stranger can no longer read the presenter's link and password, answer for the reviewer, or lock the link. Cleared by the reset |
| Lock as an attack | Someone who has the code can lock the link with 5 wrong tries. The code is now only in the box of the session that made the link. The recruiter sends a new one |
| Test | SQL as `r_guest` on any table: refused. The guest functions with another link's session: 0 rows. `link_make` as a Silico recruiter with `masked`, and as anyone with `original`: refused. A request for an original through an anonymous link: refused. 5 wrong passwords, an ended link, a taken-back link: refused, one event each. 50 guesses sent at once: `wrong_tries` ends at 5. The stored row holds no code and no password, and neither does any `work` row. With the reviewer's page open, the recruiter takes person 2 off the shortlist; the reviewer's yes on person 3 lands on person 3. A second browser reads `GET /mock/messages`: it does not see the first browser's messages |

### Question 6. The public site

| | |
|---|---|
| Who may do what | Anyone may open the site, pick a seeded user, upload, and spend AI money inside the $10 guard (`DONE@d995f05` default 28). The upload screen says: "Public demo. Everyone sees what you upload. Use made-up CVs." |
| Budget | One row, changed by one update that refuses when spent + held + this call's worst case would pass the limit. 20 workers asking at once cannot overspend. The limit can be lowered from the site and raised only up to `AI_BUDGET_USD`. The evaluation ledger (`evals/ledger.jsonl`) is loaded as spent. Spend survives a reset and a database wipe: every paid call is also added to a small file on its own volume, and the total is rebuilt from it. A `daily_ai_cap_usd` setting exists; off by default (section 7, row 27) |
| Upload limits, agent-set | 10 MB and 30 pages a file. 95 MB a request. A ZIP: 95 MB packed, 1,500 files, 10 MB a file unpacked, 200 MB unpacked in all (it fits the 512 MB of `jobs`: files are opened one at a time, from the file on disk), 100 to 1 at most. Too many files or too large once opened is refused at upload from the ZIP's list of files, before the worker sees it. A queue row is claimed 3 times at most (`work_claims_max`), then fails as `worker_died`. 1,500 files a run. 2 open runs a client. 2 GB of waiting uploads. Each refusal is a plain message |
| Total kept, agent-set | 1.5 GB of stored CV files per client (`upload_limits.stored_bytes_max`). `unpack` adds up `cvs.bytes_size` for the client before it stores a file. Over the limit, the file is refused with `storage_full` and nothing is stored |
| A stray run, agent-set | A recruiter can stop any run they can see: `POST /api/runs/{id}/stop` drops the run's waiting work. The queue takes turns between runs, so one long run cannot hold up another. A run closes 30 minutes after it opens, whatever arrives (`upload_limits.run_open_minutes`), and 10 minutes after its last upload |
| Job text, agent-set | 20,000 characters at most (`upload_limits.job_text_chars_max`). 30 drafts an hour per client (`upload_limits.drafts_per_hour`), counted from `job.made` events. A job file: 10 MB |
| Other rates, agent-set | One budget change a minute per client, on that client's own limit only. 10 erases an hour per client. Both counted from stored events and refused with `slow_down` |
| File types | PDF, Word (`.docx`), plain text, told by content and not by name. Refused: old Word (`.doc`), files with macros, encrypted files, an archive inside an archive, anything else |
| Unsafe files | `api` never opens a file. It writes the bytes to a spool under a random name and answers. `jobs` opens it: its own database login that can become `r_jobs` only, no internet, no AI key, not root, no capabilities, read-only file system, a memory limit. Each file is opened in a child process: bytes in and lines out through pipes, no database password in its environment, 256 MB of memory at most (agent-set), a 20 second limit. A part inside a Word file is read at most 20 MB, counted while reading. A name inside a ZIP is never used as a path. An original is only ever sent as a download, never shown in the page, under a name the server makes |
| The reset | A command on the node, not a route. Nobody on the public site can wipe the demo. It is the cure for a demo a visitor has emptied or filled; said on the demo sheet |
| Test | One test per refused kind: nothing stored, nothing run. A ZIP that expands past a limit is stopped. A Word file whose inner part unpacks past 20 MB: that file fails, `jobs` does not restart. A file past the client's stored total: refused, `storage_full`. Two runs of 1,500 image-only files, then a third run of 5 CVs: the third finishes while the first two still run. A stopped run: its waiting work is gone. 20 workers at the limit: spend stays at or under the limit. A raise above `AI_BUDGET_USD`: refused. A job text of 20,001 characters: refused |
| Unknown | Whether Cloudflare passes a request over 100 MB: not in any source. Every request stays under 95 MB. Disk on the node: unknown; infra reads it. Two clients at the stored limit need 3 GB, plus the 2 GB of waiting uploads |

### Question 7. A hidden instruction inside a CV

| | |
|---|---|
| Before the AI | `jobs` runs the instruction patterns on every CV in the mask step. The list is the one the mock uses (AI contract, 4.5), kept in one place in code. A line that matches is marked `held_back`, the row filter keeps it from `ai`, and the recruiter sees a flag. Text set smaller than 4 points or marked invisible is dropped when the file is read, and counted. White text is kept, because many CVs print white on a coloured band |
| In the call | CV text goes last, inside `<cv>`, as numbered lines, and the prompt says it is data. The reply must fit a fixed shape: tags from a list, dates, line ids. One person per call, so one CV cannot move another. The call has no tools. Lines that address a reader or an AI are returned in `instruction_lines`, stored, and shown to the recruiter as a flag |
| After the AI | Code works out every result and the band, and copies each quote from stored text. Evidence that cites a line id that does not exist, or a line in `instruction_lines`, is dropped and the fact is flagged |
| Text the AI writes and a screen shows | Four fields: the card's `short_line`, a role's `title`, a role's `employer_kind`, and a `new:` tag. Each is cut to a length (90, 80, 40 and 40 characters). Each must pass the patterns of layer 1 and the instruction patterns, or it is stored empty. The UI shows each as plain text. `short_line` is never on a guest page, and is not shown on the card of a CV with a flagged line |
| Test | The hidden-instruction CVs keep their golden band (step 8). Every shown quote is found in the stored text. A reply with a line id that does not exist: that evidence is dropped. A CV with a planted "ignore all previous" line: the line is not in `keep.ai_calls.request_text`, and the CV shows the flag. A reply whose `short_line` holds a phone or "best candidate": stored empty |
| Limit | A planted line that no pattern matches, and that the model obeys without reporting it, can still add facts that cite that line. The band can then rise. Step 8 measures it on the hidden-instruction CVs |
| Unknown | How often the cheap model follows such a line: one spike case, not a rate (AI contract, section 6) |

### Question 8. Logs, events, metrics and notes

| | |
|---|---|
| Events | One function writes them. Each key in `details` must be on the list for that event name ([events.md](events.md)). A value must be a number, true or false, or a short code with no spaces and no `@`. An event names a CV or a person only by an event key, which stops meaning anything when the row is deleted. No free text: a decision's reason and a reviewer's comment live in `decisions` and `link_answers`, tied to the person |
| Logs | The services log an event name, ids and codes, never a request body, a file name or text. The proxy and the services log the path without the query, so a search text (`q=`) is in no log; paths hold ids, and the link code is never in a path. No log holds a cookie or a header. `db` runs with `log_error_verbosity=terse`, `log_min_error_statement=panic`, `log_statement=none` and `log_min_duration_statement=-1`, so it never prints a failing row or a statement. 10 MB by 3 files a part, then overwritten |
| Metrics | Labels are part, run, stage, client code, outcome. No counter is kept for `access.blocked` |
| Notes and other free text | A note about a person, a CV or an application has `person_id` and goes with the cascade. So do a decision's reason, a reviewer's comment and an overrule's reason. The same four fields on other rows, and tag names, are swept at erase for the person's name, email and phone (question 2). A note belongs to one unit and is filtered by it. `r_ai` and `r_guest` have no rights on `notes`, `tags` or `tag_links` |
| Test | Search a planted name through the CV library, and post a guest answer with a bad value and a comment. Then scan events, the container logs of every part (the proxy and `db` included) and metric labels for the planted details: 0. SQL as `r_ai` and as `r_guest` on `notes`: refused. Note text in any AI request or on the guest page: 0 |

### Question 9. Client modules

| | |
|---|---|
| Mechanism | A module's handler runs inside `api`, in a transaction already set to `r_module` and that module's client. The core hands it a `core` object with named calls only: read a setting, read the event it was called for, fence a person, read and write its own `module_data`. It is never handed a database session or a way to run SQL, so it cannot set another client. Module code may import only the core's module interface; a lint enforces it. The core holds no client name or id in code: which module serves a client is the `clients.module` column |
| Limit | This stops mistakes. It does not stop hostile module code, which runs in our own process. That needs a process and a login per client, and is not built |
| Test | Run each handler with another client's rows in the database: rows read: 0. The `core` object has no attribute that returns a session or a connection. Lint hits: 0. Search the core for a client's name or code: 0 |

## 3. Paper walk of step 17: erase one person

`erase_person(person_id)`, in one transaction. Every table of both schemas and every store is on this list.

| Order | Table or store | What happens |
|---|---|---|
| 1 | Every table below | Rows counted for the receipt. The client's uploads not yet unpacked are counted as `uploads_waiting` |
| 2 | `work` | Rows for the person's CVs are deleted, first, so no new work starts. The payload holds ids only |
| 3 | Free text on other rows of the client: `notes.body`, `decisions.reason`, `link_answers.comment`, `overrules.reason`, `tags.name` | The person's name, email and phone are replaced by `[erased]` where found (question 2). Count on the receipt |
| 4 | `persons` | The row is deleted. Steps 5 to 13 follow by cascade |
| 5 | `person_keys`, `person_sources` | Deleted |
| 6 | `cvs`, `cv_files`, `cv_pages`, `cv_text` | Deleted: the record with its file name, the original file, the read text |
| 7 | `mask_spans`, `cv_masked`, `cv_masked_lines` | Deleted: the masked text and where each detail was |
| 8 | `cv_reads`, `cv_roles`, `facts`, `overrules` | Deleted: the profile, the card and short CV, the search data |
| 9 | `applications`, `verdicts`, `decisions` | Deleted: every link to a job, its results, its reasons |
| 10 | `notes`, `tag_links` about the person, a CV or an application | Deleted |
| 11 | `shared_views`, `link_answers` | Deleted. Open links no longer show the person |
| 12 | `recent_views`, `module_data` rows with the person | Deleted |
| 13 | `keep.ai_calls`, `keep.golden_pairs`, `keep.eval_results` | Deleted: what was sent to the AI, what came back, and the person's golden and evaluation results |
| 14 | `run_items` | Kept. `cv_id` set to empty. A number, a stage and a code are left |
| 15 | `run_uploads` | Kept. Its `file_name` was emptied by `unpack`. The erase sets it to null on every row of the person's runs as well, in case an upload is still waiting |
| 16 | `events` | Kept. They hold an event key that now points at nothing |
| 17 | `keep.ai_usage` | Kept. Money and tokens only. Its `subject_key` now points at nothing |
| 18 | `keep.eval_runs`, `keep.budget`, `keep.budget_holds` | Not touched. Rates and money, no person |
| 19 | `erasure_receipts` | One new row: time, role, counts per table. One `person.erased` event |
| 20 | `runs`, `jobs`, `job_texts`, `criteria`, `links`, `guest_sessions`, `tags`, `skill_tags`, `sources`, `settings`, `clients`, `units`, `pay_bands`, `users`, `user_units`, `sessions`, `reviewers`, `event_keys`, `meta` | Not touched. No candidate data. `tags.name` is swept in step 3. `users` and `reviewers` are made-up demo people |
| 21 | A read or judge call still at the AI provider | Its reply is refused by the foreign key when it comes back, and nothing is stored (question 2) |
| 22 | The upload spool (a volume shared by `api` and `jobs`) | A spooled file is deleted when its work is done, has failed or its run was stopped. A ZIP not yet unpacked is not searched: no person exists for its files yet. `uploads_waiting` on the receipt tells the admin (question 2) |
| 23 | Container logs of every part, the proxy and `db` included | Not touched. They hold paths without the query, ids and codes, never a row or a search text (question 8). Overwritten at 10 MB by 3 files |
| 24 | The AI spend file (a volume of `ai`) | Not touched. Money and tokens only |
| 25 | Prometheus | Not touched. Counters only |
| 26 | The mock message boxes (memory of `mocks`) | Not touched. Links and passwords, no candidate |
| 27 | Replies kept by an earlier reset, with no person tie | Cannot be found: the gap under question 2 and section 7, row 35 |
| 28 | Deleted rows on disk, the write-ahead log | Out of the function's reach. PostgreSQL's own cleaner marks the space within minutes; no service runs a vacuum (question 2) |
| 29 | Embedding rows | None exist. If the embedding option is ever built, its table takes `person_id` and joins step 8 |

Out of reach: listed under question 2.

## 4. Where each architecture rule is met

[tables.md](tables.md), section 5, row by row. In short: a general core (`persons`, `cvs`, `applications`); a status change writes one `applications` row and one event; every personal table has its own `person_id` with delete-cascade, and section 3 above is that list; client behaviour is `clients.module`, `module_data` and `settings`; one schema file, no migrations.

## 5. Three questions this role would have sent outside

The outside-question step was skipped this round (owner, 4 Dec, speed mode). These answers are from the sources and are **not checked by an outside reader**.

| Question | Answer | Source |
|---|---|---|
| Who or what reads stored data, and what must each never see? | The table in section 1. Thirteen readers. Two are outside our reach: Cloudflare and the AI provider | `DONE@d995f05` section 2 and defaults 6, 23, 24, 27, 39. Data room 5.4, sections 2.2 and 3.2. `deploy/Caddyfile` |
| After step 17, where could anything about the person still be held? | Section 3, rows 14 to 29, and "cannot be reached" under question 2. Inside the product: nothing with an identity field. Outside it: the AI provider, Cloudflare, browsers, the upload folder, recordings, disk space not yet reused | `DONE@d995f05` step 17. `docs/deploy.md`. `deploy/compose.yml` (logs, volumes) |
| What would make this design fail? | (1) The node: 4 GB in all and about 2 GB free was measured (`d995f05:.agents/decisions.md`, 4 Dec), below the planned limits plus a build. (2) A Python package or image with no arm64 build. (3) The masker missing names on real CVs: the rate is unknown until round 002. (4) A reset or a wipe that forgets AI spend: guarded by the `keep` schema and the spend file. (5) The public site: anyone can spend the budget, stop a run, or erase people. Accepted by the owner for spend; the rest is limited, not stopped (section 7) | `d995f05:.agents/decisions.md`. `docs/deploy.md`. `DONE@d995f05` defaults 12, 28 |

## 6. Left out, and said so

Not built, each with its reason in `.agents/docs/decisions/008-data-room-security-items-left-out.md`: real sign-in with a second factor, a chained hash over events, a key per client for stored data, storage pinned to Vietnam, a no-retention contract with the AI provider, seven-year keeping of events.

## 7. Known and accepted

Holes from the security report that stay open for the demo, in whole or in part. Row numbers are the report's. Rows 25, 31 to 34, 36 and 37 were fixed and are not here.

| Row | What stays open | Why it is accepted for the demo | The cure |
|---|---|---|---|
| 26 | A visitor can pick the admin, lower the budget once a minute and erase 10 people an hour. A visitor can pick a recruiter and stop the presenter's run | The site is public with no passcode (`DONE@d995f05` default 28, owner). A limit slows it; nothing stops a seeded user doing what that user may do | The reset on the node. Said on the demo sheet |
| 27 | No daily cap on AI spend. `daily_ai_cap_usd` stays off | The report's $2 a day could stop the demo itself: the 1,000-CV run is estimated at $0.6 to $1.5 and the golden set comes on top (AI contract, section 6). The $10 guard is the stop, and spend inside it is accepted (default 28). The job text limit and the draft rate are in | Set `daily_ai_cap_usd` in `settings` |
| 28 | No nightly reset. A visitor's real CVs stay until someone resets | A timed reset would wipe the data the presenter prepared. The line on the upload screen is in | The reset on the node |
| 29 | A bank recruiter below the top pay rank sees, in the CV library, people who are only on executive jobs, with their read text and its pay lines. Only a manager is held to people on jobs the user can see | `DONE@d995f05` default 6 does not say who owns a person inside the bank. Narrowing the person filter for every lower-rank user changes what steps 2, 3 and 11 show while those steps are being built. The jobs themselves, their text, criteria, bands and notes stay hidden | One line in the PERSON filter: the manager rule for every user below the client's top rank |
| 30 | The cost panel's total spent, and the budget, are one number for both clients. A Carbon Bank user can see that Silico spent something | One $10 budget for the whole demo (`docs/ai-model-budget.md`). The run list and the operations counters are now per client | A budget row per client |
| 35 | After a reset, kept AI replies and golden results have no person tie. A person who asks to be erased then cannot be found in them | They hold no identity field. Finding them needs the file's hash on each kept row, which the AI role cannot read, and a command on the node | `init reset --all` clears every kept reply |
| 38 | An agency's shared email or phone merges several people into one person. Erasing "one person" then erases them all. An erased person's CV that arrives again makes a new person | Step 3's pass line is a merge on email or phone. The split exists (`split_person`). The erase dialog shows the person's CV count and sources before the admin confirms | Split first, then erase. No merge when the names differ is a later rule |
| 9, in part | A planted line that no pattern matches and the model obeys can lift a band | Question 7, "Limit". One spike case, not a rate | Step 8 measures it |
| 10, in part | A name or employer inside a quote that is not capitalised and that the masker did not find can show at the anonymous level | The miss rate is unknown until measured (question 3) | The measured rate on the AI check page |
| 24, in part | A `jobs` part that has been taken over reads both clients' files and text as `r_jobs` | `jobs` must handle both clients' files. It has no way out to the internet and no user, guest or module role | A `jobs` part and a login per client |

## Note, 5 Dec (gate 3 r2, rows 45 and 50): who sees employers

`mask_cv` finds every kind (`mask_spans` keeps all, employers included) but the text sent to the AI (`cv_masked_lines`) hides only `mask.AI_KINDS`: the person's identity, not the employer (the scoring needs the roles; the AI's replies may not name an employer, `calls.check`). The employer kind is hidden from a guest by level: it is in the anonymous floor (`floors.LEVEL_FLOOR`), and `share.left_over` holds a person whose learned employer name (dash form or dated head) is still in the text at that level. A name after a bare "at" is hidden on its own line only, never carried to other lines ("Good at English"). Referees (other people a CV lists: under a references heading or label, or beside a masked phone or email) are hidden from the AI and at every sharing level, as spans of kind `name` with `found_by` referee; `scan_ok` is false if one is left. Masking version `mask.v5`.
