# Brief: product, round 002

A short fix round. No plan step, no new choices.

**Read:** `.agents/GUIDE.md` section 7, `.agents/conflicts.md` (ticket 1), `.agents/docs/architecture/events.md`, `.agents/docs/architecture/api.md` section 4 (error codes), `.agents/DONE.md` steps 2, 9, 14 and lines 47 to 53.

**Your files:** `.agents/docs/product/criteria.md`, `.agents/docs/product/messages.md` (new; add it to `.agents/docs/product/CLAUDE.md`), `.agents/runs/002-skeleton-and-slice-a/product-report.md`.

**Do:**
1. Criteria steps 9 and 14: the event holds role, old value and new value, and no free text. The reason and the comment are stored on rows tied to the person. Reword Proof and Events to say so.
2. Criteria step 2: accept time is measured at the server from the last byte arriving to the answer leaving. Pages read plus pages flagged "image, not read" equal the pages in the file.
3. In every `**Events:**` line, use the names in `events.md`. Keep the eight field names and the 23 `## Step` headings exactly.
4. `messages.md`: for each error code in `api.md` section 4, one plain message a recruiter reads, and the next step. No codes, no blame, under 20 words each. English, with Vietnamese beside it.

**Done when:** `node tests/checks/run.mjs --stage 1` still shows exit lines 2 and 3 as pass. Paste those lines.
