# Gate 4 (assignment check), second run

Pinned commit on live: 6572cf6f19b1e7e7a6ed6606d16af8a24f395f31 (`GET /api/health`, 5 Dec 03:37 and 04:24 Vietnam time). Mock AI, $0 spent, no real AI call. Scratch in `.agents/local/gate4-r2/`.

## 1. Verdict per check (1 to 18)
in progress (story run done, see part 2)

## 2. End-to-end runs

Reset: `ssh.exe home-pi5 "cd ~/pragmati-ats-prototype && docker compose --env-file .env -f deploy/compose.yml -p pragmati run --rm init reset"` (exit 0, last line "reset done: spool files removed 0, mocks cleared, stored AI replies kept 1558"). The first seed straight after the reset failed once: `POST /api/session -> 503 not_ready: The database is not ready yet` (the api needed about 20 s more); the second `node scripts/seed-demo.mjs https://pragmati-demo.vad37.com` exited 0 ("seed-demo: ok against https://pragmati-demo.vad37.com in 81 s", last line `Northwind confirm  needs you 1; accepted 3, held 1, declined 1, next stage "Interview"`).

Story: `node tests/story/run.ts https://pragmati-demo.vad37.com --client <c>` with `STORY_SQL_CMD` (ssh `docker exec -i pragmati-db-1 psql`), `STORY_RESET_CMD` (the reset above) and `STORY_SEED_CMD` (`node scripts/seed-demo.mjs <live>`). Logs `.agents/local/gate4-r2/story-{carbon,silico,northwind}.log`.

Carbon Bank (03:39 to 03:49): PASS 1 to 18, P1, P2, P3, P5; SKIP P4 (volume set never uploaded to live, by rule). FAIL: none. Exit 0.
Silico (03:50 to 04:00): PASS 1 to 18, P1, P2, P3, P5; SKIP P4. FAIL: none. Exit 0.
Must steps passing for both clients: 22 of 23 (the 23rd, P4, is skipped on live by rule, not failing). First run: 14 of 23.

Northwind (04:01 to 04:16): `FAIL: 23 lines, 7 must step(s) failing`. PASS 1 4 5 9 10 12 13 14 15 16 17 18 P1 P3; SKIP 11 P4 (plain client keeps no pay band or pod fence; no volume set). FAIL 2 (30 of 31 files accepted at once), 3 (502), 6 (502 on `PUT /api/budget`), 7 (got 48 rows, want 1), 8 (no check has run: Northwind has no golden set), P2 (502), P5 ("[48,60]": CVs after the reset (60) are more than the story's 48; the step expects fewer). The 502s are the proxy: Caddy log "dial tcp: lookup api: i/o timeout" (3) and "dial tcp 172.26.0.5:8000: i/o timeout" (2); no container restarted, none OOM-killed.
Northwind rerun of steps 1 to 8, P1, P2 on a freshly seeded stack (04:17 to 04:24): PASS 1 3 4 5 6 7 9? see log; FAIL 2 (`GET /api/cvs/{id} -> 502`), 8 (no golden set), P1 (events of steps 9 to 12 not made in a partial run: not a finding). So steps 3, 6, 7, P2 pass on the second pass, step 2 fails again with a 502, step 8 fails both times.
