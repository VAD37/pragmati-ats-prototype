# Working checks: Security owner

Guidelines drafted by agents. They are not rules and they are expected to shift. This role rewrites them when the goals, the project or the data room change (`../GUIDE.md`, section 3).

Last reviewed: round 0, at setup. Not yet tested against the real work.

## Checks

| # | Check | How it is measured | From |
|---|---|---|---|
| 1 | One client never sees another's data. One Silico pod never sees another pod's. A branch manager sees no executive-band data | Try through the API and straight in the database. Rows returned: 0 | data room 5.4, sections 2.3 and 5 |
| 2 | A guest link shows one shortlist only, with names and pay hidden, and stops working within 72 hours | Try other shortlists and an expired link. Both refused | data room 5.4, section 2 |
| 3 | Personal details are hidden before any text goes to the AI, mock or real | Scan every AI request. Hits: 0 | data room 5.4, section 3.2 |
| 4 | Idle sessions end: 15 minutes for the bank, 30 for Silico recruiters | Timed test | data room 5.4, section 2.1 |
| 5 | Every refused attempt is stored as an event a security reviewer can see | Run the attacks in check 1, then read the events. Missing: 0 | general |
| 6 | Bad uploads are refused with a plain message: wrong type, oversized, far too many files, code in a file name | One test each. Nothing runs, nothing is stored | general |
| 7 | No secret in the repo, the logs, the events or the files sent to the browser | Automated scan. Hits: 0 | general |
| 8 | No known critical weakness in the libraries used | Automated scan. Critical: 0 | general |

Sign-in itself is mocked (`docs/working-agreements.md`). The rules above must still hold for whoever the mock signs in.

## Watch for

- Testing only through the screens. Call the API directly.
- Trusting a filter in the front end.
- Stopping at the first finding.
