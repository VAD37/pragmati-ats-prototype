Agent draft.

# Flow 2, Carbon Bank: intake from many sources, and the bank manager's review

Handout flows CB-F3 (intake) and CB-F5 (shortlist review). Carbon Bank only. Uses the anchor's upload and screening. Must steps 2, 3, 10, 12 to 17 ([criteria.md](criteria.md)). Numbers: [number-check.md](number-check.md), rows in brackets.

## User

| User | Goal |
|---|---|
| Carbon Bank recruiter | Bring CVs from job boards and referrals into one place, keep notes next to them, and get the bank manager's answer on a shortlist |
| Bank manager (no account) | Read a masked shortlist and answer yes, hold or no for each person. The bank's only approver; the risk committee works through this manager (`DONE@d995f05` section 2) |

## Steps today

From the handout. "Detour" marks a move into a tool outside the product.

| # | Step | Tool | Detour |
|---|---|---|---|
| 1 | The recruiter logs into each job board daily and downloads ZIP files that expire in 48 hours. Consent times are lost | Job boards | Detour |
| 2 | The CVs sit in a local folder on the remote desktop. They are lost when it resets | Local folder | Detour |
| 3 | The recruiter types names, phones, emails and sources into a personal Excel sheet and finds duplicates by eye | Excel | Detour |
| 4 | Uploads above 25 CVs time out (N20). The recruiter uploads 10 to 15 at a time, or skips the upload | Old product, in chunks | Detour |
| 5 | The recruiter makes a share link. The committee gets "access denied": 71% of clicks fail (N26) | Old product | |
| 6 | The recruiter emails 5 to 10 unredacted PDFs (N27) with ID numbers, phones and pay, plus an Excel shortlist | Outlook, Excel | Detour |
| 7 | Reviewers answer on separate threads. The recruiter copies the answers back into Excel | Outlook, Excel | Detour |

Intake lag today: 2 to 4 days (N5). Review today: 7 days (N6). Switches: 3 at intake (N17), 2 outside tools at review (N18).

## Steps after

| # | Step | Must step |
|---|---|---|
| 1 | The recruiter uploads batches from two job boards and referrals. Each batch carries its source. Each CV carries its consent time. The job shows a count per source | 2 |
| 2 | Repeated files are skipped. One person from two boards is one record with both sources. A wrong merge can be split | 3 |
| 3 | The recruiter writes notes and sets tags on CVs and jobs, and filters by tag. No outside sheet | 10 |
| 4 | The recruiter adds 5 people to the shortlist and hides ID number, phone and pay with one click. The name shows | 12 |
| 5 | The recruiter sends a masked link to the bank manager. The short link and the password go out in two mock messages. A "Waiting" list tracks it | 13 |
| 6 | The bank manager opens the link, types the password and answers yes, hold or no for each person, with a comment | 14 |
| 7 | A wrong password 5 times, an ended link, or a taken-back link is refused | 15 |
| 8 | The answer shows in "Needs you". The recruiter confirms. Accepted people move to "ready for HR", which is named and not built | 16 |
| 9 | An admin erases a person on request. A receipt remains | 17 |

Outside tools after: 0.

## Exact mechanism

| Part | What it does | Source |
|---|---|---|
| Source label | A label on each upload batch, from a list per client. Reading job-board export files is a should step | `DONE@d995f05` default 40 |
| Duplicate check | Same file: skipped. Same person by email or phone: one record, every source kept | `DONE@d995f05` default 3 |
| Notes and tags | Free text and tags on a CV, a job, and the link between them. Never sent to the AI, never shown on a guest link | `DONE@d995f05` default 39 |
| Masked view | Name, role history, certificates show. ID number, phone and pay are hidden. Shown on the page as an assumption | `DONE@d995f05` default 13 |
| Protected link | Random link code and random password, stored as hashes. 5 wrong tries lock it. It ends at 72 hours (N32, N33). The recruiter can take it back. Every open is logged | `DONE@d995f05` default 23 |
| "Needs you" and "Waiting" lists | One in-app list of answers to act on, one of links out | `DONE@d995f05` default 8 |
| Erasure | One action removes the file, read text, search data, stored AI results and notes, and leaves a receipt | `DONE@d995f05` default 9 |

## What fails and how it recovers

| Failure | What the user sees | Recovery | Level |
|---|---|---|---|
| One person merged wrongly from two boards | One record with two sources | The recruiter splits it | must 3 |
| Wrong password 5 times | "This link is locked" | The recruiter sends a new link | must 15 |
| Link older than 72 hours | "This link has ended" | The recruiter sends a new link | must 15 |
| Link sent to the wrong person | The recruiter takes it back; it is refused | The recruiter sends a new link | must 15 |
| The manager asks for an original CV | Request waits for the recruiter | The recruiter approves or refuses; both logged | should 1 |
| A person withdraws | They leave the shortlist; the open link shows the current list | None needed | should 2 |

## Parts by client

| Shared | Carbon Bank only | Silico only |
|---|---|---|
| Upload with source and consent, duplicate check, notes and tags, shortlist, identity hiding, protected link, guest page, "Needs you" and "Waiting", erasure | Masked level (name shows; ID number, phone, pay hidden). Reviewer is the bank manager. Next stage named "ready for HR". Committee notice and HR hand-off are should step 10 | Not used in this flow |

## Events

| Event | Holds | Must step |
|---|---|---|
| Batch received | Source, count | 2 |
| Duplicate skipped; records merged; merge split | Counts, role | 3 |
| Note written; tag set | Writer's role | 10 |
| Added to shortlist; identity hidden for sharing | Counts by kind | 12 |
| Link made | Level, end time | 13 |
| Mock message sent | Kind: link or password | 13 |
| Link opened | Link, time | 14 |
| Reviewer decision | Reviewer's role, value | 14 |
| Link refused | Reason: locked, ended, taken back | 15 |
| Status changed | Recruiter's role, old, new | 16 |
| Person erased | Receipt, no personal data | 17 |

## Impact Statement

Course wording, deck page 6. Days saved are projections from the handout, labelled so on screen (`DONE@d995f05` default 16).

**Carbon Bank.** By implementing sourced bulk intake with one record per person, notes and tags in the product, and a protected masked shortlist link for the Carbon Bank recruiter and bank manager, we eliminate the local folder, the personal Excel sheet, chunked uploads and the Outlook packet of unredacted CVs, improving shortlist review time from 7 days to 3 and tool switches from 5 to 0, driving 4 more of the 22 days Carbon Bank must cut to bring time-to-offer from 46 days to 24 (projection), with 0 CV files sent by email.

| Step maths | Value | Row |
|---|---|---|
| Removed at intake: today steps 2, 3, 4 | 3 switches to 0 | N17 |
| Removed at review: today steps 6, 7 | 2 outside tools to 0 | N18 |
| Switches in all | 3 + 2 = 5, to 0 | N17, N18 |
| Handout stage 4 "Shortlist and Risk Gate" | 7 days to 3: minus 4 days | N6 |
| Days to cut in all | 46 minus 24 = 22 | N1 |
| Share this flow gives | 4 of 22. With flow 1: 8 of 22 | N1, N2, N6 |
| Intake lag | 2 to 4 days today. Days saved: unknown, 0 to 4. Not in the statement | N5 |
| CV files sent by email | Measured: files exported or emailed, step 13. Pass line 0 | criteria step 13 |

No statement claims the 65% margin floor (N28). The approval tracker in Excel stays (selection sheet, "What this set gives up").
