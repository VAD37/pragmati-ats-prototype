---
name: Pragmati, Celadon desk
description: A calm recruiting workspace in celadon, porcelain and cobalt ink, where every candidate's fit reads as a strip of evidence.
colors:
  rail-celadon: "#d5e1d6"
  ground: "#e9efe8"
  porcelain: "#fcfdfb"
  ink: "#15202b"
  ink-2: "#435059"
  ink-3: "#55616a"
  line: "#d9e0d8"
  line-soft: "#e8ede7"
  line-strong: "#bac6bc"
  rail-ink: "#1d2c25"
  rail-ink-2: "#3c4d44"
  action: "color-mix(in srgb, var(--brand) 78%, #14202e)"
  jade: "#1f7a57"
  jade-pale: "#7db89a"
  clay: "#b86a12"
  slate: "#7b8790"
  fired-clay-error: "#c2412d"
typography:
  voice:
    fontFamily: "Be Vietnam Pro, Inter, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.5
  heading:
    fontFamily: "Be Vietnam Pro, Inter, system-ui, sans-serif"
    fontSize: "26px"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "-0.018em"
  label:
    fontFamily: "Be Vietnam Pro, Inter, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 500
  figures:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "18px"
    fontWeight: 600
    letterSpacing: "-0.01em"
rounded:
  s: "4px"
  m: "6px"
  l: "10px"
spacing:
  "1": "4px"
  "2": "8px"
  "3": "12px"
  "4": "16px"
  "5": "24px"
  "6": "32px"
components:
  button-primary:
    backgroundColor: "{colors.action}"
    textColor: "#ffffff"
    rounded: "{rounded.m}"
    height: "40px"
    padding: "0 16px"
  button:
    backgroundColor: "{colors.porcelain}"
    textColor: "{colors.ink}"
    rounded: "{rounded.m}"
    height: "40px"
  button-small:
    height: "32px"
  button-icon:
    size: "36px"
  nav-item-active:
    backgroundColor: "{colors.porcelain}"
    textColor: "{colors.ink}"
    rounded: "{rounded.m}"
    height: "38px"
---

# Design: Celadon desk

Written 9 Dec 2026 on branch `impeccable` with the vendored Impeccable skill (`.claude/skills/impeccable/`). The skill's launcher is not installed, so `concept-seed` (the direction roll), the detector and the finish-reviewer agent did not run; every decision below was taken by the agent and logged here, as the owner asked ("agents decide and log"). Source of truth for values: `web/src/styles.css` (top of file).

## Direction contract

