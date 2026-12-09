---
name: Pragmati, Celadon (default) with Ink, Ochre and Seal
description: A recruiting workspace with four switchable worlds on one system. Default is Celadon (owner, 9 Dec); Ink, Ochre and Seal stay selectable.
worlds:
  celadon: { rail: "#d5e1d6", canvas: "#e9efe8", surface: "#fcfdfb", ink: "#15202b", font: "Be Vietnam Pro + Inter figures", radius: "4/6/10", cells: "7x18 strip cells" }
  ink:   { rail: "#2b2358", canvas: "#f2f1f7", surface: "#ffffff", ink: "#1b1830", focus: "#6a4fe0", font: "Archivo Variable", radius: "4/6/10", cells: "11px squares" }
  ochre: { rail: "#e5a92f (top bar)", selected: "#1f4d3c", canvas: "#f5f4ef", ink: "#201d16", font: "Bricolage Grotesque (heads, figures) + Be Vietnam Pro (text)", radius: "6/10/16, pill buttons", cells: "12px dots" }
  seal:  { rail: "#ffffff + hairline", selected: "#c22f1c (the seal)", error: "#8e1c48 (wine)", ink: "#121212", font: "Archivo 78% width (heads) + Inter", radius: "2/3/4", cells: "4x18 ticks" }
type: { scale: "14 / 16 / 18 / 24 / 32 (ochre and seal 28 for h1)", body: "16px", floor: "14px" }
spacing: "4 8 12 16 24 32 (4 px base)"
controls: { button: "40px", small: "32px", icon: "36px", close: "36px (40 on phones)", nav-row: "42px" }
---

# Design system

