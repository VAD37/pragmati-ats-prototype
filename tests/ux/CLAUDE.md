# tests/ux/ index

Headless Chromium walks run by the `checker` agent for GATES rows U3 to U7 (`.agents/GATES.md`). Playwright drives the page over CDP, so clicks are real input events at 1366 by 768, zoom 100%.

- [hiring-workflow.ts](hiring-workflow.ts): `node tests/ux/hiring-workflow.ts http://localhost:8080 [--full-batch]` runs the recruiter-to-guest workflow on a seeded local stack, checks the saved decision after reload, and prints its evidence directory. The default uploads three fixture CVs. The full batch uploads every valid Silico fixture.
- [provider-recovery.ts](provider-recovery.ts): `node tests/ux/provider-recovery.ts <local-app> <local-mocks>` checks a malformed provider reply, local term coverage, manual review, a damaged upload and recovery through the recruiter UI. Use a private mock stack with its control port bound to loopback.
- [walk.mjs](walk.mjs): runs one or more path files and prints each walk check as pass, FAIL or n/a. Exit 0 all pass, 1 a check failed, 2 a walk did not finish.
- [screen-check.mjs](screen-check.mjs) + [screens.json](screens.json): one command for GATES U1, U4, U6, U7, U10 on the 12 demo-path screen states. Facts per screen (tier 1, primary, never-shown words, click budget) come from `.agents/ux/*.md`; change a contract, change `screens.json`.
- [probe.js](probe.js): loaded into every page. Counts clicks, dead clicks, keys, mouse travel, long jumps, scrolls, screens, back and forward, layout shift, pop-ups, new tabs. Also works pasted by hand into a real Chrome.
- [selftest.mjs](selftest.mjs): proves the walk catches what it claims, on the pages in `fixture/`. Run it after any change here.
- [paths/CLAUDE.md](paths/CLAUDE.md): one path file per task, user type and client.
- [fixture/CLAUDE.md](fixture/CLAUDE.md): self-test pages.

## Run

```
cd tests/ux
npm install                     # once; browsers: npx playwright install chromium
npm run selftest
node walk.mjs paths/<file>.json --base http://localhost:<port> --out ../../.agents/local/user-tester/<round> --prev ../../.agents/local/user-tester/<last round>
```

