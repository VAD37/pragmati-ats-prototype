# Gate 4 (assignment check), second run

Pinned commit on live: 6572cf6f19b1e7e7a6ed6606d16af8a24f395f31 (`GET /api/health`, 5 Dec 03:37 and 04:24 Vietnam time). Mock AI, $0 spent, no real AI call. Scratch in `.agents/local/gate4-r2/`.

## 1. Verdict per check (1 to 18), all at 6572cf6 on live

| # | Verdict | First run (efead90) | Number or finding |
|---|---|---|---|
| 1 | pass for Carbon Bank and Silico; Northwind fails | fail | Carbon 22 PASS + P4 skipped by rule, Silico 22 PASS + P4 skipped; must steps passing for both: 22 of 23 (first run 14 of 23). Northwind's own line: 14 pass, 7 fail, 2 skip (part 2). `.agents/local/gate4-r2/story-*.log` |
| 2 | pass | pass | Carbon cb-040 and Silico siv-0875 followed by id (part 3 A, B): 202 in 10 ms, run done, band with cited lines, 12 log events, AI rows with model, mode, tokens, cost, ms |
| 3 | not rerun | pass | story step 3 passes on live for both pilots (`story-carbon.log`, `story-silico.log`) |
| 4 | pass | pass | a 202 (part 3 C), a guest open 204 (part 3 D), a blocked read (part 3 E); HR positions list answered 6 on Carbon (seed log); message box showed the link. The mock switches are internal only: `GET /mock/switch` from outside returns the single-page app (text/html), as `mocks.md` says. Fail switches not flipped on live |
| 5 | pass | pass | live database after the final seed: carbon 20 CVs, 56 units; silico 20, 18; northwind 20, 6 (SQL). Fenced person and executive pay probes pass in story step 11. I did not recount the manifest (first run: 100 CVs, 21 of 4 to 9 pages) |
| 6 | pass, limits | fail | the shared flow passes for both pilots (22 of 23 each). The third client now makes a job and passes 14 steps (first run: 1), but 7 steps fail on live (part 2). Share of code outside modules: not rerun (first run 95.8%) |
| 7 | pass | pass | event 496 (Khanh Bui) and 457 (Huy Tran), `actor_user_id` set; story step 5 and 9 pass (AI rejects 0). Part 3 F |
| 8 | fail (1 leak) | fail | Silico wall holds: EU recruiter 0 rows, event 458 `person_scope`. Anonymous guest view: 0 employers, names, emails, phones, links of the 100 manifest CVs. Masked AI text has no name, email or phone. Leak: one stored AI request keeps a referee's name (issue row 53). Employers stay in the AI text by decision (visible in part 3 G) |
| 9 | pass, limits | fail | partly parsed: empty file 422 "The file is empty. Pick it again."; wrong type fails with "No name found ... Type the name to go on." and a "Save the name" control; an image-partly PDF reads (2 pages, done). AI limit $0: "The AI budget is used up. Screen this CV by hand." AI really down: not run on live (no switch reachable); first run's screen showed only "Running" |
| 10 | not rerun | pass, limited | |
| 11 | pass | pass | `.agents/docs/validation/plan.md` section 1, two audiences |
| 12 | pass, one left out | pass | `plan.md` R1 to R9, D1 to D6, each with pass, fail and "If it fails, we change"; R9 has no number ("Not testable. Left out") |
| 13 | pass, limits | not run (partly) | on live: C1 5 clicks 2.8 s finished; C2 6 clicks 17.3 s finished; C3 recruiter half 7 clicks 6.2 s finished, reviewer and confirm halves not timed; S1 5 clicks 3.1 s finished (limit is $10 now); S2 recruiter half 7 clicks 5.8 s; S3 not run. Tasks that stopped: 0 by the product; 2 by my walker (part 3 H) |
| 14 | pass | pass | `change-log.md`: clinic section empty, owner's rows "Real", no simulated row |
| 15 | fail (1 hit) | pass (0) | scan of 606 events, 4,941 `keep.ai_usage`, 2,296 `keep.ai_calls` rows: 1 hit, a referee name in one AI request (part 3 I) |
| 16 | pass, limits | pass, limited | `trace.md` exists (14 numbers). Recount: Carbon last run 11.6 s = 0.000134 days, panel 0.0001 days (match). Silico: stored `seconds` 9.6 s = 0.0027 h, panel 0.0021 h (differs: the panel counts first file received to run end, 7.6 s; basis not stated on the page); story P3 passes for both |
| 17 | pass | pass | Carbon: event 497 `tag.set` 0.8 s after the click, line on the log page 0.88 s; Silico: event 498 4.1 s, line 8.7 s (the save itself took 6 s) |
| 18 | not rerun | pass | |

