# Contract: Home · `/` · `web/src/screens/Home.tsx`, `web/src/shell.tsx`

- **Persona:** P1 Huy, start of the day or back from a client call.
- **Came to:** see what needs them now, or start a new job.

## Tier 1 (≤3, above the fold at 1366×768, known in 20 s)
1. **Needs you**: one list, newest first, each row "what + why + one button" (criteria to check, client answered, files that could not be read, strong fits waiting). Merges today's separate "Answers waiting for you" panel into it.
2. **New job** (the one primary button, top right).
3. **Uploads in progress**: per job one line "DevOps Engineer: 12 of 40 ready", a link to the job (not to the run). Shown only while something is being read; when nothing is, the line is absent (no empty box).

## Next stage
- Primary "New job" → New job. Budget **1**. A "Needs you" row button is the way into stage 10 (client answered) and stays secondary in style.

## Secondary actions (≤2)
- The row buttons in "Needs you" ("Check criteria", "Check answers", "Open the job").
- "Jobs" in the side menu.

## Tier 2 (one click away, below the fold or on its own page)
- CVs received in the last 14 days (chart), fit across jobs (bar), the five counters. Move them under "Needs you", or drop the counters.

## Never shown to this persona
- "Runs", AI cost, AI check, Activity log, Operations, Modules in the side menu for role `recruiter` (keep for `admin`). The bell badge "9+" unless it opens the same "Needs you" list.

## After each action
- Row button → the target screen with the same words in its title. New job → form, step 1 lit.

## States
- Loading: 3 grey rows. Empty "Needs you": "Nothing waits for you. Start a new job or open one from Jobs." Error: "Home did not load. Try again." Done: n/a.

## Words
- Use: "Needs you", "uploads", "ready to review", "client answered". Banned: "runs", "pipeline", "links waiting", "CVs held" (say "CVs in your library" if kept).
