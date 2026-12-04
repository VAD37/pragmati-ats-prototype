# Working checks: UI owner

Guidelines drafted by agents. They are not rules and they are expected to shift. This role rewrites them when the goals, the project or the data room change (`../GUIDE.md`, section 3).

Last reviewed: round 002 wave 4 (4 Dec). Result per check: `../runs/002-skeleton-and-slice-a/ui3-report.md`.

**How (owner, 4 Dec).** Build and restyle every screen with the `frontend-design` skill (`frontend-design:frontend-design`), as the user type in the user tester's persona question. That is the whole measure of look and feel. Check 10 is the gate.

## Checks

| # | Check | How it is measured | From |
|---|---|---|---|
| 1 | Every screen works at 1366 by 768 in Chrome with no sideways scroll | Automated screenshot run | data room 3.2 (bank thin clients) |
| 2 | Text contrast is 4.5 to 1 or better in light and dark, result marks included, no grey on grey. Body text 16 px; nothing a user must read under 14 px | Per-screen measure in the screenshot run (`.agents/local/ui3/shots3.mjs`): smallest font and lowest contrast, both themes | data room 3.3, section 3.1; owner, `docs/feedbacks.md` 4 Dec (`DONE.md` 61) |
| 3 | Every task can be done with the keyboard alone, and focus is always visible | Automated run of each main task without a mouse | owner (usable by most people) |
| 4 | Every screen has four states: loading, empty, error, done | Count screens missing a state. Target 0 | general |
| 5 | Each main task stays on one tab, with no pop-up on top of a pop-up. A guest link opens with no sign-in | Scripted walk of each task | data room 3.2 |
| 6 | Click count per main task is recorded and never goes up between rounds | Scripted walk, compared with last round | general |
| 7 | Long lists show at most 50 rows at a time. A page refreshes on a timer only while something on it is running or drafting, never more often than every 3 seconds, not while the tab is hidden, and with `X-Background: 1` | Count rows on the page, watch network calls | data room 3.3, section 3.1; api.md section 1 (round 002) |
| 8 | One set of colours, fonts and spacing is used on every screen. The fonts and band colours are the data room's. Two themes, light and dark, from a header switch kept in the browser; the client's colour is the accent in both (`DONE.md` 78) | Scan the styles. Values outside the set: 0 | data room 3.3, sections 3.1 and 4.1 |
| 9 | All screen text passes the reviewer's plain-words checks, in English and Vietnamese, with no cut-off text. Every word on a translated screen comes from `web/src/i18n/en.ts` or `vi.ts`; data is shown as sent | Reviewer report; the screenshot run counts text cut with no ellipsis. Fails: 0 | owner, data room 3.3; `DONE.md` 77 |
| 10 | Each screen has one main action and shows only what the user needs for it. AI text is one line per item, and more opens on request. A CV is read in the page; no screen offers its file for download (`DONE.md` 80) | Reviewer checks 9 to 11 and user tester check 10. Fails: 0 | owner, 4 Dec |
| 11 | Every screen shows which client it is in: the made-up logo, the client's name and its accent colour, all from session data. No client name or code in a condition in `web/src` outside `fake/`. No page or action hidden by user type | `grep -rniE "carbon\|silico\|ten_" web/src --exclude-dir=fake`: 0 hits. Screenshots of both clients | owner, `docs/feedbacks.md` 4 Dec (`DONE.md` 61, 68); `.agents/platform-core.md` |
| 12 | Motion explains a change and never blocks a click. One-shot changes last 150 to 400 ms; three ambient loops run longer while something is running or loading (running-stage stripes 900 ms, running dot pulse 1.6 s, loading shimmer 1.4 s). All of it is off under reduced motion. CSS and small hooks only; script under 300 KB | Build size; the screenshot run with reduced motion; patterns in `.agents/docs/ui-style.md` | owner, `docs/feedbacks.md` 4 Dec (`DONE.md` 65) |
| 13 | Units are named with the client's word for their kind (`unit.kind_label`, from data; no word list in `web/src`). Never "team" | `grep -rni "team" web/src --exclude-dir=fake`: 0 hits in screen text | owner, `docs/feedbacks.md` 4 Dec |

## Watch for

- Internal names leaking onto the screen (codes, table names, status numbers).
- AI results worded as certain. The data room bans "AI recommends hiring" and "98% Perfect Fit".
- A spinner with no progress and no way out.
- Screens built before the API contract exists.
- The contract and the fixtures change under you mid-round. Re-read `api.md` (git diff) before the report; rebuild `src/fake/data.json` after the fixtures change.
- A disabled menu item makes a Playwright click wait 30 seconds. Pick rows whose action is allowed.
- `node -e` in Git Bash mangles JS backticks and `${}`. Edit files instead.
- Look at every screenshot before calling a screen done. The run catches overflow, not a confusing line.
- Glyphs inside the result circles are 14 px on a fill that holds 4.5:1 (gate 2 measured the old green at 3.77:1).
- A Playwright click on a row that is still rising in (the stagger) can scroll the page, and a scroll closes the actions menu. Open it with `dispatchEvent('click')` in scripts.
