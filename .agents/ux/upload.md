# Contract: Upload CVs · `/jobs/:id/upload` · `web/src/screens/Upload.tsx`, `upload/ImportPanel.tsx`

- **Persona:** P1 Huy (100+ CVs from LinkedIn and email); P2 Khanh (Friday batch of 25+ on a thin client).
- **Came to:** get every CV for this job into the system without babysitting it.

## Tier 1 (≤3)
1. Heading "Add CVs"; the drop area: "Drop CVs here", "PDF, Word or ZIP", "Choose files" (size limits in a tooltip).
2. The count and size once chosen: "40 files, 1.2 MB".
3. Primary **"Upload 40 files"**.

## Next stage
- After the files are accepted, **go straight to the job's list** with the progress line ([progress.md](progress.md)). Drop today's in-between "files accepted" page and its "Watch this run" button. Budget **3** (choose 2 + upload 1); **1** with "Import sample CVs".

## Secondary actions (≤2)
- Import panel, one outline button per source, the whole row clicks (heading "Import"): `[in] LinkedIn · 143 new` and `[files] Sample CVs · 49 ready`. Nothing to import: disabled, "LinkedIn · nothing new". Long text is in the button's tooltip and `aria-label`. Both end like Upload: a toast, then the job's list with the progress line.
- Import panel: source mark + title + status of ≤2 words per row; ≤10 words in the whole panel (≤15 in Vietnamese).
- "Cancel" (back to the job).

## Tier 2
- File limits (10 MB per CV, 95 MB per ZIP) as a hint line, shown in full only when a file breaks them.

## Never shown to this persona
- Accept time in ms ("accepted in 120 ms or less"), consent basis, source ids, batch ids, "run".

## After each action
- Choose files → count and size; wrong types listed with "will be skipped, the rest go on". Upload → button reads "Sending 12 of 40" → toast "40 CVs uploaded. They are being read now; the list below fills as each one is ready." → job list.
- Some refused → the toast says "38 uploaded and being read, 2 could not be taken: see which" and the progress line keeps that count.

## States
- Sending: per-file state only if it takes over 3 s. Busy server: "Server busy. Nothing was lost; your files are still here. Try again." Hint under the buttons: "Keep this page open until the files are sent." while files are being sent, else "Reading goes on if you leave." Empty: drop area only.

## Words
- Use: "upload", "uploaded", "being read", "could not be taken". Banned: "received" (as in progress.md), "run", "batch closed", "ingest", "consent basis".
