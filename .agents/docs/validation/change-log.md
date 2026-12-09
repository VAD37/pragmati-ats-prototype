Agent draft.

# Clinic Change Log (Artifact 11)

The brief asks for real recruiter feedback from Saturday and the revisions shipped by Sunday (`sources/session6/week3-delivery-brief.md:91`). This file holds only what exists. Each row has: the feedback, who said it, real or simulated, adopt, park or reject, the reason, what shipped, and the commit.

Rules: a row is real only when a named person said it. Agent personas are not run for this log. No recruiter remark is written here before the clinic, and none is made up. A decision is the owner's; the drafter fills the columns from the file `d995f05:.agents/owner-feedback.md` and the commits named there, and does not add a decision the owner did not make.

State on 5 Dec, 00:50 Vietnam time: the clinic is on 5 Dec (today, morning). It has not been run. The clinic section below is empty.

## 1. Clinic feedback (Saturday 5 Dec)

The clinic is on 5 Dec. No recruiter has given feedback yet. Rows go here after the clinic, one per remark, in the table below.

| # | Feedback, word for word | Who said it | Real or simulated | Adopt, park or reject | Reason | What shipped | Commit |
|---|---|---|---|---|---|---|---|
| | | | | | | | |

## 2. The owner's own feedback before the clinic

These came from the owner while the product was being built, and the owner's rows are real. "Who" is the owner, role: the person who decides what the pilot must show. The decision of each was "adopt": every row below was acted on, because the owner's file `docs/guide.md` ranks the owner's own notes first. The "reason" column is the owner's own line, in short. Only rows marked fixed in `d995f05:.agents/owner-feedback.md`, with a commit named there, are listed. Rows still open or picked up (4, 7, 8, 10, 11, 18 to 20, 22, 24 to 37 in that file) are not here: they have not shipped. Row numbers are those of `d995f05:.agents/owner-feedback.md`. The commit hashes are copied from that file and exist in git.

| # | Feedback | Who said it | Real or simulated | Adopt, park or reject | Reason | What shipped | Commit |
|---|---|---|---|---|---|---|---|
| 1 | The sign-in page lists ten names nobody remembers. The owner knows two clients and wants one user per client who can do everything | The owner | Real | Adopt | Fewer clicks to start; one user per client (`d995f05:.agents/DONE.md`, default 60) | The sign-in page is two client cards; one click signs in the client's one recruiter | `42f58dd`, `a8d1e96` (page); `a4c32b3`, `88639ff`, `268d570` (back end); `8009833` (core) |
| 2 | Text is hard to read. Nothing says which client you are in; no made-up logo | The owner | Real | Adopt | Readability, and knowing where you are (default 61) | A made-up logo, name and accent colour for each client on every screen; body text 16 px | `42f58dd` |
| 3 | The mock data does not follow the data room: Carbon Bank has 42 branches, Silico more than 10 clients; "team" means nothing; who signs for each unit | The owner | Real | Adopt, shipped in part (seed and schema; the file says screens follow) | The data room is the source (default 62) | Carbon Bank: 6 main branches, 42 branches, 8 departments. Silico: 18 client pods. Each unit names its manager. The words come from the client's settings | `8009833` |
| 5 | Why several sign-ins for several pods? One user handles many clients' data | The owner | Real | Adopt | One recruiter works across pods (default 64) | One recruiter per client holds every unit; units form a tree | `8009833` |
| 6 | Wants a Hyperplexed-style role for animation and fun | The owner | Real | Adopt | Motion that explains what changed (default 65) | Pointer glow, staggered lists, count-up numbers, row flash, live run stage; off under reduced motion | `42f58dd` |
| 9 | A normal recruiter uses Settings too. Do not split normal against admin: everyone is an admin | The owner | Real | Adopt | One kind of staff user (default 68) | No action or page gated by user type in the back end and the database | `88639ff`, `8009833` |
| 12 | The same blunder in the schema: built to fit two pilots, not a general core with modules | The owner | Real | Adopt, shipped in part (schema and core; screens follow) | A general core first (default 70) | One general schema with client modules; no client name in the schema; a third client runs on rows and settings | `8009833` |
| 13 | The word "demo" is everywhere; treat it as a real product pilot | The owner | Real | Adopt | A product, not a demo (default 71) | No "demo" on any screen; the sign-in page says "Pragmati pilot" | `a8d1e96` |
| 14 | One user per client, a recruiter with full rights; no sign-in personas | The owner | Real | Adopt | Same as row 1 (default 60) | Page: one card per client; core: one recruiter per client with full rights | `8009833`, `a8d1e96` |
| 15 | Tags as a dropdown do not scale; search by tag | The owner | Real | Adopt | Tags at scale (default 72) | A tag is picked by typing, with at most 8 suggestions; the same box filters the list | `4e09e2a` |
| 16 | Where is my notification; what was done recently | The owner | Real | Adopt | What happened lately (default 73) | A bell with a count and a "Recent" panel built from the activity log | `4e09e2a` |
| 17 | Telling apart CVs with the same name and title | The owner | Real | Adopt | Two people told apart on the card (default 74) | A second line on a card that shares a name: what differs, and a 6-character reference | `4e09e2a` |
| 21 | A colour theme switch | The owner | Real | Adopt | Colour themes (default 78) | Light and Dark in the header; the client colour stays the accent | `4e09e2a` |
| 23 | Why download the PDF; preview in the page, nothing kept on the local machine | The owner | Real | Adopt | Reading a CV without downloading it (default 80) | The CV is read in the page, page by page, with quoted lines marked; download links removed | `4e09e2a` |

The owner's file says what each row's proof is (a script run or a screenshot path). This log does not repeat it.

## 3. Simulated rows

None. The brief's rule is that a simulated row may be written before the clinic if it is labelled simulated. None was written: no agent persona was run for this file, and none of the rows above is a persona's remark.