Failing: 8, 15 (one referee name), Northwind in 1 and 6. New issue rows: 53, 54, 55 in `.agents/issues.md`.

## 2. End-to-end runs

Reset: `ssh.exe home-pi5 "cd ~/pragmati-ats-prototype && docker compose --env-file .env -f deploy/compose.yml -p pragmati run --rm init reset"` (exit 0, last line "reset done: spool files removed 0, mocks cleared, stored AI replies kept 1558"). The first seed straight after the reset failed once: `POST /api/session -> 503 not_ready: The database is not ready yet` (the api needed about 20 s more); the second `node scripts/seed-demo.mjs https://pragmati-demo.vad37.com` exited 0 ("seed-demo: ok against https://pragmati-demo.vad37.com in 81 s", last line `Northwind confirm  needs you 1; accepted 3, held 1, declined 1, next stage "Interview"`).

Story: `node tests/story/run.ts https://pragmati-demo.vad37.com --client <c>` with `STORY_SQL_CMD` (ssh `docker exec -i pragmati-db-1 psql`), `STORY_RESET_CMD` (the reset above) and `STORY_SEED_CMD` (`node scripts/seed-demo.mjs <live>`). Logs `.agents/local/gate4-r2/story-{carbon,silico,northwind}.log`.

Carbon Bank (03:39 to 03:49): PASS 1 to 18, P1, P2, P3, P5; SKIP P4 (volume set never uploaded to live, by rule). FAIL: none. Exit 0.
Silico (03:50 to 04:00): PASS 1 to 18, P1, P2, P3, P5; SKIP P4. FAIL: none. Exit 0.
Must steps passing for both clients: 22 of 23 (the 23rd, P4, is skipped on live by rule, not failing). First run: 14 of 23.

