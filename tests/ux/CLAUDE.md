# tests/ux/ index

Headless Chromium walks for the user tester (`.agents/roles/user-tester.md`, checks in `.agents/checks/user-tester.md`). Playwright drives the page over CDP, so clicks are real input events at 1366 by 768, zoom 100%.

- [walk.mjs](walk.mjs): runs one or more path files and prints each user tester check as pass, FAIL or n/a. Exit 0 all pass, 1 a check failed, 2 a walk did not finish.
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
