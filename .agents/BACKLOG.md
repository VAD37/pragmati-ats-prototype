# Backlog

Ranked. Format: item (source). Sources: OF = row of old `owner-feedback.md`, R7 = round 007 plan, ST = old STATUS, IN = old INBOX. Old files: `git show d995f05:.agents/<path>`. A done item is deleted here and logged in NOW.md.

## From round 008 (9 Dec)
1. Anonymous links still show the candidate's city in the CV summary line ("based in Hà Nội"). The level hides addresses, not cities: decide whether Silico wants cities hidden (final gate scan).
2. The CV reader can take a town line as a role title (`app/ai/rules.py`); the guest card blanks it, the root cause stays (PR #9).
3. Masking hides common Vietnamese words that are also name syllables ("Làm", "Học") as [NAME] (first gate check).
4. The server's default link life is 3 days (`link_hours` 72 in the seeds); the page asks for 7 (PR #6). Changing a seed rebuilds the DB.
5. `evals/fit.py` uses its own `score_v2.py` copy: no golden-set count under `score.v3` yet (PR #4).
6. `screen-check.mjs` and the demo walks are not in CI; dark mode, the keyboard path and the four states are unchecked (PR #7).
7. Guest page images cannot be scanned as text; the test only asserts "a PNG or refused" (PR #11). `step12` compares only the email with the CV text; `step14` restores `level_hides` on every run.
8. No web unit-test runner: `givenName`, `yearsNeeded`, `whyLine` are checked by hand. Seed data shows English on Vietnamese screens.
9. Story tests (`tests/story/`, GATES C6) not run since the wording and theme changes; `s13`, `s15`, `s18` locators were edited blind; needs its own reset stack.
10. Gate U11 fails on a client with no import source (Northwind); it runs on Silico only today.
11. No gate for the text budgets in `.agents/ux/design.md` (T1 to T7); navigation, long error text on shortlists and links, and the admin screens were not cut. Native-sounding Vietnamese pass done for the demo path only (#15); admin, aicalls and names files not reviewed for wording, in English or Vietnamese.
12. Guest page: a cold reader did not name the send-answer step (persona quiz on #14); unchecked whether the button shows before an answer is picked.
13. `demo-6` alone after a demo reset does not finish (it needs `demo-5` first): run the walks as one `walk.mjs paths/demo-*.json` call.

## Product gaps
14. Manager's "Everyone who applied" tab not built (OF 10; ST). Unverified.
15. Users and what each may see are not editable in Settings; admin edit of loaded data without code change (OF 4; ST). Unverified.
16. Job description edit: UI done, back end does not store the description (OF 22). Unverified.
17. Job templates and "where did my job go" flow (OF 7). Unverified.
18. Shortlist routing by unit settings (approvers, reviewers) (OF 8): data and API ready, screen unverified.
19. Old CVs: filter out of date, reuse for a new job (OF 18, 19). Open.
20. Volumes: more than 100 CVs seeded, 25 real, Silico 1,000 a quarter, no CV cap (OF 24). Open.
21. Import of 100 CVs at once from TopCV/LinkedIn on a manual trigger, as a module (OF 25). Open.
22. Vietnamese and English on every screen (OF 20): most screens done; dark theme and Vietnamese not screenshotted (ST).
23. AI scoring path cannot read one job setting and uses 0.5 (ST).

## Quality and ops
24. A send or take-back made while the node builds can fail (load 7 to 8) (ST).
25. `deploy/Caddyfile` answers 200 with the front page for a missing `/assets/*`, cacheable for a year (ST, gate 3 web).
26. `react-router` advisories (ST).
27. Headless walks of the screens in CI on the fake build (ST).
28. Request models and generated web types (app/core/contracts) (ST).
29. `fixtures/cvs/lib/seed.mjs` still writes the old unit and user lists (ST).
30. No SQL test for `guest_view_cv` (ST).
31. Plain client step 5 flaked once in three on a cold local stack (job page lagged the API 6 s) (ST).
32. Guest body scan and contrast/px page-eval script for U7 are not yet scripts (GATES U7).
33. Health row 6 `ts.as-casts` counts the English word "as" inside a string (two builders hit it, 9 Dec).
34. `tests/ux`: the bundled Chromium is missing; builders used system Chrome (`channel: 'chrome'`). Pin or install it.
35. Recruiter app does not fit a phone: at 390 px the side rail does not collapse (same before Celadon). Fixed on branch `overhaul`, not on main.
36. Import button count can promise more than one click imports (seen: "50 ready", 10 imported). Server side.
37. Two candidates with the same "6 of 7 must-haves" show "Partial fit" and "Low fit"; a cold reader could not tell why. Show the rule or the deciding reason.
38. Per-file run page counts "Already in your library" files under "Could not be read".
39. Progress screen shows "No CVs match these filters." while 0 CVs are ready.
40. Guest page: after Yes / Maybe / No nothing says the answer was saved (fixed on `overhaul`: "Send answer" then "Sent: Yes").
41. Walk console error (1 per run) and the check-4 pointer shift (0.012 to 0.013) still appear on main; branch `ptr` is on it.
42. Celadon follow-ups: dead CSS (`.topbar`, `.bell-n:has(+ .bell-n)`); class names `glow`, `stagger`, `sb-sent` with no rules; "Choose files" label lost its icon; `ShareBar` passes only the latest link per reviewer to the "Sent to" line (confirm intended).

## Closed old INBOX items (default taken)
- IN1 1,000-CV run on live: stays a local result; the demo says so.
- IN2 Stray `D:\sc.out`: left; the owner deletes it. IN7 Docker networks: not recreated by agents.
- IN3 Story recording: saved under `.agents/local/stories/`.
- IN4 Real AI on live: on since 9 Dec (owner). Live and the demo stack run `claude-haiku-5-5`; tests keep the mock.
- IN5 Week 3 page `.agents/docs/delivery/site/index.html`: stays local, unpublished.
- IN6 Employer names reach the AI (not a leak, stated as fact); `ui_trigger` and collision-block event shown as missing; bench and payroll simulators out.
- IN8 Round 007: live with the mock AI, local Haiku stack as fallback, pitch Silico shared vs private pools.
