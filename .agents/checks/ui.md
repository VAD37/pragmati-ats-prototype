# Working checks: UI owner

Guidelines drafted by agents. They are not rules and they are expected to shift. This role rewrites them when the goals, the project or the data room change (`../GUIDE.md`, section 3).

Last reviewed: round 0, at setup. Not yet tested against the real work.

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
| 7 | Long lists show at most 50 rows at a time, and the page does not poll in a loop | Count rows on the page, watch network calls | data room 3.3, section 3.1 |
| 8 | One set of colours, fonts and spacing is used on every screen. The fonts and band colours are the data room's | Scan the styles. Values outside the set: 0 | data room 3.3, sections 3.1 and 4.1 |
| 9 | All screen text passes the reviewer's plain-words checks, in English and Vietnamese, with no cut-off text | Reviewer report. Fails: 0 | owner, data room 3.3 |
| 10 | Each screen has one main action and shows only what the user needs for it. AI text is one line per item, and more opens on request | Reviewer checks 9 to 11 and user tester check 10. Fails: 0 | owner, 4 Dec |

## Watch for

- Internal names leaking onto the screen (codes, table names, status numbers).
- AI results worded as certain. The data room bans "AI recommends hiring" and "98% Perfect Fit".
- A spinner with no progress and no way out.
- Screens built before the API contract exists.
