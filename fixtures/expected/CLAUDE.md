# fixtures/expected/ index

Expected result for 60 CV-and-job pairs (30 per client). Written before any AI ran, from the manifest facts and the rule in `DONE@d995f05` default 36, by `../cvs/lib/expected.mjs`.

- `pairs.json`: per pair the CV, the job, the expected band, and per criterion the expected verdict (met, partly, not_found) with the quote and page from the manifest. `meta` holds the rule and the count per band.
- `pairs.md`: the same as a table.

Spread (per client): strong 7, good 8, partial 7, low 8. The pairs include the 3 hidden-instruction CVs (band must come from the facts), the 2 long senior CVs whose deciding fact is on page 3 or later, the executive-band CVs and the fenced person. One CV can appear on two jobs.

Rule in short: any must not found = low; else any must partly met = partial; else nice-to-haves met at least half = strong, fewer = good. Years: Y as the AI contract counts it (`facts[].exact`), met at or above the level, partly below it, not found at 0. Language: partly when below the level.

Use for step 8: the golden set is the best model's result for these pairs; this file is the independent expectation to compare it with. It is not a score of the AI.
