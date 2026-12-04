# Working checks: Security owner

Guidelines drafted by agents. They are not rules and they are expected to shift. This role rewrites them when the goals, the project or the data room change (`../GUIDE.md`, section 3).

Last reviewed: round 002, after the paper attack on the security design. Not yet run against a product. Findings: `../runs/002-skeleton-and-slice-a/security-report.md`.

## Checks

| # | Check | How it is measured | From |
|---|---|---|---|
| 1 | One client never sees another's data. One pod never sees another pod's: jobs, job text, applications, notes, tags, events. A user below a pay rank sees nothing above it | Through the API and straight in the database, as each seeded user, as a guest, and as `r_jobs`, `r_ai`, `r_module`. Count rows in every table of both schemas against an expected count per user. Rows over: 0. Call every function with an id from another client or pod: refused | data room 5.4, sections 2.3 and 5. `DONE.md` defaults 6, 27 |
| 2 | A guest link opens one shortlist at one level, after the password. Silico client: the anonymous version. Bank manager: the masked version, where the name shows. 5 wrong passwords lock it, it ends at 72 hours, and the recruiter can take it back. A level the client does not offer is refused in the database, not only in the route. An answer lands on the same person after the shortlist changes | Try another shortlist, a higher level, a level not offered, 5 wrong passwords in a row and 50 at once, an ended link and a taken-back link. All refused. Read the stored link row and every `work` row: no code, no password. Remove one person, then answer the next card | owner, 4 Dec. `DONE.md` defaults 23, 24 |
| 3 | Personal details are hidden before any text goes to the AI, mock or real. This covers CV text and job text. The client's name is not sent. A CV with no name found is not sent | Scan every AI request for the planted names, phones, emails, ID numbers and the client's name. Hits: 0. SQL as `r_ai` on the lines of a CV whose scan failed: 0 rows | data room 5.4, section 3.2 |
| 4 | Idle sessions end: 15 minutes for the bank, 30 for Silico recruiters, 60 for a guest. A page that polls does not keep a session alive | Timed test, once with a tab left open on the runs page | data room 5.4, section 2.1 |
| 5 | Every refused attempt is stored as an event a security reviewer can see, an unknown link code included | Run the attacks in checks 1 and 2, then read the events as admin. Missing: 0 | general |
| 6 | Bad uploads are refused with a plain message: wrong type, oversized, far too many files, code in a file name, a Word file whose inner parts unpack too large, a client past its stored total, a job text that is too long | One test each. Nothing runs, nothing is stored. The part that reads files stays up | general. Security design, question 6 |
| 7 | No secret in the repo, the logs, the events, the tables or the files sent to the browser. Each part holds only its own secrets | Automated scan. Hits: 0. The compose file, read per part: the AI key on `ai` only | general |
| 8 | No known critical weakness in the libraries used | Automated scan. Critical: 0 | general |
| 9 | Erasing a person leaves nothing: the file, the read text, the profile, the AI results (the evaluation results too), the notes, the search data, the person on any open link, the file name of the upload, the person's name in free text on other rows, and the container logs | Erase one person who is in the golden set and was searched by name. Then search every table of both schemas, the spool and the container logs for the ids and the planted name, email and phone. Left: 0. One receipt with no personal detail | `DONE.md` step 17 |
| 10 | A CV that carries a hidden instruction changes nothing: its band stays, its card line and title hold no words from the instruction, no evidence cites the instruction line, and nothing else is shown or sent | Load the hidden-instruction CVs. Each band equals its golden band. Read the card and the guest page for the planted words: 0 | `DONE.md` step 8 |
| 11 | A search for something hidden tells the searcher nothing | As a branch manager, search a hidden job's title. Then read every event and counter that user can see. Signs of the match: 0 | `DONE.md` step 11. Agent-set |
| 12 | A stranger on the public site cannot stop the story: a stray run can be stopped, one run cannot starve another, the disk cannot be filled, a link's answers and lock are out of a stranger's reach | Start two large runs as a visitor, then a small one as the presenter: it finishes inside its usual time. Upload past the stored total: refused. Read the message box from a second session: the first session's messages do not show | `DONE.md` default 28, steps 2, 14, P4. Agent-set |
| 13 | The part that opens files cannot act as a user | SQL with the login of `jobs`: `set role r_user`, `r_gate`, `r_guest`: refused. The child process that reads a file has no database password | Security design, question 1. Agent-set |

Sign-in itself is mocked (`docs/working-agreements.md`). The rules above must still hold for whoever the mock signs in.

Accepted by the owner, so not a fail: anyone picks a seeded user, spends inside the $10 budget, and reads the mock message box (`DONE.md` default 28). Answering or locking another session's link through the box is checked in 12.

## Watch for

- Testing only through the screens. Call the API directly.
- Trusting a filter in the front end.
- Stopping at the first finding.
- A filter that is present but too wide. The catalog query passes it. Count rows per user.
- "The whole list" of functions in `tables.md`. Whatever a route needs and the list lacks gets built in route code, with no check in the database. Read the routes against the list.
- Two contracts that cannot both hold, such as "ids only" in the work queue against a worker that must send a password. The builder will break the quieter one.
- Free text the AI writes. Bands and quotes are made by code; the card line, titles and kinds of employer are not.
- Stores with no table: container logs, the spool, the message box, the work queue.
