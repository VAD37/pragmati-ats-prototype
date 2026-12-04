# Gate 4 run 3 (narrow, live at 891388ea49fd4e37932566fb2613208246710d44)

## Verdicts

- Check 1 (story), Carbon Bank and Silico: 21 of 23. Carbon fails step 4 (got 28 identity-hidden events, want 29; new, issue row 56); Silico 22 PASS; P4 skipped on live by rule. Run 2: 22 of 23.
- Northwind's line: 20 PASS, 1 FAIL (step 8), 2 SKIP (11, P4). Step 8 fails only on the story's text check "0 of 0"; the page itself shows the golden set and round 1 (issue row 57). Run 2: 14 pass, 7 fail.
- Check 15: pass. 9,364 rows scanned, 0 hits.
- Check 8: pass for the AI text. The referee line is masked ("Referee: [NAME], [PHONE]"), employers and skills kept.
- 502 answers in the story logs: Carbon 0, Silico 0, Northwind 0 (run 2: several).
- Row 53: closed on live (0 hits; referee masked). Row 54: not fully closed (Northwind 20 of 23 lines pass, 3, 6, 7, P2, P5, 2 now pass; step 8 still fails, now on the story's text, row 57). Row 55: closed on this sample (0 502s in three stories, seed exit 0 after a 45 s wait, no restart).
- Step 4 of the brief (Northwind's AI check page): a golden set and a round are there.

## Runs

Step 1 (05:41 Vietnam time): `GET /api/health` -> 891388ea49fd4e37932566fb2613208246710d44. Reset ("reset done: spool files removed 0, mocks cleared, stored AI replies kept 2296"), 45 s wait, seed exit 0 ("ok ... in 82 s").

Step 2 (`.agents/local/gate4-r3/story-*.log`, UTF-16; story-all.ps1 as run 2, reset and seed before Silico and before Northwind):
- Carbon 05:43 to 05:53: PASS 1-3, 5-18, P1-P3, P5; SKIP P4; FAIL 4.
- Silico to 06:05: PASS 1-18, P1-P3, P5; SKIP P4.
- Northwind 06:07 to 06:13: PASS 1-7, 9, 10, 12-18, P1-P3, P5; SKIP 11, P4; FAIL 8.
- 502 count per client: 0, 0, 0.

Step 3 (06:14, `.agents/local/gate4-r3/scan.mjs`, same as run 2, all 100 manifest CVs: 155 names including referees, 95 emails, 163 phones, 27 ID numbers, 77 links, 37 pay, 94 addresses): events 450 rows, 0 hits; `keep.ai_usage` 6,415 rows, 0; `keep.ai_calls` 2,499 rows (request and reply text), 0; total 9,364 rows, 0 hits. Employer names appear in 48 AI request rows (kept by decision, not counted). Note: the reset kept the stored AI replies (2,496 rows then), and the earlier run-2 hit row is not among the hits.

## Examples

Masked text of one CV with a references section (cv 00421a08-fbe2-47a8-8bbc-651e970e8e17, stored masked lines, 37 lines in all; 11 shown):
```
p1.01 [NAME]
p1.02 Teller
p1.03 Phone: [PHONE]
p1.04 Email: [EMAIL]
p1.05 [ADDRESS]
p1.06 [LINK]
p1.13 Teller - Ngan hang TMCP Tay Ho   (employer kept)
p1.19 Teller - Ngan hang TMCP Dong Duong   (employer kept)
p1.29 - English: working proficiency, TOEIC 686   (skill kept)
p1.36 REFERENCES
p1.37 Referee: [NAME], [PHONE]
```
Northwind AI check page (`.agents/local/stories/2026-12-04T23-07-24/northwind-8-fail.png`): "Same fit 66.7%, above the 60% pass line, round 1", "Within one fit 100%", "CVs with a hidden instruction: None in this set", round 1 row, mock AI, cost $0.00.

## Left

- Carbon step 4 (row 56), Northwind step 8 (row 57).
- Check 13 hands-on timings, checks 3, 9, 10, 16, 18: not rerun (outside this narrow run).
- The scan covers the manifest's planted values only; a third-party name outside the manifest would not be found.

## not run

- A real AI call: none, $0.
- Hands-on walk, checks other than 1, 8, 15.

## Step 5 (06:15)

Final reset and seed by `.agents/local/gate4-r3/final.ps1`; the result is in `.agents/local/gate4-r3/final.log` (see the closing line below).
