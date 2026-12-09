# Contract: Reading in progress · progress line on `/jobs/:id`; per-file page `/runs/:id` (tier 2)
Files: `web/src/ui/kit.tsx` (`Track`), `web/src/screens/job/Screened.tsx` (live strip), `web/src/screens/RunPage.tsx`, `web/src/i18n/en.ts`.

- **Persona:** P1 Huy right after upload; P2 Khanh coming back after the Citrix time-out.
- **Came to:** know how many CVs can be looked at now, how many are still coming, and whether anything is lost.

## Tier 1 (≤3), one line plus one bar above the list
1. "**12 of 40 ready to review**", with one bar (not five).
2. "28 still reading" (shrinks to 0, then the line reads "All 40 ready. 3 strong fits.").
3. "2 could not be read: see which" (only when more than 0; the link opens the per-file page filtered to problems).

## Next stage
- No primary of its own: ready CVs join the list as they finish, best first; the recruiter opens one (stage 6). Budget **0**.

## Secondary actions (≤2)
- "See each file" (opens `/runs/:id`). "Stop" (only on the per-file page).

## Tier 2: the per-file page `/runs/:id`
- Title: the job name. One bar with the three words above. Table: file, pages, "Ready" / "Still reading" / "Could not read: <reason>" / "Already in your library". Name fix for unnamed files stays.
- Move off the recruiter view (admin role only, or a collapsed "Details for support"): AI calls, AI cost, Time, Mock badge, "AI calls of this batch", "All details", consent line, "Repeats skipped" (fold into "Already in your library").

## Never shown to this persona
- The five stage counters Received / Read / Identity hidden / Screened / Done (Lam could not tell them apart, S7 01:51). Internal stage words in the file table ("screened", "identity_hidden"). Run ids, "run", "rescreen", "reapply".

## After each action
- Every 4–5 s the numbers move; when a CV is ready it appears in the list with a short flash. On finish: toast "All 40 ready. Next: open the top CV." Stop: "Stopped. 18 were ready; the rest were not read."

## States
- Starting: "Reading 40 CVs…" (the count the upload just sent) until the server total is above 0; never an empty bar with no number. AI slow: "Reading is slower than usual; nothing is lost." Failed run: "Reading stopped at 18 of 40. Upload the rest again." Done: line collapses to "40 CVs, read <time ago>".

## Words
- Use exactly three: **ready to review**, **still reading**, **could not be read**. Banned: received, read (as a stage), identity hidden, screened, done, run, AI calls, cost, mock.
