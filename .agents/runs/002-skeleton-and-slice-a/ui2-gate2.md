Gate 2, UI pass, round 002: FAIL

Run on HEAD 9c4cc0c. Fake mode on port 5199 (stopped after), build to a scratch outDir (web/dist untouched), live site https://pragmati-demo.vad37.com (deploy-version moved from 42f58dd to 9c4cc0c while I ran; it was 502 for about a minute during the swap, then 200). My scripts: `.agents/local/gate/` (m.mjs, live*.mjs).

## Check 1: claims rerun

- Build passes, script 263.23 kB, css 43.17 kB: got 263.23 kB and 43.17 kB (same hashes index-Bh2pikph.js, index-BoF4INUR.css): pass
- `npx tsc --noEmit -p .` clean: exit 0: pass
- Pattern scan `carbon|silico|ten_` in web/src outside fake: 0: pass
- "team" scan in web/src outside fake: 0: pass
- Smallest font 14 px: 14 px on all 15 screens I measured (sign-in; home, jobs, new job, settings, CVs, cost, activity for each client; both clients). Nothing under 14 px even counting icon glyphs on those screens: pass
- Body 16 px: 16 px on all 15: pass
- Lowest contrast 5.0 to 1: 5.0 (home, Silico, "Received", 14 px); every other screen 5.3 to 8.02. My background method differs from the report's, so screens differ by a few tenths (home-bank 5.3, report 6.02), none under 5.0: pass
- No sideways scroll, no console errors: none on all 15 screens: pass
- Motion off under prefers-reduced-motion: with reduce, 0 running animations and 0 ms transition and animation durations on sign-in, home and jobs for both clients (normal mode: 16 on home): pass
- "Each motion 150 to 400 ms": FAIL. Looping state indicators are longer: running-stage stripes 900 ms loop (`.track .st.now .fill`, styles.css:562), running dot pulse 1.6 s (:560), skeleton shimmer 1.4 s (:182). Home measured 900 ms as the longest animation. One-shot motions are all 150 to 400 ms, so the report and `.agents/checks/ui.md` check 12 are wrong as worded, or the loops need an exception written down
- 36 screenshots in `.agents/local/ui2/`: 36 non-live png files: pass
- Brand values same as `db/seed/030_settings.sql` (#1F6F5C carbon_bank, #3B5BDB silico): same in `web/src/fake/server.ts` lines 36 and 37: pass
- `canWrite` removed: 0 hits in web/src: pass
- Real back end still sends "team" in `can` line (disclosed): `app/api/session.py` 104 and 109 say "Sees every team"; live cards read "Sees every team and every pay band." and "Sees every team.": reproduced as disclosed, pass
- Click count 5 from Jobs to a confirmed job, and the fake-mode new-job walk (36-screen script): not rerun (the live walk is under check 2)
- "Before this pass: 253 KB (bfbabdc)": not rerun (commit exists)

## Check 2: live site as a user

- Sign-in shows two client cards: 2 cards, "Carbon Bank Vietnam" and "Silico Offshore Engineering Hub", with a first-letter tile, a data line and "Open <client>": reproduced
- One click signs in as that client's demo lead: Carbon gives "Carbon Bank demo lead" (u_cb_demo_lead, role admin), Silico gives "Silico demo lead". Both land on `/`: reproduced
- Header shows client name and logo: "Carbon Bank Vietnam" with /brands/carbon_bank.svg (loads), "Silico Offshore Engineering Hub" with /brands/silico.svg (loads). Sidebar line "Hiring, on Pragmati": reproduced
- "New job" shows templates, a pasted text option, and HR position only for the client that has one: Carbon shows "A template" (4 saved jobs), "Pasted text", "An HR position" (6 budgeted positions); Silico shows "A template" (4) and "Pasted text" only, with a textarea after Pasted text: reproduced
- After "Create job" the browser is on that job's page: reproduced for Carbon via an HR position (landed on /jobs/cc036b6a-..., title "Teller, District 1 Branch", line "Next: check these 9 lines, then press Confirm criteria") and for Silico via a template (landed on /jobs/816443a2-..., "Backend Engineer (Go, PostgreSQL)", 11 lines). NOT reproduced for Carbon via "A template": Create job returns 422 `bad_request` "Pick the budgeted position this job fills.", the browser stays on /jobs/new and the error shows in the page footer. The UI offers the template path to Carbon with no hint that a position is needed. The report's walk (template card, unit, Create job, lands on the job) holds only in fake mode: FAIL
- Job is first in the jobs list: Carbon first row "Teller, District 1 Branch" with a New mark; Silico first row "Backend Engineer (Go, PostgreSQL)" with a New mark: reproduced
- A "Settings" entry is visible: nav is Home, Jobs, CVs, Runs, Activity log, AI cost, AI check, Settings for both clients: reproduced
- Test data left on live: 2 jobs, one per client. They carry the template and position titles ("Teller, District 1 Branch", "Backend Engineer (Go, PostgreSQL)"), not "Gate check job": the form has no title field, so I could not name them. Nothing deleted.

## Check 3: numbers and citations

- 36 screenshots, 4 templates per client, 9 and 11 criteria lines, "4 departments and 2 branches", "4 client pods": all recomputed from the files or the live pages: pass
- Citations checked (all, fewer than 20): `DONE.md` 60 (two cards, demo lead), 61 (client look, 14/16 px), 65 (motion, reduced motion), 66 (templates, pasted text, HR position, land on the job, first in list), 68 (one kind of staff user, Settings for everyone): all five say what the report claims; `app/api/session.py` can_line: pass; `db/seed/030_settings.sql` brand: pass; `bfbabdc` is a commit: pass; `.agents/checks/ui.md` checks 2, 11, 12, 13 exist: pass; `docs/feedbacks.md` item 3 (unit words): not opened, no number depends on it.

## Check 4: files

- All 30 files in 42f58dd and 4 in 9c4cc0c exist and match `git show --stat`: pass
- Changed outside `web/**`, `.agents/checks/ui.md`, `.agents/docs/ui-style.md`, `.agents/owner-feedback.md`, `.agents/decisions.md` and the report: none: pass
- owner-feedback rows 1, 2, 6, 7 and four decisions rows are in 9c4cc0c: pass

## Check 5: `node tests/checks/run.mjs`

- Now: Totals 142 checks, 8 pass, 133 fail, 1 parked. Before this work (42f58dd^, exported to a scratch folder and run): 139 checks, 9 pass. The 3 new checks are ui/11, ui/12, ui/13.
- Passed before, fail now (2):
  - Stage 1 exit line 7: "3 checks with no guards: ui/11 ui/12 ui/13" (was 0)
  - Test check 7: "1 fails with no issue line: stage 1 line 7" (follows from the first)
- Test check 2 still passes (now 142 lines). The runner did not error.

## Fails

1. Motion claim "each motion 150 to 400 ms" is false for three looping indicators: stripes 900 ms, running dot 1.6 s, skeleton 1.4 s. Fix: log the loops as an exception in `ui.md` check 12 and `ui-style.md`, or shorten them.
2. Live, Carbon Bank, New job, "A template", Create job: back end 422 "Pick the budgeted position this job fills." The browser stays on /jobs/new. The "one click to the job page" claim holds in fake mode, and live only through "An HR position". Fix: UI sends or asks for the position when the client has an HR system, or says so before Create; or the back end drops the rule for templates. Needs the owner's rule on whether Carbon jobs always need a position.
3. Regression: Stage 1 line 7 and Test check 7 passed before and fail now, because new UI checks 11 to 13 have no guard mapping. Fix is a guard line for them (or marking them unguarded on purpose), which is in `tests/checks`, so the test or tooling owner. Not a UI code regression.
