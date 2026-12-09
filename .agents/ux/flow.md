# Demo flow: one Silico job from sign-in to the client's answer

Persona P1 (Huy) unless marked. Each stage: screen · primary action · what shows right after (status + next step, within 1 s) · next stage · click budget (counted as in `tests/ux`: select = 2, file dialog = 2). Every stage must be reachable from the previous one in 30 s with no typed address.

1. **Sign in** · `/sign-in` ([sign-in.md](sign-in.md))
   - Primary: "Open Silico Offshore Engineering Hub". After: Home loads with the client name. Next: 2. Budget **1**.
2. **Home** · `/` ([home.md](home.md))
   - Primary: "New job". After: the new-job form, step 1 of 4 lit. Next: 3. Budget **1**.
   - When something waits, the "Needs you" row's own button is the way in (e.g. "Check answers"); still one primary on the page.
3. **New job** · `/jobs/new` ([new-job.md](new-job.md))
   - Primary: "Create job" (pick pod + pick template, or paste text). After: toast "Job made" and the criteria screen, step 2 lit. Next: 3b. Budget **4**.
3b. **Check criteria** · `/jobs/:id` while draft ([criteria.md](criteria.md))
   - Primary: "Confirm criteria". After: "Criteria confirmed. Next: upload CVs." and the **upload screen opens by itself** (today it lands on an empty job page and needs one more click). Next: 4. Budget **1**.
4. **Upload CVs** · `/jobs/:id/upload` ([upload.md](upload.md))
   - Primary: "Upload N files" (or secondary "Import sample CVs" for the demo). After: "40 files received. Reading them now: results join the list as each one is ready." and **the job's list opens by itself** with the progress line. Next: 5. Budget **3** (choose files 2 + upload 1), **1** with sample CVs.
5. **Reading in progress** · the job's list with the progress line ([progress.md](progress.md)); the per-file page `/runs/:id` is tier 2 only
   - No primary of its own: the recruiter can already open the first ready CVs. Status line: "12 of 40 ready to review · 28 still reading · 0 could not be read". Ends with "All 40 ready. 3 strong fits." Next: 6. Budget **0**.
6. **Results and shortlist** · `/jobs/:id` ([job.md](job.md), [candidate.md](candidate.md))
   - Open the top candidate (1), read why, "Add to shortlist" (1). After: "Khoa is on the shortlist (1)." and the contact block in the same panel. Next: 7. Budget **2** per person.
7. **Contact** · same candidate panel ([candidate.md](candidate.md)), **in progress by another builder**
   - Primary: "Email Khoa" (opens the recruiter's mail app with the address and the job title). Phone and email have "Copy". After: "Email opened in your mail app." / "Copied." Next: 8 via the shortlist bar. Budget **1**.
8. **Send the shortlist** · dialog from the job's shortlist bar ([send.md](send.md))
   - Primary: "Send shortlist (n)" on the bar, then "Send to Olivia" in the dialog (reviewer filled from the pod's route; names, contacts and employers taken out automatically). After: "Sent to Olivia Hartley. She sees no names or contact details." with link and password to copy, and "Next: her answers show on Home." Next: 9. Budget **2** (+2 copies).
9. **Guest view** (P3) · `/r/#code` ([guest.md](guest.md))
   - Primary: "Open the shortlist" (type password), then per person "Send answer" after Yes / Maybe / No. After: "Answer sent. Person 2 of 3 next." then "All answered. The recruiter takes it from here." Budget **2** to open, **2** per person.
10. **Back to the recruiter** · Home "Needs you" → `/links/:id`
   - Row "Olivia answered for DevOps Engineer: 1 yes" → "Check answers" (1) → "Confirm: move 1 person on" (1). After: "Confirmed. Khoa moved to Interview." Budget **2**.

## Totals and rules
- Happy path, sign-in to sent shortlist with one candidate: **15 clicks** (1+1+4+1+3+0+2+1+2). Walk it with `tests/ux/walk.mjs`; a path over budget is a FAIL.
- The recruiter never lands on `/runs/:id`, `/cost`, `/ai-check`, `/activity`, `/ops` or `/modules` on this path.
- Every action answers inside 1 s with a status line (toast or inline `role=status`) that names the next step in words ("Next: …").
- Carbon Bank (P2) walks the same path; check stage 4–5 at 1366×768 with a 40-CV batch: nothing freezes, the page can be left and the progress line is still right on return.
