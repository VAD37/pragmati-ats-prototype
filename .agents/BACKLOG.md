# Backlog

Ranked. Format: item (source). Sources: OF = row of old `owner-feedback.md`, R7 = round 007 plan, ST = old STATUS, IN = old INBOX. Old files: `git show d995f05:.agents/<path>`. A done item is deleted here and logged in NOW.md.

## Demo path (this week)
1. Contact after shortlist, hidden from the guest view (R7 A1; builder running).
2. Plain stage names with a one-line hint on RunPage and the stage strip: Received, Read, Names hidden, Screened, Ready (R7 A2; state unverified, grep `stageHint` in `web/src/i18n/en.ts`).
3. Live = the demo build after each push; confirm with `deploy-check` (R7 A3).
4. UX rework of the demo path from contracts: one job, one main action, details behind one disclosure, progressive reasons, stage strip with progress (R7 B2).
5. Junior shown as 'best fit' for a 16-years job: live check 9 Dec still wrong; years rule builder running (R7 C).
6. Demo reset and seed script, two end-to-end runs logged (R7 D1, D2).
7. Change log of Monday's test (R7 D3) and the numbers card with limits: $0.000788 per CV; 32 of 33 in band (labels set by an agent); 1,000 CVs in 42 s (local stack only) (R7 D4, D5).
8. Pitch page: Silico shared pool vs private pools (R7 D4).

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
25. Health on the Mac: ruff/lock platform rows 3, 4, 8 fail locally (baseline 9 Dec); `pyright.app` 98 over ceiling 29 locally. Decide whether to fix the lock platforms or run these rows in CI only.
26. No SQL test for `guest_view_cv` (ST).
27. Plain client step 5 flaked once in three on a cold local stack (job page lagged the API 6 s) (ST).
28. Guest body scan and contrast/px page-eval script for U7 are not yet scripts (GATES U7).
29. Stack from a worktree: `deploy/proxy.Dockerfile` copies `.git/refs`; make the copy optional or add a helper script (three builders each made their own workaround, 9 Dec).
30. Health row 6 `ts.as-casts` counts the English word "as" inside a string (two builders hit it, 9 Dec).
31. `tests/ux`: the bundled Chromium is missing; builders used system Chrome (`channel: 'chrome'`). Pin or install it.

## Closed old INBOX items (default taken)
- IN1 1,000-CV run on live: stays a local result; the demo says so.
- IN2 Stray `D:\sc.out`: left; the owner deletes it.
- IN3 Story recording: saved under `.agents/local/stories/`.
- IN4 Real AI on live: stays mock; the demo shows the stored real results.
- IN5 Week 3 page `.agents/docs/delivery/site/index.html`: stays local, unpublished.
- IN6 Employer names reach the AI (not a leak, stated as fact); `ui_trigger` and collision-block event shown as missing; bench and payroll simulators out.
- IN7 Docker networks: not recreated by agents.
- IN8 Round 007: live with the mock AI, local Haiku stack as fallback, pitch Silico shared vs private pools.