Written 9 Dec 2026 on branch `overhaul` by the design lead, with the vendored Impeccable skill (`.claude/skills/impeccable/`) on its "launcher unavailable" path: no `concept-seed` roll, no detector, no finish-reviewer agent. Where the skill says "ask the user", the decision is taken here and logged. Values live in `web/src/styles.css` (the base tokens, Ink's values, at the top; the shared system at the end) and `web/src/worlds/*.css` (each remaps the base; Celadon is the default via `index.html`).

## Why the first pass was thrown away

"Celadon desk" (branch `impeccable`) re-skinned the old layout: pale grey-green rail, same placement, no responsive layout (390 px broke, the candidate panel covered the rail at 768 px), an 18 px close icon, a slogan on sign-in. Kept as evidence only. Kept from it: the must-have strip as an idea, the inline SVG icons, the tests' hooks. Thrown away: the celadon palette, the rail with switches stacked at its foot, the toast in the rail, the fixed 216 px shell, the sign-in slogan and pilot line.

## Direction contract

- THESIS: a recruiter's working day in a tool that shows evidence and leaves the call to the person. It refuses navy-sidebar-white-cards-one-blue and its dark-neon opposite.
- OWN-WORLD (Mực tím): the violet school ink every Vietnamese recruiter wrote with for twelve years, on white paper. Violet-ink rail; the current page is a paper tab cut into it; Archivo for words and figures (tabular); must-have cells as the small squares of an "ô li" exercise book.
- STORY: Huy opens his client, sees what needs him, opens a job, reads the squares down the list, opens a person, shortlists, sends a nameless shortlist.
- FIRST VIEWPORT (1366x768): rail 232 px (client, five pages, bell and account at the foot). Page header: title left, the one primary at the right end of the same row. Work area below; no top bar on desktop.
- FORM: standard web controls; the world lends colour, type, density and the cell shape only. seed: none (unavailable).
- FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance. (No raster ships. The finish review is phase 2.)

## The worlds

Switch: account menu > Look, the row under the client list on sign-in, or `?world=celadon|ink|ochre|seal`. Kept per browser. `styles.css` holds the base tokens (Ink's values); each world file remaps them, and `index.html` always sets `data-world` (default `celadon`).

0. **Celadon (Celadon desk), default since the owner's approval on 9 Dec.** Pale celadon rail, porcelain surface, cobalt-black ink, Be Vietnam Pro with Inter figures; tokens from `impeccable` at 7bd92af. It now runs on this branch's shell, placement, breakpoints and primitives.
1. **Ink (Mực tím).** Dark violet rail, white paper, Archivo. Standard density. Noticed across the room by the violet; calm for eight hours because the colour stays in the rail and the work sits on white.
2. **Ochre (Phố cổ).** The old quarter's ochre limewash and green shutters. The rail becomes an ochre top bar from 768 px up; the current page is a green shutter pill. Bricolage Grotesque headings and figures, Be Vietnam Pro text. Rounder (16 px panels, pill buttons), roomier rows; must-have cells are dots.
3. **Seal (Con dấu).** White paper, black type, one vermilion seal that marks the current page and nothing else; errors move to wine so red never means two things. Condensed Archivo headings, Inter text. Square corners, hairlines, tighter rows; must-have cells are tall ticks.

The owner chose Celadon as the default. Among the alternatives: Ochre is the warmest and most visible, but its yellow bar is the strongest field on screen all day. Seal scans fastest but is the quietest.
All four: the client's colour (`--brand`) fills the one primary; light and dark; Vietnamese complete (ặ ễ ữ ợ checked by render in Archivo, Bricolage, Be Vietnam Pro and Inter).

## Tokens

- Colour roles, set by every world: rail `--side-bg --rail-ink --rail-ink-2 --rail-hover --rail-line --rail-active-bg --rail-active-ink`; paper `--canvas --surface --ink --ink-2 --ink-3 --line --line-soft --line-strong --hover --well --head-bg`; client colour `--act --act-fill --act-ink --act-hover --act-soft --act-line` (from `--brand`, on `.branded`); `--focus`; bands `--strong* --good --partial* --low*`; `--error*`; `--tip-bg --scrim`.
- Type: `--font --font-head --font-fig --head-stretch --head-weight`; sizes `--fs-xs/--fs-s 14, --fs-m 16, --fs-l 18, --fs-xl 24, --fs-num 32`. Nothing under 14 px.
- Space: `--sp-1..6` = 4 8 12 16 24 32. Shape: `--r-s --r-m --r-l`. Sizes: `--ctl-h 40, --ctl-h-s 32, --row-h, --side 232, --side-mini 72, --bar-h 56, --page-max 1280 (1480 at 1920)`.
- Elevation: flat with hairlines; `--shadow-1` for resting cards, `--shadow-2` for anything that floats (menu, popover, drawer, dialog, toast).
- Signature: `--cell-w --cell-h --cell-r --cell-gap` shape the must-have cells (`.strip-cells i`).

## Placement rules (every screen)

1. **Primary action**: one per screen, at the right end of the page header row (`.head`), filled with `--act-fill`, 40 px, icon plus at most 3 words (and a number). In a dialog: footer, rightmost. In a drawer: the header's first action. On phones the header wraps and the primary sits under the title.
2. **Secondary actions**: ghost or outline buttons left of the primary in the same row (`.head-actions`); beyond three, a "More" menu (kebab) last before the primary. Row actions sit at the row's right end; the row's kebab is its last control.
3. **Close**: `ui/CloseButton.tsx` only. 36 px square (40 on phones), X drawn at 20 px, the last control in the top-right corner of its header, with `aria-label` and `title`. Escape closes the topmost layer. Every panel, dialog, drawer, preview and popover has exactly one.
4. **Drawer** (`.drawer`; the candidate panel is `.ql-over`): from the right; 640 px (760 at 1920); full width under 768. Header: title, actions, close. Content scrolls inside it.
5. **Dialog** (`Dialog` in `ui/kit.tsx`): centred, 520 px (wider with `.send-body` or `.wide-body`), title and close in one row, footer actions right with the primary last. Under 768 px a full-height sheet whose footer buttons fill the row. Never a dialog on a dialog.
6. **Toast** (`toast()`): top centre, 16 px from the top (on phones under the top bar, full width), never takes a click, 3.5 s, `role=status`, at most 8 words. At the top it never meets a sticky action bar, the phone tabs or a bottom button. Errors stay inline, not in toasts.
7. **Long forms** (new job, criteria, upload): the form's actions sit in one `.intake-bar` at the end of the form, sticky to the bottom while the form is taller than the window (above the phone tabs), note left, primary rightmost. No other sticky bottom bars.
8. **Menus** (`Menu`): from a kebab (`aria-haspopup="menu"`) the menu's right edge lines up with the button's right edge, below it or above when there is no room; from a right click, at the pointer. Never off-screen.
9. **Tabs** (`.tabs`, views of one thing): text with a 2 px underline in `--act`. **Seg** (`.seg`, a setting or filter): joined buttons, pressed is `--act-soft`. **Chips** (`.chip`): facts, never buttons. **Lists**: rows of 48 px or more, the whole row opens, its actions at the right. **Tables**: inside `.tablewrap`, which scrolls sideways itself; class `stack` on the table turns rows into blocks under 768 px. The page itself never scrolls sideways.

## Responsive rules

| width | rail | list and candidate | dialogs | tables |
|---|---|---|---|---|
| 390 (phone, under 768) | top bar (client, bell, account) and 5 bottom tabs | list full width; candidate full screen | full-height sheet | `stack` or own scroll |
| 768 (tablet) | 72 px icon rail, words as tooltips | drawer 640 over the list | centred | own scroll |
| 1024 (laptop) | full rail 232 | drawer over the list | centred | own scroll |
| 1366 (desktop) | full rail 232 | drawer; side by side is Owner 1's call | centred | full |
| 1920 (wide) | rail 256, page 1480 | drawer 760; side by side expected | centred | full |

Ochre turns the rail into a top bar from 768 up (icons only under 1024). At every width: no sideways page scroll; names, client names and job titles wrap and are never cut with an ellipsis; the primary is reachable without sideways scrolling.

## Ergonomics

Targets 32 px or more (40 for the primary, 44 on phones for nav and close). Focus: 2 px `--focus` ring with 2 px offset on every control (the rail uses `--rail-ink`). A "Skip to content" link. Text contrast 4.5:1 or better in every world and both themes. Nothing moves under the pointer: the toast takes no clicks, menus open at the pointer, hover never reflows. `prefers-reduced-motion` and `data-motion=off` stop all motion; motion is 150–250 ms ease-out and only shows state.

## Words

Written as a person who builds tools for recruiters. Labels over sentences; no slogans, taglines or staged two-sentence lines. Budgets: heading 3 words, button 3 words plus a number, hint 6, status 6 with the number first, toast 8; Vietnamese up to 1.5 times. Never cut a number the recruiter needs, the reason behind a fit band, error recovery, or the privacy facts on the send and guest screens.
Done on this branch: shell, sign-in ("Open a client"; slogan and pilot line gone), home ("Today", "Reading now", "Client answers"), settings lede ("Each change saves at once."). Screen owners rewrite their own keys.

## Primitives (see them all at `/system`, in every world: `node shots.mjs /system --worlds celadon,ink,ochre,seal --full`)

- `CloseButton` (`ui/CloseButton.tsx`): the one close; props `onClick`, `label`, `testId`.
- `Dialog` (`ui/kit.tsx`): title + close row, body, footer; `modal` hides the close and ignores Escape.
- Drawer: `<aside className="drawer" role="dialog">` is a column: `.drawer-head` stays fixed (title, actions, `CloseButton` last), `.drawer-body` scrolls; wire Escape. Each `.page` is a size container (`@container page`), so parts beside a docked drawer follow their own width.
- `Tabs` (`ui/kit.tsx`): `items {id,label,n?,testId?}`, `value`, `onChange`, `label`; arrow keys move.
- `.seg`: joined buttons for a setting or filter, `aria-pressed`.
- `.chip`: a fact. `BandChip`: the fit word with its dot. `.strip` + `.strip-cells i.<result>`: must-have cells, shaped by the world.
- `.panel` + `.panel-head` (h2 with a `.num` count, `.panel-link` at the right) + `.panel-empty`.
- List rows: `ul.rows > li` with `button.row-main` (b + `.hint`) and `.row-end` for the row's actions; wraps under 768.
- Tables: `.tablewrap > table.t` (`td.r` numbers, right aligned, tabular); add `stack` for phones.
- States: `Loading` (skeleton), `Empty` (icon, title, line, action; `icon` prop), `Failed` (alert icon, retry or back); `Show` picks one.
- `toast(text)`: top centre (full width under the top bar on phones), 8 words, no clicks.
- Numbers: wrap every count in `.num` (tabular in every world; Be Vietnam Pro has no tabular figures).
- Icons (`ui/Icon.tsx`): chevron-left/right/up/down, page-prev/next, zoom-in/out, copy, external, calendar, clock, check, x/close, kebab, more-h, filter, edit, trash, undo, alert, info, inbox, chart, grid, activity, coins, plus the earlier set.

## Ownership map (phase 2)

Rule: screen CSS goes in a `.css` file next to the screen and is imported by it. The design lead owns `web/src/styles.css`, `web/src/worlds/*`, `web/src/ui/*` (kit, Icon, CloseButton, prefs, Bell, brand, motion), `web/src/shell.tsx`, `web/index.html`, `web/src/main.tsx`, `DESIGN.md` and `tests/ux/shots.mjs`. Owners list what they need from these in their reports. In i18n files each owner edits only the key prefixes listed below.

- **Owner 1, results.** Files: `screens/JobPage.tsx`, `screens/job/*` except `CriteriaReview.tsx`, `screens/Jobs.tsx`, `screens/Library.tsx`, `screens/library/*`; new CSS `screens/job/job.css`, `screens/jobs.css`, `screens/library/library.css`. Keys: `scr.* ql.* job.* jobs.* lib.* cv.* pv.* fit.* ct.*` and the `pageview.*` files. Deliver: a job list whose names wrap at 768 (cut today); the candidate drawer side by side at 1366 and up and full screen on phones; the CV page preview as a real reader (page at the drawer's width, page count, zoom, one close); the jobs table as `stack` rows on phones; the CVs page at all widths. Known: `shots.mjs` could not open a candidate at 390 (the row click times out).
- **Owner 2, intake.** Files: `screens/NewJob.tsx`, `screens/job/CriteriaReview.tsx`, `screens/Upload.tsx`, `screens/upload/*`, `screens/RunPage.tsx`, `screens/Runs.tsx`; `ui/Progress.tsx` and `ui/progress.css` (shared reading line: editable by Owner 2, tell the lead). New CSS `screens/newjob.css`, `screens/run.css`. Keys: `nj.* crit.* up.* imp.* run.* runs.* prog.* steps.*`. Deliver: new job, criteria, upload, import, progress and the per-file page at all five widths, one primary each, words in budget.
- **Owner 3, sharing.** Files: `screens/share/*` except `NeedsYou.tsx` and `NeedLine.tsx` (home, the lead's), `screens/guest/*`; new CSS `screens/share/share.css`, `screens/guest/guest.css` (move rules out of the `styles.css` section "sharing a shortlist" as you restyle them, and say which). Keys: `sh.* sl.* send.* sent.* lk.* links.* g.* guest.*`. Deliver: shortlist bar, send dialog (on `Dialog`), sent state, shortlists page, link page, guest page at all widths. The guest page shows no email, phone or `@`, and no name on an anonymous link.
- **Design lead.** Shell, sign-in, home (`screens/Home.tsx`, `share/NeedsYou.tsx`, `share/NeedLine.tsx`), settings (`screens/Settings.tsx`, `screens/settings/*`), admin pages (`screens/admin/*`, Cost, AiCheck, AiCalls, Activity, modules), shared components, worlds, merges and the final polish.

## Log

- Fonts added: `@fontsource-variable/archivo` and `@fontsource-variable/bricolage-grotesque`; both ship `vietnamese` subset files (checked in `node_modules`, and by render).
- Test hooks changed: `data-testid="client-card"` (sign-in card), `cv-row` (list row button), `account` (account button), `dialog-close` (Dialog's close); `world-switch` is now a group of buttons (was a select). `ql-close` kept. `tests/ux/screens.json`: sign-in tier 1 is "Open a client" (pilot line removed); home's optional line also matches "Reading now". `tests/story/s18.ts`: "Client answers". `.agents/ux/sign-in.md` tier 1 updated.
- Phase 2 (9 Dec): Celadon added as a world and made the default. Bricolage Grotesque has true tabular figures with `tnum` (measured 96/96 px for 1111/0000), so `.num` turns it on; Be Vietnam Pro has none. Home rebuilt: needs, open jobs (fit bar, CVs, picked), reading now, client answers (sent shortlists), numbers; three columns from 1600, two from 1024, one below. Home's ledger label is "Answers to confirm" (`tests/story/s18.ts` follows). Admin pages checked at token level only (no redesign).
- Open: the bell list's place on the tablet rail; admin tables keep their own sideways scroll on phones.
