# gate 4 run 4 (narrow: Carbon step 4 after 60ba881)

## Deploy
Live commit 60ba881a69af8a8a789f5db0e8d1a618439f8fe3 (health ok, db up, schema built), seen 06:34 local; CI run 47446391655 success (9m45s).
Command: `curl -s -m 10 https://pragmati-demo.vad37.com/api/health`

## Carbon story
Command: `.agents/local/gate4-r4/story.ps1` (reset via `docker compose ... run --rm init reset`, 30 s, `seed-demo.mjs` exit 0 in 77 s, then `node tests/story/run.ts https://pragmati-demo.vad37.com --client carbon`), 2026-12-05 06:37 to 06:46 local, one pass. Log: `.agents/local/gate4-r4/story-carbon.log` (UTF-16).

Result: 22 PASS, 1 SKIP, 0 FAIL. PASS 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 P1 P2 P3 P5; SKIP P4 (the volume set is never uploaded to the live site).

Step 4: `PASS carbon 4 224 CVs read, 224 identity-hidden events with counts by kind (...), 138 planted details scanned in the masked text, 0 left, log shows 48 lines`.

Answers 502 in the log: 0.

Last lines: `DONE: 23 lines, 0 must step(s) failing, base https://pragmati-demo.vad37.com` / `### carbon exit 0`.


## Scan
Command: `node .agents/local/gate4-r4/scan.mjs` (output `.agents/local/gate4-r4/scan.out`), read-only psql over ssh, after the story (P5 of the story resets and seeds the demo, so events hold the seed's rows; the keep tables hold all kept AI rows).

Rows scanned: events 451, keep.ai_usage 7192, keep.ai_calls 2545 (whole row incl. request text and reply): 10188 rows. Hits: 0 (email 0, phone 0, seeded name incl. referees 0, email 0, phone 0, id 0, link 0, pay 0, address 0). Employer names appear in 48 ai_calls rows: information only, not counted as a hit (same as run 3).

cb-012: the story's own data was cleared by its P5 reset, so the CV was uploaded once more on live to the story job (`.agents/local/gate4-r4/cb012.mjs`, run f14fc2ce): item stage done, outcome ok, fail_code null, 5 pages, read and scored, band low (Payment Operations Specialist job; no `identity_scan_failed`). No real AI call made by this run. This left one extra CV on live, removed by the final reset.


## Final state
Command: `.agents/local/gate4-r4/final.ps1` (reset, 60 s, seed, limit check), log `.agents/local/gate4-r4/final.log` read to its "done" line. Last 6 lines:

```
seed-demo: ok against https://pragmati-demo.vad37.com in 79 s
seed exit 0
u_cb_recruiter 200 limit_usd 10 spent 0.015239
u_si_recruiter 200 limit_usd 10 spent 0.015239
{"ok":true,"commit":"60ba881a69af8a8a789f5db0e8d1a618439f8fe3","db":"up","schema":"built"}
done
```

Live is at 60ba881, seeded, limits 10 USD for both recruiters, health ok, no story run or extra CV left.

Issue rows 56 and 58: closed on live (Carbon step 4 passes at 60ba881: 224 read, 224 identity-hidden; cb-012 read and scored, band low).

