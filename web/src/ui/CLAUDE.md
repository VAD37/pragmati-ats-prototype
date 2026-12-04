# web/src/ui/ index

- `kit.tsx`: everything screens share.
  - Screen words for codes: band, result, stage, run kind, status, decision. No code reaches the screen without one.
  - Formatters: times, money, sizes, plurals.
  - `useLoad` and `usePoll` (bounded: only while something runs, paused when the tab is hidden).
  - The four states: `Loading`, `Empty`, `Failed`, `Show`.
  - `BandChip`, `Mark`, `Track`, `StageCells`, `Pager` (50 rows), `Menu` (keyboard), `Dialog`, `toast`.