Northwind (04:01 to 04:16): `FAIL: 23 lines, 7 must step(s) failing`. PASS 1 4 5 9 10 12 13 14 15 16 17 18 P1 P3; SKIP 11 P4 (plain client keeps no pay band or pod fence; no volume set). FAIL 2 (30 of 31 files accepted at once), 3 (502), 6 (502 on `PUT /api/budget`), 7 (got 48 rows, want 1), 8 (no check has run: Northwind has no golden set), P2 (502), P5 ("[48,60]": CVs after the reset (60) are more than the story's 48; the step expects fewer). The 502s are the proxy: Caddy log "dial tcp: lookup api: i/o timeout" (3) and "dial tcp 172.26.0.5:8000: i/o timeout" (2); no container restarted, none OOM-killed.
Northwind rerun of steps 1 to 8, P1, P2 on a freshly seeded stack (04:17 to 04:24): PASS 1 3 4 5 6 7 P2; FAIL 2 (`GET /api/cvs/{id} -> 502`), 8 (no golden set), P1 (events of steps 9 to 12 not made in a partial run: not a finding). So steps 3, 6, 7, P2 pass on the second pass, step 2 fails again with a 502, step 8 fails both times.

## 3. Examples (synthetic data only)

### A. Carbon Bank, CV followed by id (check 2)
```
file cb-040_dang-thanh-duy-resume.pdf, cv f443684a-4d34-401b-a8d2-6f778fa4872e, run 67aa7008-1e12-4a02-9160-cf2e8098c22a, job "Giám đốc Phòng giao dịch Thủ Đức"
upload: 202 {"upload_id":"543b4450-...","accept_ms":10}, wall 221 ms
run: done in 4 s, stages received 2, read 1, identity_hidden 1, screened 1, done 1 (the text file in the same run was skipped_duplicate), ai_calls 1, cost 0, mock
application cb965578-3dfa-4170-8554-f7d2972b75da: band low, missing musts 1; cited line (met): p3.13 "• Tiếng Anh: thành thạo, IELTS 7.8"
log: events 484 to 495: run.started, run.received x2, cv.duplicate_skipped, cv.read, cv.identity_hidden, cv.scored, run.stage_changed x4, run.finished {"ok":1,"total":2,"skipped":1,"seconds":4,"ai_calls":1,"cost_usd":0}
AI rows (GET /api/ai/calls?run_id=): 19b9ebf4-5c62-4a0a-bf17-5f6e4f1a003e judge, model mock, mode mock, in 12985, out 133, cache read 0, cost 0, 74 ms, ok; 67c08da5-... read, reused, 0 tokens
```
### B. Silico, CV followed by id (check 2)
```
file siv-0875.pdf (1 page), cv c13d97a8-0ee8-4a69-98b4-7f69c30f2440, job "DevOps Engineer, Platform Team", run done in 8.7 s, 2 AI read rows (mock, 6710 and 6034 in, 1064 and 393 out, cost 0, 57 and 43 ms)
band partial, missing musts 0; cited: met p1.24 "Junior DevOps Engineer - Banyan Analytics"; partly p1.32 "• Certified Kubernetes Administrator (CKA): đã đăng ký thi năm 2027"
events 443 to 456 (run.finished last)
```
### C. A 202 (check 4)
`PUT /api/runs/{id}/files` answered 202 `{"upload_id":"543b4450-a056-4da1-9b3d-4be3259655aa","accept_ms":10}`, 221 ms wall; the run finished 4 s later.
### D. A guest open (check 4, check 8)
Silico, link at level anonymous: `POST /api/guest/open` 204; `GET /api/guest/shortlist` 200, level anonymous, 2 people, card `{"label":null,"card":{"title":"Senior DevOps Engineer","years":8.2}}`; counts of hidden details per person (employer 3, name 1, email 1, phone 1, link 1, address 1, id 1). Scan of the whole guest answer for all 100 manifest CVs' planted employers, names, emails, phones and links: 0 hits.
### E. A blocked read (check 8)
EU recruiter `u_si_recruiter_eu` searched "Rachel Whitfield" (si-002, fenced to a US pod): 200, 0 rows; the lead recruiter finds 1. Event 458 `access.blocked`, actor_role recruiter, `details {"reason":"person_scope","target_kind":"text"}`; blocked events before 0, after 1. Carbon: story step 11 passes (branch manager gets 0 rows for the executive-pay CV, plain "No CVs found").
### F. An override and its event (check 7)
```
Carbon: POST /api/applications/cb965578-.../decisions {move_up, reason 77 chars} -> 201; event 496 application.decided, actor_kind user, actor_user_id 7d892109-d40b-4d96-9935-f25c157be427, actor_name Khanh Bui, details {"new":"partial","old":"low","field":"band","reason_chars":77}
Silico: event 457, actor_user_id f62a7177-658f-cb68-2457-60f6b3875889, Huy Tran, low -> partial
```
The answer row's `band` stays "low" while the event and `person_band` say partial: the application band is the AI's, the person band is the recruiter's.
### G. Masked text sent to the AI, a text CV (check 8, spot check "English" and "Python")
Uploaded `Tessa_Quillfeather_CV.txt` (made-up person, email `tessa.quillfeather@example.invalid`, phone `+84 90 555 0142`, line "Good at English and skilled at Python"). `GET /api/cvs/672fe906-.../text?view=masked` (mask.v4, scan_ok true, counts name 1, email 1, phone 1, employer 3):
```
p1.01 [NAME]   p1.02 Email: [EMAIL]   p1.03 Phone: [PHONE]
p1.05 Good at English and skilled at Python. 6 years in payments operations.
p1.07 2019 - now Operations Analyst, Acme Synthetic Ltd
p1.08 - Reconciled payment batches and wrote Python scripts for the daily checks   p1.11 Python, SQL, English
```
"English" and "Python" stay; criterion met with the quote p1.05. The employer "Acme Synthetic Ltd" stays in the AI text by the logged decision; it is gone from the anonymous guest view (D). Carbon cb-040 masked text begins `[NAME]`, `Điện thoại: [PHONE]`, `Email: [EMAIL]`, `[ADDRESS]`, `CCCD: [ID]`, `[BIRTH DATE]`.
### H. Hands-on walk on live (check 13)
`.agents/local/gate4-r2/walk13.mjs` (Playwright, counts clicks, file window counted by hand). Carbon C1 5 clicks 2.8 s; C2 6 clicks 17.3 s (0 highlighted lines found by my selector, so the highlight is not proven); C3 recruiter half 7 clicks 6.2 s (link and 12-character password shown once in the dialog). Reviewer page opened and showed "0 of 3 answered" with Yes, Hold, No and "Send answer" (`carbon-walk-t3-guest-stopped.png`); my walker looked for a button named "Yes" and timed out after 30 s, so the answers and the recruiter's confirm were not timed. Silico S1 5 clicks 3.1 s, S2 recruiter half 7 clicks 5.8 s, same reviewer stop. The first walker also stopped on the text "3 people on the shortlist" (the number and the words are separate elements); changed, rerun with `ONLY=T3`.
### I. The scan (check 15)
`.agents/local/gate4-r2/scan.mjs` (all 100 manifest CVs: 155 names, 95 emails, 163 phones, 27 ID numbers, 77 links, 37 pay values, 94 addresses): events 606 rows 0 hits; `keep.ai_usage` 4,941 rows 0; `keep.ai_calls` 2,296 rows (request and reply text) 1 hit: `...p1.32 Người tham chiếu\np1.33 Người tham chiếu: Đặng Anh Toàn, [PHONE]...` in a request text; the name is a seeded `referee_name`. Employer names in 60 request texts (reported, not counted). Total hits 1.
### J. Check 9, the two recoveries (Carbon Bank)
```
partly parsed run 3085f734-8636-470d-b7b8-970b0c6df257: cb-049 (0 bytes) refused at upload 422 {"code":"bad_request","message":"The file is empty. Pick it again."}; cb-050 (wrong type) item failed no_name_found "No name found, so identity could not be hidden. Type the name to go on."; event cv.failed:no_name_found; cb-020 (2 pages, one an image) done. Run page: "Failed 1 ... Save the name".
AI limit $0 (PUT /api/budget 200): run aab2f53f... item failed ai_budget_reached "The AI budget is used up. Screen this CV by hand."; events cv.failed:ai_budget_reached, ai.call_refused; run page row "Failed ... Th..."; GET /api/ai/state {"up":true,"failed":0}
```
Screens: `check9-ai-limit-run.png`, `check9-partly-run.png`. The limit change is the one per minute per client: my restore answered 429 `slow_down` twice, then 200 at the third try; limit back to $10.
### K. One action and its event (check 17)
Carbon click 04:34:01.823 UTC: tag "Gate 4 041495" saved; event 497 `tag.set` at 21:34:02.62 (0.8 s), line "A tag was set, Khanh Bui, Lead Recruitment Operations Coordinator" on the log page 0.88 s. Silico: event 498 (4.1 s), line 8.7 s. Screens `carbon-17-*.png`, `silico-17-*.png`.

## 4. Missing

- AI really down on live: no switch is reachable (`.agents/docs/architecture/mocks.md`, "Who can reach a mock"); the budget-refused screen is the only AI-cannot-answer path shown. The screen for a down AI (`GET /api/ai/state`, issue 42) not seen.
- Check 13: the reviewer answers and the recruiter's confirm for C3 and S2, and S3, not timed (walker selector for the reviewer's Yes). No real recruiter's clicks.
- Checks 3, 10, 18 not rerun; check 6's code share not rerun; check 5's manifest counts not recounted; check 16 formulas rerun for two numbers only.
- The mask: the referee name (issue 53) may not be the only third-party name kind; the scan covers only the manifest's planted values.
- Spot check 2 (the AI check page: a round for each pilot, hidden-instruction CVs counted): by story step 8 on live: Carbon "2 rounds stored, last round 2 ... hidden-instruction CVs kept 1 of 1", Silico the same with golden set 4 pairs; not looked at on the page by me. Northwind has no golden set.
- Live ended reset and seeded (seed exit 0 in 75 s), both pilots' limit $10 and health answering; see final line of `.agents/local/gate4-r2/final.log`.

Final state (step 6): reset (last line "reset done: ... stored AI replies kept 2296"), 60 s wait, `node scripts/seed-demo.mjs https://pragmati-demo.vad37.com` exit 0 ("ok ... in 75 s"). `GET /api/cost` as `u_cb_recruiter` and as `u_si_recruiter`: `limit_usd` 10 each (spent 0.015239). `GET /api/health` 200, commit 6572cf6. Live holds 442 events, 20 CVs per client, no Gate 4 tags.