Options: `--base` (or `UX_BASE`), `--out` (default `.agents/local/user-tester/latest`), `--prev` (last round's folder, for checks 2, 5 and 6), `--reset "<command>"` (run before the walk), `--shot` (screenshot at the end plus the controls on screen now), `--video`, `--headed`.

Each walk writes `<path name>.json` (numbers, click log, checks), a screenshot per `screen` action, and a video if asked.

## Screen check (U1, U4, U6, U7, U10)

```
node scripts/demo-reset.mjs http://localhost:<port>          # prepares the job and the guest link, prints them
cd tests/ux
node screen-check.mjs --base http://localhost:<port> --reset   # or pass --job <url> --guest <url> --password <pw>
```

Safety: a base that is not localhost or 127.0.0.1 is refused unless `--live`; with `--live` only the read screens run (sign-in, home, new-job, job, candidate, guest) and the rest report UNREACHED unless `--write` is added too (it creates a job, imports CVs, shortlists a person and sends). `--reset` is local only. An error page ("did not load", "did not work", "Nothing found") is never measured: the screen is UNREACHED.
Options: `--screen <id>...` (sign-in home new-job criteria upload progress job candidate candidate-added send sent guest), `--user u_si_recruiter` (picks the client card), `--out <dir>`, `--lang vi` (U1 and U6 become n/a: the contract words are English; U4, U7, U10 and the leak check still run; the reach steps use roles, hrefs, classes and `data-testid` hooks, never English words: `create-job`, `confirm-criteria`, `upload-submit`, `ql-close`, `ql-shortlist`, `ql-tab-summary`, `ql-tab-cv`, `copy`, `send-open`, `send-confirm`, `sent-done`, `guest-open`, `guest-send`; the reading line is found by `.readline`), `--reset` (runs demo-reset first and reads its links).
It walks the demo path in one browser at 1366 by 768 (bundled Chromium, else system Chrome), saves one png per screen, prints one line per screen and gate, and writes screen-check.json. Exit 0 all PASS, 1 any FAIL, 2 a screen could not be reached. It creates one new job and imports sample CVs on the stack, and sends the demo shortlist once more.
- progress: `watchProgress` polls from the Upload click; tier-1 is the starting line "Reading N CVs…" or the numbered line "X of N ready to review · K still reading"; no line within 25 s is UNREACHED.
- U1: every non-optional tier-1 locator is visible and fully above 768 px; at most 3 listed.
- U4: visible, enabled buttons or links filled with the primary colour (`--act-fill`) outside an `inert` or `aria-hidden` subtree; exactly 1 and it is the one the contract names (`primaryName`); the sign-in cards count as one choice; progress allows 0 or 1; the job page allows 0 (nobody shortlisted, or a sent list unchanged). Names are printed. `candidate` is checked before adding a person, `candidate-added` after (primary "Email <name>", the bar's Send shortlist must not be a second one).
- U6: the screen's `neverShown` regexes against the page's visible text.
- U7: `scrollWidth` at most 1366, smallest text at least 14 px, worst 3 text contrasts (at least 4.5, light mode only), layout shift at most 0.1 while the screen settles. Keyboard path and dark mode are not covered.
- U10: no download link or "download" button in the CV preview; the guest screen also checks visible text for `@` and phone-like runs.
A tier-1 FAIL can mean the words moved: check `screens.json` against the contract before blaming the screen.

## Demo path walks (U3)

```
cd tests/ux && node walk.mjs paths/demo-[1-6]-*.json --base http://localhost:<port>
```
Run it as that one call after a demo reset, never inside your own loop; the pass condition is exit 0 (a failed check 4 prints which element moved, when, and its rectangles; the same record is `pointerMoves` in the walk's JSON).
Six files, one per stage group, each cumulative from sign-in because every walk starts signed out. Budgets: flow.md stage budgets summed. `demo-5` and `demo-6` run on the demo job (run `demo-reset` first; `demo-5` adds the 4th person (so run it once per reset), and `demo-6` then finds "Send updated shortlist"). `demo-4` chooses 3 CV files and presses Upload; it finishes when the job list opens by itself, as `upload.md` asks.

Each walk logs one console error, "Failed to load resource ... 401 (Unauthorized)": it is `GET /api/session`, the check the app makes on its first load while signed out, before the sign-in screen. Expected; any other console error is a finding.

## Cold walk, one step at a time

The agent does not know the path. It writes a path file with what it has done so far, runs it with `--shot --reset "<reset command>"`, looks at `<name>--end.png` and the "on screen now" line, adds the next action, and runs again. Every hesitation becomes a `doubt` action. When the task is done, the file is the cold path. A second file, `<name>.short.json`, holds the shortest path; its click count goes in `shortest`.

## Path file

```json
{
  "task": "Put these 40 CVs into the system for this job",
  "step": "2", "userType": "recruiter", "client": "bank",
  "budget": { "clicks": 4 },
  "shortest": 4,
  "steps": 1,
  "start": "/",
  "actions": [
    { "screen": "jobs", "main": { "role": "button", "name": "Upload CVs" } },
    { "upload": { "role": "button", "name": "Upload CVs" }, "files": ["../../../fixtures/cvs/bank-01.pdf"] },
    { "select": { "label": "Source" }, "option": "Email" },
    { "fill": { "label": "Consent date" }, "value": "2026-12-01" },
    { "click": { "role": "button", "name": "Start upload" } },
    { "wait": { "text": "40 of 40 read" }, "timeout": 60000 },
    { "doubt": "Two buttons say Upload. Not sure which one." }
  ]
}
```

Find controls the way a user sees them: `role` plus `name`, `label`, `placeholder` or `text`. `css` exists only for a control with no visible name, and that is itself a finding for the UI owner. Add `nth` when two match.

| Action | Does | Clicks counted |
|---|---|---|
| `click` | clicks the control | 1 |
| `fill` + `value` | clicks into the field and types | 1 |
| `select` + `option` | opens the list and picks | 2 |
| `upload` + `files` | clicks the control, picks the files in the system dialog | 2 |
| `press` | one key, such as `Enter` or `Tab` | 0 |
| `wait`, `expect` | waits for, or requires, something on screen. `expect` missing ends the walk as not finished | 0 |
| `screen` (+ `main`) | saves where every control sits and a screenshot. `main` must show without scrolling | 0 |
| `doubt` | records a point of doubt | 0 |
| `goto` | types an address. Counted as a fail: a user would not know it | 0 |
| `think` | waits that many ms | 0 |

Playwright scrolls a control into view before it clicks. That scroll is counted, as a user would have to make it.

Carbon Bank walk (Carbon stack, after `node scripts/demo-reset.mjs <base> --tenant carbon`): `node walk.mjs paths/demo-carbon-*.json --base http://localhost:<port>`. It signs in as the Carbon recruiter, opens the Thu Duc branch-manager job (HCM position shown), reads the bands, adds one person and sends the updated masked link. Run it once per reset (it adds the 4th person). The Silico glob is `demo-[1-6]-*.json`, so the Carbon file is not run on a Silico stack.
