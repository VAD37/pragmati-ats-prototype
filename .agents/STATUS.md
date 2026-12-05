# Status

Updated: 5 Dec 2026, 10:00, by the orchestrator. Rounds 004 to 006; round 003 below is as it ended.

## Now

**Where the latest code runs.** Owner, 5 Dec: the local build is the latest development; GitHub and the Pi keep the old deployment, to test the workflow. Local `main` is ahead of `origin/main` and not pushed (9f9da4d, 6f948dc, 2e178fc, 8f6aca4, 351f879, 70827a6 and what follows). `origin/main` holds the CI merge 7ee6924 that local `main` does not have: merge before any push.
- http://localhost:8080: stack `pragmati-latest`, built from the clone `.agents/local/live/repo` (pulls local `main`), commit b44f4a0 (CV pages, rule `score.v2`, draft prompt v3), **real AI** (`claude-haiku-5-5`), reset and reseeded 09:56, then `node scripts/load-real-data.mjs http://localhost:8080` (6 "Real: " jobs, 22 real CVs on the 3 Silico ones). A schema change wipes it: reseed and reload. Rebuild: `git pull` in the clone, then `docker compose --env-file .env --env-file ../../dev-real.env -p pragmati-latest up -d --build`; seed on `AI_MODE=mock`, then up again with `AI_MODE=real`.
- http://localhost:8090: stack `pages-server` (the builder's, mock AI, 8f6aca4), left running for the reviewer link in `pages-server-report.md`.
- The Pi (https://pragmati-demo.vad37.com): 6512597 plus the CI merge; no CV pages on the server side.

**Round 004, the CV itself as pages: built, local only** (`runs/004-cv-pages/plan.md`; `DONE.md` default 93, feedback row 38).
- `pages-server` (6f948dc, 8f6aca4, 351f879; report `pages-server-report.md`): the page routes for the signed-in user and the reviewer, identity hidden in place, fail closed; schema changed (`guest_pages`, functions). Review (`review.md`): the three FIX NOW leak paths fixed, each with a crafted PDF that comes out withheld; FIX SOON 5, 6, 7, 9, 11, 12 closed, 8 in part. Builder's run on 8090: pytest 254 pass, `run-all` 38 of 38, SQL 463 pass (run before the last function was added; not rerun).
- `pages-web` (9f9da4d): images read with fetch; withheld, busy and not-ready lines; "Check again"; wording per level. Fake walk only.
- Orchestrator on 8080: `page_view` true; `pages/1` 200 `image/png` for `original` and `masked`; 32 guest pages ready. Looked at `real-1-recruiter-original.png` and `real-4-reviewer-pages.png`.
- Open: `health.ts` not rerun (pyright row fails on 2 errors in `app/api/screening.py`); no SQL test for `guest_view_cv`; review items 4, rest of 8, 10, part of 13; no web walk on a real server by `pages-web`; dark theme and Vietnamese not screenshotted.

**Round 005, the AI judges fit** (`runs/005-ai-fit/plan.md`).
- Stage 1 done (`ai-fit`, 2e178fc, report `ai-fit-report.md`): golden set of judgement, 33 cases in `fixtures/expected/golden/`, **labels agent-set, for the owner to confirm**; fit prompts v1 to v5; `evals/score_v2.py`; loop `evals/fit.py`. Real Haiku, v4: 32 of 33 same band; today's path 19 of 33; "not stated, likely" kept out of Low 8 of 8 against 1 of 8. $0.1837; ledger $0.1989 of $10. Weak: v1 to v4 carry examples that match golden cases; the clean v5 ran on the mock only; 9 cases changed band across the 4 runs, the owner's example among them; each prompt ran once.
- Three notes (`ideas-criteria.md`, `ideas-judgement.md`, `ideas-numbers.md`): every seeded job lists its tools as hard must-haves, none of 109 criteria uses `any_of`, 18 of 65 must-haves are one tool or certificate; on the local seed 44 of 63 CVs are Low, 35 of them plainly another profession, 3 near misses.
- Stage 2a done (`fit-rule`, cbf79ab, 8cc1ab6, 155356c, f8fbcf0, 62dc176; report `fit-rule-report.md`): `score.v2` in the product, no AI call; schema changed (`verdicts.result` allows `likely`). Families in `app/ai/families.json`; `likely` caps at Good; a missing `skill` must-have gives Partial; only years, field, certificate or language not found gives Low. si-014 on the React job: Low to Good, "React not stated, likely: Vue for 8.4 years. Confirm in an interview." React job, 49 fixture CVs: Low 44 to 41. Unit tests 269 pass. **Not run: the API tests, the story run, a browser walk.** `fixtures/expected/pairs.json` still encodes the old rule. No rescore by itself when the rule version changes (rescreen does it). Every `skill` counts as a tool, so a skill that is the core work gives Partial when missing.
- Real data on 8080 (orchestrator, 09:45): old rule 66 of 66 Low; `score.v2` 63 Low, 3 Partial. Cause: the draft makes 6 to 8 must-haves from one ad, some as kind `field`.
- `draft-v3` done (c95d79f, b44f4a0; report `draft-v3-report.md`): the product drafts with `draft-criteria.v3`; a years must-have under 1 year becomes nice-to-have (`parse_draft`). 6 real ads on real Haiku: 41 must-haves down to 20. Unit tests 273 pass. The mock's draft is unchanged.
- Real data on 8080 with v3 and `score.v2` (orchestrator, 09:58): Low 56 of 66; frontend 3 Good, Java 1 Good (Spring `likely`), QA 2 Strong and 4 Good. **False met found:** v3 tags "Adobe Commerce (Magento) PWA experience" as `frontend`, so any frontend developer meets it (CV 392f8d11: met, "fact"). A tool with no tag of its own must not borrow the field's tag.
- **Found:** a job with the same text reuses the earlier job's drafted criteria whatever the prompt version (`app/ai/work.py`, `DONE.md` default 4): after a prompt change old texts keep old criteria until a reset.
- Next: the AI fit call in the product (reasoned line per must-have, `likely` for tools with no tag), the API tests and story run on the new rule and draft, `pairs.json`, the mock's draft, one real run of the clean fit prompt v5.
- Not started: the AI fit call in the product, the draft prompt, the filter with "Judge anyway", one real run of the clean prompt v5, real AI on the Pi.

**Round 006, real roles and real CVs** (`runs/006-real-data/plan.md`).
- Stage 1 done (`real-data`, with the deep-research skill; report `sources.md`): fetched to `.agents/local/real-data/` (not in git) 20 Vietnamese bank job texts, 28 IT job texts, 22 anonymised IT CVs (Djinni, MIT). No lawful source of real bank CVs; no real Vietnamese-language CVs. VietJobs: licence unclear (scraped from TopCV), keep outside git.
- `real-load` done (18192a5): `scripts/load-real-data.mjs <base>` makes 6 "Real: " jobs and uploads the 22 CVs to the 3 Silico ones through the product's routes; safe to run twice; about $0.04 a run on real AI. The anonymised CVs have no name, so the script types "Candidate <row id>".
- Next: job templates rewritten from the real ads, the Silico pool from Djinni, about 30 judged pairs labelled by the owner.

**CI** (`ci-speed`): PR 1 merged to `origin/main` by the orchestrator at 09:27 (7ee6924; workflow, `run-all.mjs --shard`, `deploy/CLAUDE.md` only). Measured on the branch: 9 to 10 min down to 4 min 27 s and 4 min 47 s; a docs-only push 8 s. The 4-minute target was not reached (seed 60 s and `step19-sources.mjs` 135 s per shard). First run on `main` (47467630980): green in 5 min 25 s on a cold cache; `live` moved to 7ee6924 and the Pi served it by 09:34. The docs-only path on `main` is not yet seen.

Left on the machine from 4 Dec, not removed (a kill and a `down -v` were refused by the permission layer; the owner's call): orphaned Vite dev servers (5173 serves the fake mode), stopped stacks `sfix2`, `sfix3`, `sfix4`, `pragmati-c`, `pragmati-m`, `pragmati-data`, `pragmati-dev`, `pragmati-live`, three test databases still up (`pragmati-m-test`, `pragmati-core-test`, `pragmati-data-test`), the `stories` stack running.

### Round 003, as it ended

Mode (owner, 4 Dec): build everything left, all builders at once on Sonnet, gates after the wave (Sonnet for gates 1, 2 and 4, Opus for gate 3). The usage pause line is lifted for this run (global 90% holds). Builders write in caveman mode (rule 11 of the plan). No generated PDF in git.

**The owner's Focus (unsaved lines in `docs/guide.md`, ranks first):** "Finish fixing workflows from assignment 6: SI F4+F5, CB F4+F3: can upload CV; there is log; there is telemetry to check AI agents run; CV can score by AI." Fixes and proof go to those first; sharing by link stays as built (decision row of 4 Dec).

**Gate 4, the assignment check (owner, 5 Dec):** added to `checks/gates.md` (efead90): 18 lines from the Week 3 brief, the workspace files and the Focus; proof is a run and an example. First run started 00:35 on its own stack (`gate4`, port 8097) -> `runs/003-build-all/gate4.md`. Known before it reports: no validation plan, clinic sheets, change log or Impact Statement trace table exists as a file yet (`DONE.md` lines 181 to 184 put them in `docs/`, which is the owner's folder).

Gates on the wave (all in `runs/003-build-all/`):
- Gate 1 (`gate1.md`): FAIL on checks 1 to 5. Core rule itself holds (no client name or branch in the core; modules 3.7% of the Python code).
- Gate 2 (`gate2.md`, pinned eb46697): checks 2 to 5 PASS; check 1 failed on 4 claims (HCM with no position reported done and was not; take-back and the sample import failing on the node only).
- Gate 3 server (`gate3-server.md`): FAIL, 3 fix-now. Gate 3 screens (`gate3-web.md`): FAIL, 2 fix-now. The fix-now items of round 002 hold.

Fix wave, by the builders' own reports, **not yet re-gated**:
- `server-fix-2` (`server-fix-2-report.md`, done; last commit a34d92e): the three server fix-now items, the gate 1 fails, a deadlock on closing a run, HCM asks instead of refusing (b8186d0, asserted in `tests/api/step01-jobs.mjs`), AI telemetry (who started a run, a list of AI calls with model, mock or real, tokens, cost, duration; mode and model on operations), api memory 448 MB after 17 out-of-memory kills on the node. Live after its seed: 32 of 37 API test files.
- `wire` (`wire-report.md`, done): both gate 3 web fix-now items; every new screen walked on the real server for three clients.
- `ai-pilot` (`ai-pilot-report.md`, done): the first real run, 10 pairs on `claude-haiku-5-5`, $0.007875, 10 of 10 same band, on a local stack. The node stays on mock (inbox item 4).
- Live site: a34d92e at 00:20, healthy.

The story (`stories-report.md`, done 00:30): must steps passing for both clients: 15 of 23 on a local stack (commit a9cad9f, mock AI, clean reset), 12 of 23 on live (a34d92e; that count holds P5 as a fail and P4 as a skip). Fails are rows 27 to 39 of `issues.md`: an employer name left in Silico's anonymous view (31), Silico's erase leaving rows (36), the plain client unable to make a job (35), the api at its memory limit on the node (33, 38; 403 of 448 MiB at 00:28), no AI check round in the seed (28), a fenced person on the wrong job in the seed (30), two numbers that differ from a recount (34, 37), tags and a note on a job (29, 39; reported fixed by e69dba8, not rerun). Recording: `.agents/local/stories/video-carbon/presenter-walk-carbon.webm`, 160 s.

`wire-2` (`wire-2-report.md`, done 00:40, last push cc33eb5): the server's shape changes on the screens, the AI calls page (filter by run and job), a mock or real mark on runs, cost, operations and AI check rounds, notes and tags on a job, split a wrong merge (proved on the fake only: no seeded person has two CVs), dialogs that fit 768 px. Walks: local 852 and 528 ok, 0 failed; live 516 ok and 411 ok with 2 failed during a redeploy. Not gated. Left: the bell still reads events; step 10 on live disagrees with the story (row 39), settled by gate 4's story run.

`written` (`written-report.md`, done 00:52, last commit 281424a): `.agents/docs/telemetry/trace.md`, `validation/plan.md`, `clinic-hands-on.md`, `clinic-questions.md`, `change-log.md`, `demo/demo-sheet.md`, each an agent draft. 4 Impact Statements, 14 numbers: 12 projected, 2 measured with a limit. Cost per evaluation $0.000788 from the real run. Five of six clinic tasks walked to the end on live (5 to 8 clicks); Silico's upload task was blocked by an AI limit of $0 left by a story step (set back to $10 at 00:55, not walked again). Not gated. Signals: no `ui_trigger` field and no collision event; AI calls 116 against 673 on operations; 0.0 days shown for a 4-second run.

`server-fix-3` (`server-fix-3-report.md`, done 01:30, live on 499b626 and seeded): the employer left in Silico's anonymous view (31); the plain client makes a job with no pay band (35); the rows left after Silico's erase were the plain client's copies of the same fixture people, fixed in the seed (36); the api's memory: malloc arenas and 40 threads, now about 205 MiB under a local load, not proved on the node (33, 38); the fence seed (30); screening time and the two cost figures (34, 37); the scoring setting; AI call counts agree. 396 SQL tests. Left: the AI check round (28). One full API run after its last fixes was not made. Not gated.


**Gate 4, first run** (`gate4.md`, 5d743f1; every verdict pinned at efead90, older than server-fix-3): pass 10 (checks 2, 4, 5, 7, 11, 12, 14, 15, 17, 18), pass with limits 3 (3, 10, 16), fail 4 (1, 6, 8, 9), not run 1 (13). Must steps passing for both clients: 14 of 23 (Carbon fails 8, 10, P1, P2, P3; Silico fails 8, 9, 10, 11, 12, 17, P1, P2; the plain client fails 20, from its job form). Cost per evaluation $0.000788. A screen action shows as a stored event in 1.1 to 1.4 s on live. Check 9: with the AI down the run page says only "Running". Issue rows 40 to 42. The live half of check 1 was not run. Of its fails, server-fix-3 reports fixing 11, 12, 17, the plain client's job and P2's figures; nothing is re-gated. Next: a second run on the live site from a clean reset once `server-fix-4`, `wire-3` and `stories-2` are in.

`server-fix-4` (`server-fix-4-report.md`, done 01:58, af316f9, CI green, live seeded): the AI check round through the product (row 28, step 8): golden pairs and rounds per client, `PUT /api/ai-check/golden`, `POST /api/ai-check/rounds`, events naming the user; the seed stores a round for each pilot (Carbon Bank 5 pairs, 60% same fit; Silico 4 pairs, 100%; mock). The round compares the expected fit with the fit the product already stored and makes no AI call. 424 SQL tests; all 37 API files on a clean clone. Left: per-criterion rate; the story walk of step 8. Not gated.

`wire-3` (`wire-3-report.md`, done 02:12, last commit adf05ad): duration units on Numbers; the same two cost lines on the cost page and Operations; the plain client makes a job on the real server with no band field; tags and a note on a job were there, renamed so they can be found (step 10's test looks on the job list, a test fault); split proved on a real server, with one bug fixed (the panel kept the old person); a plain line on the run page, the job page and each waiting file while the AI is down (row 42), seen by stopping the AI part; the AI check page: fits set by a user, "Not measured", a "Start a check" button. Walk on the shared dev stack: 438 ok, 0 failed. Left: the bell on the notifications route; the live walk. Not gated.

`stories-2` (`stories-2-report.md`, done 02:25, last commit 20ba1ef): one clean full run on 05cf497: **must steps passing for both clients: 18 of 23** (Carbon fails 8, 10, 11, P1, P3; Silico fails 8, 10, 11, P3). Of those, 10, 11 and P3 were faults of the test, fixed, and pass alone on the rebuilt stack (edf1752); P1 followed 11. Left failing: step 8 (the seeded golden set holds no CV with a hidden instruction). Estimate 22 of 23, not measured in one pass. The plain client passes 1 to 7, 10, 12 to 18, P2, P3 and fails 8 and 9 (all its CVs land in one band; rows 43, 44). Issue rows 27 to 39: 11 fixed, 28 and 35 in part.

**Gate 3, second run** (`gate3-r2.md`, 9f1aee5, reviewed 20ba1ef): the five fix-now items of the first run are closed in the code (three with a test that fails without the fix; the template and module-word fixes have no screen test). **Two new fix-now items:** the mask learns a capitalised word after "at" as an employer and hides it in the whole CV, so "Good at English" hides every "English" from the AI and the CV drops a band (row 45); erasing one person wipes name words shared with other people in notes, decision reasons and answers, and add-only tables keep the damage (row 46). Fix soon: 6 (rows 47 to 52): a job with no band opens to every rank; run pages poll the heavy operations route every 5 s; old real rounds marked mock; employer not in the anonymous floor. Row 47 (health row 2 failing) does not reproduce in the tree or in CI: its worktree lacked packages. 221 unit tests, 424 SQL tests. The reviewer emptied the shared tree's `node_modules` when removing its worktree and restored them.

`server-fix-6` (`server-fix-6-report.md`, done 03:15, last push 9710e08; **schema changed**, live not reseeded by it): both new fix-now items of gate 3: the AI text keeps employers and hides only what identifies the person, nothing after a bare "at" is learned (mask.v4, row 45); erase removes the full name as a phrase and a single name word only if no other person of the client carries it (row 46, `db/tests/88_erase_shared.sql`). Also rows 50 (employer in the anonymous floor), 51 (a job with no band takes its maker's band), 52 (a light `GET /api/ai/state`, the run page polls it), 49 (old rounds' mode; a site round shows rates only), 48 (step 12 test). 432 SQL tests, 230 unit tests. One full API run after its last test edit was not made. Left: `evals/prompts/read-cv.v*.md` still say employers arrive hidden; the web prints "$0.00" for a site round; a maker ranked below every band still gets a refusal. Not gated.

`server-fix-5` (`server-fix-5-report.md`, done 03:33, commits da54429 to 597fd5e; schema and `db/seed/` changed): step 8: a CV whose hidden-instruction line the pattern layer holds back now counts as hidden, and the seed keeps one such CV in each pilot's golden set; story step 8 passes for both pilots on its stack. The red CI test was the test's own fault and now asserts more. The plain client has its own job texts and a full skill tag list (seed file 072), so its bands spread and its step 9 passes; its step 8 still fails (no golden pairs). All 37 API files on a clean reset. Not gated.

CI green on 6572cf6; the live site is on it, wiped by the schema change, reseeded by the gate run below.

**Gate 1, second run** (`gate1-r2.md`, 887795c; two Sonnet attempts were stopped for writing nothing, the claims step was done by an Opus checker in 6 minutes): the four fails of the first run are closed (HCM asks, LinkedIn has no cap, no module words in the web core, the limits are logged); core rule: client names in the core 0, shared share 95.9% (411 of 10,139 lines in modules). 12 claims of the delivery page against their sources: 11 same, 1 stale (the page says 95.8%, right at efead90). Open, minor: a core message says "Sample CVs". Step 3 (what is new and visible) not run.

**Gate 4, second run, the final flow gate** (`gate4-r2.md`, 76901b0; on the live site at 6572cf6 from a clean reset): **must steps passing for both pilots: 22 of 23** (Carbon Bank and Silico: no failing step; P4, the volume run, is skipped on live by rule). First run: 14. Verdicts: pass 9 (1 for the two pilots, 2, 4, 5, 7, 11, 12, 14, 17), pass with limits 4 (6, 9, 13, 16), fail 2 (8 and 15, on one hit: a referee's name unmasked in one stored AI request, row 53), not rerun 3 (3, 10, 18). The plain client: 14 pass, 7 fail, 2 skip (no golden set; 502s; row 54). 502s from the proxy under load ("dial api:8000 i/o timeout"; no restart, no memory kill; the api at 224 of 448 MiB), and the first seed after a reset fails for about a minute (row 55). "English" and "Python" stay in the AI text on live. Clinic tasks: the recruiter halves end in 5 to 7 clicks, 3 to 17 s. Live is left reset, seeded, both pilots' AI limit $10.

`server-fix-7` (`server-fix-7-report.md`, done 05:40, live on 891388e, data kept, seed rerun exit 0): referee names hidden from the AI and at every shared level, the scan fails if one is left (mask.v5, row 53; the new tests were not run against the old code); the proxy retries a failed dial for 15 s, the api runs 12 threads with a pool of 6 (row 55; the 502 was not reproduced locally, so the cause on the node is not proven); the seed waits for the site and finishes a half-made run; a golden set for the plain client (row 54). All 37 API files on a clean reset. Not gated.

**Gate 4, third run, narrow** (`gate4-r3.md`, 4c31e1c; on live at 891388e after a reset): must steps passing for both pilots: **21 of 23** (Silico no failing step; Carbon Bank fails step 4: 28 identity-hidden events for 29 CVs read, new at this commit, row 56; P4 skipped on live by rule). The plain client: 20 pass, 1 fail (step 8, on the story's own text check; its AI check page shows a golden set and a round; row 57), 2 skip. 502 answers in the three story logs: 0 (row 55 closed on this sample). Scan of 9,364 stored rows (events, AI usage, AI calls) for the fixtures' names, referees included, emails, phones, ids: 0 hits (row 53 closed on live); the referee line of one CV as sent to the AI reads "Referee: [NAME], [PHONE]", employers and skills kept. Live left reset and seeded at 06:18 (seed exit 0, both pilots' AI limit $10, health ok).

`server-fix-8` (`server-fix-8-report.md`, done 06:25, 60ba881): Carbon Bank's step 4 was not a race. On one CV (`cb-012`) a references heading ends a page and the next page opens with a name and a job title; the last scan joined the pages, took the title for a referee name, failed the scan, and the CV stopped as `identity_scan_failed` with no identity-hidden event. The scan now applies the referee rules page by page; a referee name left on the same page still fails it. Story steps 1 to 4 pass for both pilots on its stack; all 37 API files. Not gated.

**Gate 4, fourth run, narrow** (`gate4-r4.md`, 5b0b370; on live at 60ba881 after a reset): Carbon Bank's story: 22 pass, 0 fail, P4 skipped by rule; step 4 reads "224 CVs read, 224 identity-hidden events ... 138 planted details scanned in the masked text, 0 left"; 0 answers of 502. Scan of 10,188 stored rows (events 451, AI usage 7,192, AI calls 2,545), referees included: 0 hits. `cb-012` is read and scored (band low), not stopped. Rows 56 and 58 closed on live. Silico's story was not rerun at 60ba881 (its last run, at 891388e, had no failing step). Live left reset and seeded at 06:55 (seed exit 0, both pilots' AI limit $10, health ok at 60ba881); checked by the orchestrator at 06:58.

**Must steps passing for both pilots: 22 of 23 on live** (Carbon Bank at 60ba881, Silico at 891388e; the 23rd, P4, is the volume run, skipped on live by rule).

`delivery` (`delivery-report.md`, "Resume 3", done 07:04, commit 8158f50): the ledger (54 rows: proved 20, proved with a limit 19, failing 0, written and not proved 5, missing 3, left out 5, its own 1, owner only 1) and the page `.agents/docs/delivery/site/index.html` (227 links, 0 unresolved) state the third and fourth gate 4 runs: 22 of 23 (Carbon Bank at 60ba881, Silico at 891388e, not rerun), scan 0 hits in 10,188 rows, 502s "not seen again in 4 story runs", the leak and the `cb-012` stop under "found by the check and fixed". Biggest risk now: the AI's judgement was checked on one real run of 10 CVs; the 60-pair golden run is not made. Check 2: 7 pass (one with a limit), 2 fail (clinic rows, collision blocks and `ui_trigger` missing; not published), 1 owner only. Not published (inbox item 5).

`stories-3` (`stories-3-report.md`, 42be965, aa0f5eb; test file `tests/story/s08.ts` only): step 8 reads the line under "CVs with a hidden instruction": a count "kept of total" where the round holds such CVs (a missing or wrong count still fails), "None in this set" where it holds none; no client name in a condition. Step 8 passes for the three clients on its stack. Row 57 closed locally, not rerun on live. It saw the plain client's step 5 fail on its stack ("Strong fit count on the page: got 0, want 1"); on live at 891388e that step passed.

The plain client's step 5 on a local stack (`stories-3-report.md`, 744fd22): not a product fail. From a clean reset, then the seed, then steps 1 to 5 (the gate's own order) at 60ba881 it passes ("49 CVs in four bands (strong 1, good 4, partial 0, low 44) ... 49 scoring events"); 2 of 3 runs in that order pass. The one fail showed the job page at 18 CVs while the API had 49: the page lagged the API past the test's 6 s retry on a cold stack under load. Cause not proven; not routed (one run in three, local only, no fail on live in four gate runs).

Live at 07:37: the push of the step 8 test redeployed the node (health shows a200933, no product change since 60ba881); data kept: `seed-demo.mjs` exit 0 in 11 s with everything already stored, both pilots' AI limit $10.

**No agent is running (07:26).** The 20-minute monitor is ended. Nothing is left to route from the gates. Open, none of them a gate fail: the owner's items in `INBOX.md`; Silico's story at 60ba881 on live (not run: a story resets live, the clinic uses it); the small items below.

Not run on purpose: no story on the live site this morning (a story resets live, and the clinic uses it); so Silico is not rerun at 60ba881.

Then: the re-gate of the fix wave (gates 1 and 2 on Sonnet, gate 3 on Opus); the written parts gate 4 finds missing; tags `slice-ok-*` when the story passes on live from a clean reset; `owner-feedback.md` rows 26 to 37 get their proof lines.

Open and known: a send or take-back made while the node builds can fail (load 7 to 8); the AI scoring path cannot read one job setting and uses 0.5; the manager's "Everyone who applied" tab (default 69) is not built; users and what each may see are not editable in Settings.

Owner feedback (`owner-feedback.md`): 37 rows; rows 26 to 37 (4 Dec evening: visible modules, the core alone, low-hardware look, HCM asks, whole log entries, upload by hand, fewer clicks, CV preview with no download, shortlists pending, 4 GB) are in the build now. `DONE.md` defaults 83 to 92 hold them.

Must steps passing for both clients: 22 of 23 on the live site (`gate4-r4.md` Carbon Bank at 60ba881, `gate4-r3.md` Silico at 891388e; P4 skipped on live by rule). Slices tagged: 0 of 3. Inbox items open: 7. AI spend: $0.0152 of $10. Usage: 55% at 00:30.

A push reaches the site about 10 minutes after CI is green (`node scripts/deploy-check.ts --path /api/health`, from PowerShell); docs-only commits do not rebuild.

## Scoreboard

From `node tests/checks/run.mjs`, 4 Dec, during wave 2 (the table is from before the UI checks 11 to 13 and the gates file; the latest total is 142 checks, 9 pass, 132 fail, 1 parked). A check with no script counts as a fail, so most fails mean "no script yet".

| Group | Role | Checks | Pass | Fail | Parked | Change since last round |
|---|---|---|---|---|---|---|
| Run | Orchestrator | 10 | 0 | 10 | 0 | no earlier run |
| Build | Product | 4 | 0 | 4 | 0 | no earlier run |
| Build | Architecture | 14 | 0 | 14 | 0 | no earlier run |
| Build | Data | 5 | 0 | 5 | 0 | no earlier run |
| Build | Backend | 6 | 0 | 6 | 0 | no earlier run |
| Build | UI | 10 | 0 | 10 | 0 | no earlier run |
| Build | AI evaluation | 16 | 0 | 16 | 0 | no earlier run |
| Build | Test data | 15 | 0 | 14 | 1 | no earlier run |
| Measure and ship | Telemetry | 6 | 0 | 6 | 0 | no earlier run |
| Measure and ship | Infra | 6 | 0 | 6 | 0 | no earlier run |
| Check cold | Test | 8 | 3 | 5 | 0 | no earlier run |
| Check cold | Security | 13 | 0 | 13 | 0 | no earlier run |
| Check cold | Reviewer | 11 | 0 | 11 | 0 | no earlier run |
| Check cold | User tester | 10 | 0 | 10 | 0 | no earlier run |
| Story | Demo and validation | 5 | 0 | 5 | 0 | no earlier run |

Totals: 139 checks, 3 pass, 135 fail, 1 parked.

## Next

A new orchestrator picks up here.

1. If `server-fix-report.md` or `ui4-report.md` is missing from the run folder, look at `git log` and `git status` for what landed, then start that role again from its brief (`server-fix-brief.md`, `ui4-brief.md` with `ui3-gates.md`), telling it what is already committed. Never `git stash` in this tree (guide, section 5).
2. When both are in: gates 1 and 2 on Sonnet for each (one agent may run both), then gate 3 on Fable only on the fix-now items (did each close, with a test that fails without it). A fail goes back to the role.
3. Not assigned yet: `deploy/Caddyfile` answers 200 with the front page for a missing `/assets/*` file, cacheable for a year (gate 3 web); the `react-router` advisories; headless walks of the screens in CI on the fake build; request models and generated web types (`app/core/contracts.py`); rows for the product owner's message sheet (`core-report.md`, "For the product owner"); `fixtures/cvs/lib/seed.mjs` still writes the old unit and user lists.
4. Then, in this order: Settings that edit (default 63; routes and screen); real volumes (rows 22 to 24: more than 100 CVs per client, 25 real CVs by upload only, 1,000 for Silico); slice B (steps 12 to 16: shortlist sent to the unit's review route, links, answers, the outbox with listeners, which also makes Silico's module fire); feedback rows 16, 21, 25 (old CVs, reuse of held CVs, import from sources as a module); CV pages rendered in the page (row 20); the story scripts for steps 1 to 9 and 11 and a cold user-tester walk on the live site; tag `slice-ok-A-1`.
5. Real AI: only after the mock path passes. Add `DB_PASS_APP`, `DB_PASS_JOBS`, `DB_PASS_AI` to the node's `.env` first (`init` refuses real mode until they differ), then the 10-pair pilot ($2 cap). Steps 2 and 5 passing live with a real AI call passes stage 2.
6. Slice C (10, 17, 18, P1 to P5) follows the same pattern.

Open stage 1 lines and who closes them: 4 (contract script: test), 5 (AI contract script: test), 8 (cold read of `DONE.md` and the flow sheets: reviewer), 9 (number-check script: test).

Left open on purpose: architecture still lists security row 29 under "Known and accepted" (overruled; the database has the filter). At 40% usage stop and leave this file current (`usage-check.ps1 -Max 40`).

## Conflicts

Open: 0. Settled: 2 (free text in events; one mock message box per browser session). See `conflicts.md`.

## Parked

Nothing by the orchestrator. Test data check 1 shows parked in the check output; its role explains it in its report.
