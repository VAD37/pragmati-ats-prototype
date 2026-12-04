# Working checks: UI owner

Guidelines drafted by agents. They are not rules and they are expected to shift. This role rewrites them when the goals, the project or the data room change (`../GUIDE.md`, section 3).

Last reviewed: round 002, after the first build of slice A in fake mode. Result per check: `../runs/002-skeleton-and-slice-a/ui-report.md`.

**How (owner, 4 Dec).** Build and restyle every screen with the `frontend-design` skill (`frontend-design:frontend-design`), as the user type in the user tester's persona question. That is the whole measure of look and feel. Check 10 is the gate.

## Checks

| # | Check | How it is measured | From |
|---|---|---|---|
| 1 | Every screen works at 1366 by 768 in Chrome with no sideways scroll | Automated screenshot run | data room 3.2 (bank thin clients) |
| 2 | Text contrast is 4.5 to 1 or better. No text smaller than 12 px | Automated accessibility scan. Serious issues: 0 | data room 3.3, section 3.1 |
| 3 | Every task can be done with the keyboard alone, and focus is always visible | Automated run of each main task without a mouse | owner (usable by most people) |
| 4 | Every screen has four states: loading, empty, error, done | Count screens missing a state. Target 0 | general |
| 5 | Each main task stays on one tab, with no pop-up on top of a pop-up. A guest link opens with no sign-in | Scripted walk of each task | data room 3.2 |
| 6 | Click count per main task is recorded and never goes up between rounds | Scripted walk, compared with last round | general |
| 7 | Long lists show at most 50 rows at a time. A page refreshes on a timer only while something on it is running or drafting, never more often than every 3 seconds, not while the tab is hidden, and with `X-Background: 1` | Count rows on the page, watch network calls | data room 3.3, section 3.1; api.md section 1 (round 002) |
| 8 | One set of colours, fonts and spacing is used on every screen. The fonts and band colours are the data room's | Scan the styles. Values outside the set: 0 | data room 3.3, sections 3.1 and 4.1 |
| 9 | All screen text passes the reviewer's plain-words checks, in English and Vietnamese, with no cut-off text | Reviewer report. Fails: 0 | owner, data room 3.3 |
| 10 | Each screen has one main action and shows only what the user needs for it. AI text is one line per item, and more opens on request | Reviewer checks 9 to 11 and user tester check 10. Fails: 0 | owner, 4 Dec |

## Watch for

- Internal names leaking onto the screen (codes, table names, status numbers).
- AI results worded as certain. The data room bans "AI recommends hiring" and "98% Perfect Fit".
- A spinner with no progress and no way out.
- Screens built before the API contract exists.
- The contract and the fixtures change under you mid-round. Re-read `api.md` (git diff) before the report; rebuild `src/fake/data.json` after the fixtures change.
- A disabled menu item makes a Playwright click wait 30 seconds. Pick rows whose action is allowed.
- `node -e` in Git Bash mangles JS backticks and `${}`. Edit files instead.
- Look at every screenshot before calling a screen done. The run catches overflow, not a confusing line.
- Glyphs inside the result circles are 9 to 11 px. They are icons with a text label beside them; keep it that way.
