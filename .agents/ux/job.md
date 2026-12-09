# Contract: Job, results and shortlist · `/jobs/:id` (confirmed)
Files: `web/src/screens/job/Screened.tsx`, `job/JobHead.tsx`, `share/ShareBar.tsx`, `web/src/ui/kit.tsx`, `web/src/i18n/en.ts`, `share.en.ts`.

- **Persona:** P1 Huy, 40–150 CVs screened for one role, client waiting.
- **Came to:** find the few people worth calling, and get them to the client.
- Phuc: "a lot of information … confused of what are all the features" (S7 01:57). This screen gets the hardest cut.

## Tier 1 (≤3, above the fold at 1366×768)
1. **The ranked list**: each row = name, title, years · fit label · **one plain why-line** ("Meets 5 of 6 must-haves. Short: 3 of 4 years in DevOps"). Top row visible without scrolling.
2. **Shortlist bar**: "2 on the shortlist: Khoa, Lan" + the one primary **"Send shortlist (2)"**. With 0: "Open a CV and add the people worth calling." and the button disabled with that reason.
3. **Progress line** while reading ([progress.md](progress.md)); gone when done.

## Next stage
- Open a row (1) → candidate panel → "Add to shortlist" (1) → "Send shortlist" (1). Budget **3** to the send dialog.

## Secondary actions (≤2 visible)
- Fit filter: All / Strong / Good / Partial / Low (the band strip stays, it is the filter).
- "Upload CVs" (outline button in the header).

## Tier 2 (behind one "More" menu, a "Filter" button or a collapse)
- Decision, source, tag filters and name search → one "Filter" button opening the row of filters.
- "Missing must-haves first" order. "Screen again". Tags, Notes, Edit title.
- Job description and "What this job asks" → one "Job criteria" button (side panel today takes a third of the width).
- "Links for this job", "Before and after", level picker, "Hide identity" (hiding happens on send).

## Never shown to this persona
- "AI cost added $0.00", AI call counts, the ½ / ✓ / ✗ icon strings without words, "ref B6B178", sort-rule hint ("Inside each fit: more nice-to-haves met first…").

## After each action
- Fit filter → list and count change in under 1 s, "Showing 3 strong fits. Show all". Shortlist from a row → toast "Khoa is on the shortlist (2). Contact details are in his panel." Send → [send.md](send.md).

## States
- Loading: 8 grey rows. Empty (no CVs): steps strip + "Next: upload CVs" + one primary "Upload CVs" (exists, keep). No match for filters: "No CVs match. Clear the filters." Error: "The list did not load. Try again."

## Words
- Use: "fit", "meets", "short", "must-have", "shortlist", "send shortlist". Banned: "screened", "screen again" (as a top-level button), "AI cost", "decision" (say "your call"), "band", "partly" (say "short").