- **THESIS:** A recruiter's desk that shows evidence, not verdicts. It refuses the category default (navy sidebar, white cards, one blue accent, coloured pills everywhere).
- **OWN-WORLD:** Vietnamese ceramics, Chu Dau and Bat Trang: a pale celadon glaze for the rail and the sign-in panel, porcelain for the work surface, cobalt-black for ink, jade and clay for the fit bands, fired clay for errors. Be Vietnam Pro for every word (a Vietnamese-made face that handles ặ, ễ, ữ, ợ), Inter only for figures in tabular form. Square-ish radii (6 px), hairline rules, one soft shadow for things that float.
- **STORY:** Huy opens his client, sees what needs him, opens the job and reads the list by its left edge: a strip of must-have cells per candidate. He opens the strongest, reads the CV lines, stars the person, emails them, sends a nameless shortlist.
- **FIRST VIEWPORT (job page, 1366×768):** celadon rail left (216 px: client name on up to two lines, five icons with words, then the bell, theme and language, the user). Work area: back link, job title with a pencil, three header actions (Filter, Job criteria, Upload CVs). The shortlist bar with the count in large figures and the one primary. The fit filter as numbers with band dots. Then the ranked list: must-have strip and its count, name and title, the why-line, fit word, star to shortlist, a kebab.
- **FORM:** standard web controls (buttons, segmented filter, list rows, a side panel, a dialog); the world lends type, palette, density and one signature move. seed: none (unavailable) — the skill's launcher is not installed on purpose, so the direction roll could not run; the owner's brief ("minimalist, modern, a single theme … ergonomic … pleasant") and the coordinator's "taste" note pinned the frame.
- **SIGNATURE:** the must-have strip (`web/src/screens/job/MustStrip.tsx`). One cell per must-have in the job's order: full jade = met, half clay = short, empty with a clay rim = not found, grey rim = not checked; the count beside it in tabular figures ("6/7"). It leads every list row and heads the candidate panel, so the recruiter reads the pattern of evidence down the list before any word, and no cell is a verdict.
- **FINISH:** unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance. (No raster ships; the finish review ran as a fresh critique sub-agent, not the skill's own reviewer agent, which is not vendored.)

### Worlds considered and rejected
- Lacquer and rice paper (sơn mài): cinnabar, black lacquer, gold on warm paper. Rejected: lands on the "warm cream + red accent" AI default, and black lacquer is too heavy for eight hours.
- Swiss railway timetable: strict grid, one red, tabular everything. Rejected: a costume of a schedule for a list that is about people, and red reads as error next to the fit bands.

## Overview

Operate surface. Calm for a full day, dense enough for 50 rows, readable on a 1366×768 thin client. The world shows in four things only: the celadon rail, the porcelain surface, the Vietnamese-made type with figures set apart, and the must-have strip. Controls stay the standard ones.

## Colors

- Restrained strategy with a committed shell: celadon owns the rail and the sign-in panel; porcelain owns the work.
- The action colour is the client's `--brand`, fired 22 % into the ink (`--act-fill`). Every client keeps its hue, all sit in one world. On the sign-in screen each client's button uses its own pure colour.
- Fit bands: jade (strong), pale jade (good), clay (partial), slate (low). Always a dot or a cell plus a word, never colour alone.
- Errors use fired clay, not signal red.
- Contrast: body ink 15:1, secondary 8:1, hints 6:1 on porcelain; all text 4.5:1 or better (checked by `tests/ux/screen-check.mjs` U7).
- Dark theme kept (owner's switch): a night version of the same glaze (green-black ground, same action colour).

## Typography

- Be Vietnam Pro 400/500/600 for every word. Inter 500/600 only for figures (`.num`, `.fig`, the band filter, the shortlist count, the strip count, the Home numbers) with `tnum`: Be Vietnam Pro has no tabular figures (measured: "1111" 64 px vs "0000" 109 px at 40 px).
- Scale 14 / 16 / 18 / 26 / 30 px. Body 16 px, nothing under 14 px (owner, 4 Dec).
- Headings 600 with slight negative tracking; labels 500 in ink-2; hints 14 px ink-3.
- Wish not acted on: a second face with Vietnamese and tabular figures in one (for example Archivo) would remove the two-family split for numbers. Not added: no new package was needed to reach the look.

## Layout

- Shell: celadon rail 216 px, no top bar (bell, theme and language in one row at the foot of the rail). The page starts at the top of the work area: about 50 px more list at 768 px high.
- Page padding 20/28 px; max width 1240 px (wide pages unbounded).
- Upload: drop area left, import sources right as one button each (mark + name + count).
- Candidate panel: a 560 px porcelain sheet from the right over the list; the list stays usable on its left.

## Elevation & Depth

- Flat by default: hairline rules (`--line`, `--line-soft`).
- One soft shadow (`--shadow-2`) for things that float: menus, the bell list, hovered client rows, the candidate sheet, dialogs.
- Active nav item: a porcelain chip with a hairline rim on the celadon rail.

## Shapes

- Radii 4 / 6 / 10 px. Pills only for the fit word and decisions (12 px). Strip cells 2 px.
- No one-sided accent bars, no gradients except the half-filled strip cell.

## Components

- Buttons: 40 px (primary always 40), 32 px small, 36 px square for icon-only (always with `aria-label` and `title`). Icons: `web/src/ui/Icon.tsx`, 24-grid line icons, 1.75 stroke, round caps; LinkedIn is the one filled brand mark.
- Result marks in the candidate panel and guest page are drawn (check, dash, wave, cross, question), not glyphs.
- Shortlist: a star button with the word ("Shortlist" / "Shortlisted"); filled star when on.
- Row actions: a kebab icon button.
- Steps: four numbered dots joined by a rule; done = jade dot with a drawn check.
- Toast: ink pill in the rail's empty middle, above the bell row, with a jade dot; 200 ms rise.
- Focus: 2 px action-colour ring, 2 px offset, on every control.

## Motion

- State only, 150–250 ms, ease-out. No page entrance, no staggered lists, no pointer glow (all removed). Kept: toast, menu, dialog, the candidate sheet sliding 16 px, a row flash after a change, the reading stripes on a running bar.
- `prefers-reduced-motion` and the low-hardware mode (`data-motion=off`) switch all of it off.

## Do's and Don'ts

- Do lead a row or a status line with its number.
- Do give every icon-only control a name.
- Don't add a kicker above a heading, a coloured side bar on a box, or a second accent colour.
- Don't show the fit as a verdict on the guest page; the strip never goes there.
- Don't use emoji or Unicode glyphs as icons.

## Review log (9 Dec 2026)

- Critique (skill `critique`, Assessment A as a fresh sub-agent each time; Assessment B, the detector, could not run because the launcher is not installed): before **23/40**, after the first build **23/40**. The second review still called the shell category-like and asked for "an ink-dark rail"; declined, because a dark rail is the navy-sidebar look this redesign replaced. Acted on instead: deeper celadon ground and rail for surface contrast, a 26 px title, 20 px band figures, the row why-line cut to what is short (the strip already says "n of m"), and a reading-state empty list ("CVs show up here when each one is read") in place of "No CVs match these filters".
- Toast (coordinator, 9 Dec): moved into the empty middle of the rail, above the bell and language row. In the work area it covered the back link (top-left), the candidate sheet's close and menu (top-right) or list rows (bottom); in the rail it covers no control and no content row.
- Nothing that says where the user is or who they look at truncates at 1366 px: the client name wraps to two lines (the bell moved down to the theme and language row), the user's role wraps, and the candidate sheet's subtitle has its own line under the name.
- Left open (product or data, not this branch's look): the 16-year demo criterion that makes 47 of 49 Low fit, "[EMPLOYER]" and Vietnamese quotes on the guest page, two answer-by dates, keyboard triage (j/k, s), bulk shortlist, "Create job" enabled before a choice, an undo for deleting a criterion.
