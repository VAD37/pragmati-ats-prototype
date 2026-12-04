# stories-2 report, round 003

## Full run, one pass, no fixing between steps (commit 05cf497, stack `stories`, mock AI, reset and seed per client)

Must steps passing for both clients: **18 of 23** (23 less 8, 10, 11, P1, P3).

- Carbon fails: 8, 10, 11, P1, P3. Silico fails: 8, 10, 11, P3.
- 8 (both): "No check has run yet" (row 28, product, still open on the newer build, see below).
- 10 (both): test looked on the job list, not the job page (row 29, 39; test fixed edf1752).
- 11 (both): test bound I wrote was wrong (asked 1 blocked event for a search that is not blocked); fixed edf1752 (row 30).
- P1 (Carbon): "11:access.blocked missing": cascade of 11. Silico P1 passed. The gate-4 `getByLabel('Stage')` 4-element error did not appear on this build: the activity page has one element named Stage (test-side not needed, product-side only if it returns).
- P3 (Carbon): shown 1.3 against 0.001: the screen now shows the unit by size (94f37a2), the test compared it with days: test side, fixed edf1752. P3 (Silico): "rows on the page: got 0, want 6": the test read the table while the skeleton showed: test side, fixed edf1752 (same cause as gate-4's Carbon P3 0 of 6). Row 34.
- Silico step 9 "waiting for the CV on the list" (gate 4): passed in my run on 05cf497 (Carbon and Silico).
- Northwind line (05cf497): 1, 2, 3, 5, 6, 12, 15, 17, 18, P2, P5 pass; 11 and P4 skip; 4, 7, 8, 9, 10, 13, 14, 16, P1, P3 failed. Of these 4, 13, 14 (link level: Northwind sends masked, test wanted anonymous), 7 (all 49 CVs in one band), P3 (no lines) were test side, fixed.

## After the test fixes (commit edf1752 build, stack rebuilt, reset and seed per client; partial: steps 1-2, 8, 10, 11, P3 for Carbon and Silico; 1-18, P1-P3 for Northwind). Named apart from the full run.

- Carbon: 10, 11, P3 pass; 8 fails.
- Silico: 10, 11 (4 blocked events = 2 blocked searches x page and own call), P3 pass; 8 fails.
- Step 8: a round is now seeded (5 pairs, same fit 60%, within one 100%) but the page says "None in this set" for CVs with a hidden instruction; the step wants those CVs kept at their golden fit (DONE.md step 8): the golden set holds no such CV. Product, row 28. Test not weakened.
- Count with the fixes, from the two runs: 22 of 23 would pass for both clients if 8 is the only fail; P1 and the other steps were not rerun in full on edf1752: **estimate 22 of 23, not measured in one pass**. Steps measured after the fixes: 10, 11, P3 pass for both; 8 fails for both.
- Northwind after the fixes: 1 to 7, 10, 12 to 18, P2, P3 pass (16 pass, 11 and P4 skip, nothing needing a module is run); fail: 8 (row 28) and 9 (row 43: all CVs in the Low band, no Good-fit CV to move up), P1 follows 9 (row 44).

## Test fixes (tests/story only, health PASS)
- 05cf497: s11 exact count, sp2 own and outside-product spend, s17 scan scoped to the client, s02 Northwind no module, run.ts keeps state per client and stack in `.agents/local/stories/state-*.json` so one step runs alone after a full run (`--step 8` finds the job; 12 lines).
- edf1752: s10 opens the story's job page and finds "Tags of this job" and "Notes on this job"; s11 exact count 2 x blocked searches per client; sp3 waits for rows and reads the unit; s12/s13/s14 link level per client; s04 and s07 for one run and one band.
- 6ae396a: sp1 does not expect step 11's event for the plain client.

## Left
- Row 28: a golden set with a hidden-instruction CV (server/seed).
- Row 43: Northwind step 9 on a one-band job.
- A full single pass on the newest build (35 minutes) to get the real N of 23.
- Mistake in this run: I ran an `init reset` on `stories` while my own seed was running; I stopped that run and restarted clean. No other stack touched.
