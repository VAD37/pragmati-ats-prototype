# wire-3 report (round 003)

Stack: shared `pragmati-dev` on 8080 (docker address pools were full, no own stack could start), rebuilt from the tree, reset, seed-demo. Lock line in `.agents/local/stack.lock.data`.

1. Numbers units: done, 94f37a2. Measured and projected times pick seconds/minutes/hours/days by size; stored value and formula text unchanged.
2. AI cost two lines: done, 4310a42. Cost page and Operations show "Spent by this client" and "Spent outside the product (tests and checks)" (`own_usd`, `outside_product_usd`), both dictionaries, fake matches.
3. Job with no pay band: done. Northwind (card 1) made a job from pasted text on the real server; no error, no band field; stored band `nw_rank_store`. No code change needed.
4. Tags and note on a job (29, 39): the controls are on the job page. Their accessible names were "Edit the tags of this job" and "Read or write notes on this job", so `s10.ts` `getByRole('button', { name: /^(Tags|Add a tag|Note|Write a note)/ })` could not match. Renamed to "Tags of this job: edit" and "Notes on this job: read or write" (69d3941). The test also does `page.getByRole('link', { name: /Jobs/ }).first().click()` (the sidebar Jobs link: the job LIST) before it counts those buttons, so it looks on the wrong page (tests/story/s10.ts, the line `const onJobPage = ...` after that click). Not edited.
5. Split (27): done, f666c58. Real server: two CVs of one person; the offer shows; split answers; server then holds two persons. Found and fixed: the CV panel kept the old person in memory after a split, so it still said "This person has 2 CVs". `wire-rest` now makes a pair of CVs and walks the split (line "the pair splits").
6. Bell on `/api/notifications`: left.
7. Row 42 (AI down), aad0b16: one line on the run page, on the job page beside the live run, and in the Note cell of files still waiting. Source: Operations `services[ai].up` false -> "AI not answering"; run's failed AI calls > 0 -> "tried again". Seen with the `ai` container stopped, then started: line gone, run finished on its own. Needs from the server: nothing for the down case; a "retrying" case with the AI part up but failing was not exercised.
8. P1 `getByLabel('Stage')` matching 4: not reproduced; on the current build `/activity` has one element labelled "Stage" (the select). No change.
9. AI check page (server-fix-4), adf05ad: golden line says expected fits were set by a user (no model, no cost); per-criterion "Not measured" when null or 0 without verdicts; hidden-instruction "None in this set" when total is 0; "Start a check" button (`POST /api/ai-check/rounds`, 409 no_golden_set plain line, reload after 2.5 s and 7 s); `ev.eval.started` in both name dictionaries. Seen on the real server: Carbon and Silico start a round and the table goes from 1 to 2 rounds. Northwind 409 line not clicked.

## Proof
- tsc 0 errors; build main script 273.78 kB (limit 300); health PASS 17 rows.
- `wire-rest` full (4 combos x 3 clients) before the AI check page change: 438 ok, 0 failed. After it, Northwind light-en: 71 ok, 0 failed.

## Left
- Bell reading `/api/notifications` (item 6).
- Live `wire-rest` not re-run.
