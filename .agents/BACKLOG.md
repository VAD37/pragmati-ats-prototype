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

## Product gaps
9. Manager's "Everyone who applied" tab not built (OF 10; ST). Unverified.
10. Users and what each may see are not editable in Settings; admin edit of loaded data without code change (OF 4; ST). Unverified.
11. Job description edit: UI done, back end does not store the description (OF 22). Unverified.
12. Job templates and "where did my job go" flow (OF 7). Unverified.
13. Shortlist routing by unit settings (approvers, reviewers) (OF 8): data and API ready, screen unverified.
14. Old CVs: filter out of date, reuse for a new job (OF 18, 19). Open.
15. Volumes: more than 100 CVs seeded, 25 real, Silico 1,000 a quarter, no CV cap (OF 24). Open.
16. Import of 100 CVs at once from TopCV/LinkedIn on a manual trigger, as a module (OF 25). Open.
17. Vietnamese and English on every screen (OF 20): most screens done; dark theme and Vietnamese not screenshotted (ST).
18. AI scoring path cannot read one job setting and uses 0.5 (ST).

## Quality and ops
19. A send or take-back made while the node builds can fail (load 7 to 8) (ST).
20. `deploy/Caddyfile` answers 200 with the front page for a missing `/assets/*`, cacheable for a year (ST, gate 3 web).
21. `react-router` advisories (ST).
22. Headless walks of the screens in CI on the fake build (ST).
23. Request models and generated web types (app/core/contracts) (ST).
24. `fixtures/cvs/lib/seed.mjs` still writes the old unit and user lists (ST).
26. No SQL test for `guest_view_cv` (ST).
27. Plain client step 5 flaked once in three on a cold local stack (job page lagged the API 6 s) (ST).
28. Guest body scan and contrast/px page-eval script for U7 are not yet scripts (GATES U7).
30. Health row 6 `ts.as-casts` counts the English word "as" inside a string (two builders hit it, 9 Dec).
31. `tests/ux`: the bundled Chromium is missing; builders used system Chrome (`channel: 'chrome'`). Pin or install it.

## Closed old INBOX items (default taken)
- IN1 1,000-CV run on live: stays a local result; the demo says so.
- IN2 Stray `D:\sc.out`: left; the owner deletes it.
- IN3 Story recording: saved under `.agents/local/stories/`.
- IN4 Real AI on live: on since 9 Dec (owner). Live and the demo stack run `claude-haiku-5-5`; tests keep the mock.
- IN5 Week 3 page `.agents/docs/delivery/site/index.html`: stays local, unpublished.
- IN6 Employer names reach the AI (not a leak, stated as fact); `ui_trigger` and collision-block event shown as missing; bench and payroll simulators out.
- IN7 Docker networks: not recreated by agents.
- IN8 Round 007: live with the mock AI, local Haiku stack as fallback, pitch Silico shared vs private pools.
