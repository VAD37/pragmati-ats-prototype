# web/src/ui/ index

- `kit.tsx`: everything screens share.
  - Screen words for codes: band, result, stage, run kind, status, decision. No code reaches the screen without one.
  - Formatters: times, money, sizes, plurals.
  - `useLoad` and `usePoll` (bounded: only while something runs, paused when the tab is hidden).
  - The four states: `Loading`, `Empty`, `Failed`, `Show`.
  - `BandChip`, `Mark`, `Track`, `StageCells`, `Pager` (50 rows), `Menu` (keyboard), `Dialog`, `toast`.
- `brand.tsx`: the client's look from session data: `brandVars` (accent as `--brand`), `Logo` (`/brands/<logo>.svg`, else a letter tile); unit words from data (`unit.kind_label`, `kind_label_plural`; else the kind as sent).
- `motion.tsx`: `Num` (counts up), `GlowGroup` (pointer glow on `.glow` cards), `stagger`, `useChanged`, `reduced`. Patterns: `.agents/docs/ui-style.md`.
