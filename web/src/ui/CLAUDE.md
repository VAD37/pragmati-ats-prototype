# web/src/ui/ index

- `kit.tsx`: everything screens share. Its labels read the dictionary when used.
  - Screen words for codes: band, result, stage, run kind, status, decision. No code reaches the screen without one.
  - Formatters: times, money, sizes, plurals.
  - `useLoad` and `usePoll` (bounded: only while something runs, paused when the tab is hidden).
  - The four states: `Loading`, `Empty`, `Failed`, `Show`.
  - `BandChip`, `Mark`, `Track`, `StageCells`, `Pager` (50 rows), `Menu` (keyboard), `Dialog`, `toast`.
- `brand.tsx`: the client's look from session data: `brandVars` (accent as `--brand`), `Logo` (`/brands/<logo>.svg`, else a letter tile); unit words from data (`unit.kind_label`, `kind_label_plural`; else the kind as sent).
- `Boundary.tsx`: an error boundary. One around each page (in the shell, keyed by path) and one around the app: a page that cannot be drawn shows one line with Reload; the rest keeps working.
- `Bell.tsx`: the header bell and its "Recent" panel, from the activity route; count since last opened (browser).
- `AiMode.tsx`: the "Mock" or "Real" chip with the model. `words.ts`: words for event names and field names of an entry (raw code stays in the raw JSON). `consent.ts`: the phrase for a consent time, or "consent not stated". `store.ts`: browser storage in a try.
- `prefs.tsx`: theme (light, dark) and language switches; `startTheme`.
- `TagPicker.tsx`: pick a tag by typing (`TagPicker`, `TagFilter`), with "make" for new text.
- `sameName.ts`: `tellApart` (a second line for people listed with the same name), `ref` (short CV reference).
- `givenName.ts`: `givenName` (the name after "Email": last word when the first is a common Vietnamese family name, else the first).
- `motion.tsx`: `Num` (counts up), `GlowGroup` (pointer glow on `.glow` cards), `stagger`, `useChanged`, `reduced`. Patterns: `.agents/docs/ui-style.md`.
- `Notes.tsx`: the notes dialog for a CV or a job (read, write; asks for the unit only when the user has more than one and the thing has none). `Tags.tsx`: the tags dialog for a CV or a job.
- `PageImage.tsx`: one CV page as an image (round 004): lazy, skeleton, plain failure line with retry, not draggable, no link. Used by the recruiter reader and the reviewer page.
