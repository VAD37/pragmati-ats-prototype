# Brief: UI, round 002

**Goal:** the app shell and the slice A screens exist in `web/`, build to static files, and read like a person made them for a recruiter with no time.

**Read first:** `.agents/GUIDE.md` (sections 1, 3, 7, 8), `.agents/roles/ui.md`, `.agents/checks/ui.md`, `.agents/checks/reviewer.md` (checks 9 to 11, the screen gate) and `.agents/checks/user-tester.md` (check 10 and the click budgets), `.agents/runs/002-skeleton-and-slice-a/plan.md` (hand-offs 3 and 5), then:
- `.agents/DONE.md`: "What success is" in section 1, section 3 steps 1 to 9, 11, 18, P1 to P3, and section 5 lines 2, 36, 45 to 52
- `docs/features.md` (the owner's own words on the screens)
- `.agents/docs/product/criteria.md` and the 3 flow sheets (what each step must show), `.agents/docs/product/messages.md` if it exists
- `.agents/docs/architecture/api.md` (the shapes you code against) and `.agents/docs/ai/ai-contract.md` sections on the profile, the per-criterion result and the bands
- Data room 3.3 (colours, fonts) and 4.2 (the user types)

Use the `frontend-design` skill (`frontend-design:frontend-design`) before you design, and build each screen as the user type who will use it (`DONE.md` line 46).

**Your files:** `web/**` with an index-only `CLAUDE.md` per folder down to 4 levels, `.agents/checks/ui.md` (bring up to date briefly), `.agents/runs/002-skeleton-and-slice-a/ui-report.md`. Screenshots go in `.agents/local/ui/`.

**Do not touch:** `app/`, `db/`, `compose.yml`, `Dockerfile`, `fixtures/`, `docs/`, `tests/`, git.

**Build:**
1. First, within minutes: the Vite, React 18 and TypeScript scaffold with `npm run build` working, so the platform agent's image can pick it up. Few dependencies: the build must fit a 512 MB Node heap on a Raspberry Pi, with no type check inside `npm run build` (a separate `npm run typecheck`).
2. One typed API client for the routes in `api.md`. A fake mode (`VITE_FAKE_API=1`) that answers from fixture files with the same shapes, so screens can be built and photographed before the back end exists. The real mode calls `/api/*` on the same origin.
3. The shell: mock sign-in as a seeded user, the client and user shown, navigation, the four states of every screen (loading, empty, error, done).
4. Slice A screens: jobs list; make a job (template, pasted text, file) and confirm the drafted criteria; the job page with upload (files or a ZIP, source, consent time), counts per source and the run's stages; the screened list in four bands; the CV card (line 47), the quick look (line 48) and the one actions menu that also opens on right click (line 49); move up and reject with a reason of 20 characters or more; filters; the refused search of step 11; the runs page (line 52); the cost panel; the AI check page; the activity log. The home page of numbers as a first version.
5. The screen rules: one main action per screen; AI text one line per item, more on request; no internal codes; nothing over 50 rows at once; works at 1366 by 768 with no sideways scroll; keyboard reachable.

**Done when:** `npm ci && npm run build` passes and `web/dist` is under 1.5 MB of script; a screenshot of every screen above at 1366 by 768 in fake mode is saved; you answered, per screen, the user tester's one-look question (what do I want to do now, and does one look show all I need) with yes; UI checks counted: pass, fail, or waits for the back end.

**If the API shapes in `api.md` do not give a screen what it needs:** build the screen on the shape you need in fake mode, and list the gap under "Needs from other roles".

**Report to:** `.agents/runs/002-skeleton-and-slice-a/ui-report.md`, in the shape of `runs/_report-template.md`.
