Agent draft.

# UI style note

Written by the UI owner, round 002 wave 2, from the owner's feedback of 4 Dec (`docs/feedbacks.md`; `DONE@d995f05` defaults 60, 61, 65, 66, 68). Code: `web/src/styles.css`, `web/src/ui/brand.tsx`, `web/src/ui/motion.tsx`.

## Where am I: the client's look

The client's accent colour and logo come from the session (`client.accent`, `client.logo`; the client's `brand` settings row). No screen branches on a client.
The accent is set once as `--brand` on a `.branded` wrapper; the action colour, its hover and soft tints, the sidebar and a 4 px line on top of every page are mixed from it.

Logos are made-up SVG files, `web/public/brands/<logo key>.svg`. No real brand is drawn.
With no logo key, a tile with the client's first letter in its accent colour stands in.

## Reading

Body text 16 px, nothing a user must read under 14 px (`--fs-xs` and `--fs-s` are both 14 px). Measured per screen by `.agents/local/ui2/shots2.mjs`.
Text contrast 4.5:1 or better on every surface, the result marks included (the ✓ on its green fill is 5.5:1, `--strong-fill`); hints are #4f5b67 (6.6:1 on white). Glyphs inside the marks are 14 px.

## Motion

Each pattern below explains a change and never blocks a click. One-shot changes last 150 to 400 ms. Three ambient loops run longer, only while something runs or loads: the running-stage stripes (900 ms), the running dot pulse (1.6 s) and the loading shimmer (1.4 s).
All of it is off when the browser asks for reduced motion (one rule at the end of `styles.css`, and `reduced()` in the hooks).

Ideas are taken from Hyperplexed's public demos. No code is copied from them.

**Pointer glow.** Cards in a `GlowGroup` get a soft light, and a lit rim, that follow the pointer, in the client's colour.
One pointer listener per group writes `--mx` and `--my`; CSS draws two radial gradients. Used on the sign-in cards, the Home numbers, templates, the client's job references and Settings.

**Staggered arrival.** Items of a list with class `stagger` rise 8 px and fade in, 24 ms apart, 280 ms each, ten steps at most.
Only items that are new to the list move, so a filter shows which rows arrived. Used on jobs, CV rows, criteria, the Home list and templates.

**Numbers that tick up.** `<Num value>` counts from its last value to the new one in 400 ms with an ease-out.
It shows a change in a count: the Home numbers, the fit strip on a job, the stage counts of a run.

**Row that flashes, chip that flips.** After a move or a decision, the CV row flashes the client's tint once (400 ms) and the changed chip flips in (300 ms).
`useChanged(value)` is true for 600 ms after the value changes, never on first render.

**A run that feels alive.** The running stage is marked, its bar is striped and the stripes move; the bars grow to their new width in 400 ms; the running dot pulses.
The motion stops the moment the run ends, so a still bar means nothing is moving.

**A sign-in with character.** Two large client cards on a dotted canvas, each with its logo, a large faded copy of the logo that turns on hover, a bar that fills, and the pointer glow.
They arrive 70 ms apart. One click opens the client as its one recruiter (`DONE@d995f05` 60); nothing else on the page is about people.

**Steps of a new job.** Make the job, confirm criteria, upload CVs, see who fits: a strip of four steps; the current one pops in.
Under it, one line says what happens next. A new job is marked "New" in the jobs list for the rest of the tab.

**Small answers.** Buttons press down 1 px; menus and dialogs scale in from 98% (160 to 220 ms); toasts slide up; the active menu item grows its marker.
Page content rises in once (260 ms) on each page change.

## Words

Units are named with the client's own word for their kind, sent as `unit.kind_label` and `unit.kind_label_plural` (for example branch, department, client pod). Without it the screen shows the kind as sent. The front end holds no word list. Never "team".
A unit line reads "2 branches and 4 departments" or the unit's own name.

## Light and dark (round 002 wave 4, `DONE@d995f05` 78)

A switch in the header: Light or Dark, kept in this browser (`theme`); with no choice yet, the system setting decides.
The client's colour stays the accent in both. Dark mixes it with white for links and marks (`--act`, `--act-ink`) and keeps the plain colour under white text (`--act-fill`), so both reach 4.5:1.
Every colour is a token at the top of `styles.css`; the dark set is one block at the end. A new surface gets a token, not a hex.

## Two languages (round 002 wave 4, `DONE@d995f05` 77)

VI and EN in the header, kept in this browser (`lang`). Every word on a translated screen comes from `web/src/i18n/en.ts` or `vi.ts`, by key; the type check fails when a key is missing in either.
Data from the server is shown as sent. Vietnamese is plain recruiter wording: "CV", "AI" and "shortlist" stay as recruiters say them; a tag is "nhãn"; must-have and nice-to-have are "bắt buộc" and "cộng điểm".
Each dictionary is its own script chunk (about 13 KB), so neither counts against the main script.

## Reading a CV, finding a tag, two people with one name

A CV is read in the page from the text the server read (`GET /api/cvs/{id}/text`), page by page, with the quoted lines marked. There is no download and no file link (`DONE@d995f05` 80).
A tag is picked by typing: the box lists at most 8 matches, names that start with the letters first, accents ignored, and offers "Make the tag" for new text (`DONE@d995f05` 72).
When two listed people share a name, each gets a second line in amber with what differs (title, years, source) and a short reference from the CV id (`DONE@d995f05` 74).

## Round 003 additions (wire-3)

- Durations in the Numbers panel: a measured or projected time shows in the unit that fits its size (seconds under a minute, minutes under an hour, hours under a day, else days). The stored value and the formula text are as the server sent them.
- AI cost: the cost page and Operations show the same two figures under the same two names ("Spent by this client", "Spent outside the product (tests and checks)").
- While a run goes and the AI is not answering (Operations says its part is down) or some of the run's calls failed, one plain line shows on the run page, on the job page beside the live run, and in the Note cell of each file still waiting (`ui/aiTrouble.ts`). It clears when the run ends.
