# Contract: Job, results and shortlist · `/jobs/:id` (confirmed)
Files: `web/src/screens/job/Screened.tsx`, `job/JobHead.tsx`, `job/CvRow.tsx` (after the overhaul), `share/ShareBar.tsx`, `web/src/ui/kit.tsx`, `ui/aiTrouble.ts`, `web/src/i18n/en.ts`, `share.en.ts`. Roles, not CSS classes: the overhaul (Celadon) may rename them.

- **Persona:** P1 Huy, 40–150 CVs screened for one role, client waiting.
- **Came to:** find the few people worth calling, and get them to the client.
- Phuc: "a lot of information … confused of what are all the features" (S7 01:57). This screen gets the hardest cut.

## Tier 1 (≤3, above the fold at 1366×768)
1. **The ranked list**: each row = name, title, years · fit label · **one plain why-line** ("Meets 5 of 6 must-haves. Short: 3 of 4 years in DevOps"). Top row visible without scrolling. By the row's screened-by value: `ai` → nothing added; `rules_only` → quiet tag "Keyword check" after the fit label; `needs_person` → "Check by hand" in the fit label's place (no colour band). Where the person changed the fit, the second label reads "AI" only for `ai`, else "Keywords".
2. **Shortlist bar**: "2 on the shortlist: Khoa, Lan" + the one primary **"Send shortlist (2)"**. With 0: "Add candidates from the list." and the button disabled with that reason.
3. **Status line** in one slot: while reading, the progress line ([progress.md](progress.md)); when done and any row is not `ai`, the AI line (below); else gone.

## AI off or failed: the AI line (graceful degradation, recruiter side)
- Count first: "12 of 49 got a keyword check only" (+ "· 3 wait for you" when `needs_person` > 0). Reason, one of three, from `GET /api/ai/state` `mode`: `off`, `budget_off` → "The AI is off for now."; `fault_timeout`, `fault_invalid`, `down` → "The AI did not answer."; `fault_low_conf` → "The AI was unsure." Then "Your calls and the shortlist still work."
- AI back on (`mode` ok) → link "Read the 12 again" (the existing rescreen, `POST /api/jobs/{id}/rescreen`). The line goes when every row is `ai`.
- Counts come from the list reply (additive: `by_screened` {ai, rules_only, needs_person}), never from the loaded page of rows.

## Next stage
- Open a row (1) → candidate panel → "Add to shortlist" (1) → "Send shortlist" (1). Budget **3** to the send dialog. Export: **1** click to a file.

## Secondary actions (≤3 visible, none primary)
- Fit filter: All / Strong / Good / Partial / Low (the band strip stays, it is the filter); "Check by hand n" joins the strip only when n > 0.
- "Upload CVs" (outline, in the header). **"Export list (49)"** (quiet, in the header beside it, never `.primary`, so U4 keeps one).

## Export (Silico Excel path, `GET /api/jobs/{id}/export.csv`)
- Every screened row of the job in ranked order, whatever the filter (Excel filters it). Columns: Rank, Name, Title, Years, Fit, Why, Must-haves met ("5 of 6"), Checked by (AI / Keywords / By hand), Your call, On shortlist, Email, Phone. Email and phone only on shortlisted rows (as in the panel; Decree 13). UTF-8 with BOM (Vietnamese names in Excel); a cell starting `=`, `+`, `-`, `@` gets a leading `'`. File "<job title> <yyyy-mm-dd>.csv". Hidden when the list is empty.

## Tier 2 (behind one "More" menu, a "Filter" button or a collapse)
- On `web/src/screens/Jobs.tsx`, each draft row links to its criteria task. In `JobHead.tsx` the job status opens a short explanation of its ATS lifecycle, where to check external publication, and a link to integrations.
- Decision, source, tag filters and name search → one "Filter" button opening the row of filters.
- "Missing must-haves first" order. "Screen again". Tags, Notes, Edit title.
- Job description and "What this job asks" → one "Job criteria" button (side panel today takes a third of the width).
- "Links for this job", "Before and after", level picker, "Hide identity" (hiding happens on send).

## Never shown to this persona
- "AI cost added $0.00", AI call counts, the ½ / ✓ / ✗ icon strings without words, "ref B6B178", sort-rule hint ("Inside each fit: more nice-to-haves met first…"). The words model, prompt, mock, fallback, fault, timeout, invalid, low confidence, "Demo:", `rules_only`, `needs_person`. "AI" on a fit the AI did not give. In the CSV: ids, cost, criterion or line ids, notes.

## After each action
- Fit filter → list and count change in under 1 s, "Showing 3 strong fits. Show all". Shortlist from a row → toast "Khoa is on the shortlist". Send → [send.md](send.md).
- Export → the file downloads, toast "49 rows saved to a sheet" (while reading: "45 rows saved. 4 still reading."). Fails → toast "The sheet did not download. Try again."

## States
- Loading: 8 grey rows. Empty (no CVs): steps strip + "Next: upload CVs" + one primary "Upload CVs" (exists, keep). No match for filters: "No CVs match. Clear the filters." Error: "The list did not load. Try again."

**Words.** Use: "fit", "meets", "short", "must-have", "shortlist", "send shortlist", "keyword check", "check by hand", "export list". Banned: "screened", "screen again" (as a top-level button), "AI cost", "decision" (say "your call"), "band", "partly" (say "short").
