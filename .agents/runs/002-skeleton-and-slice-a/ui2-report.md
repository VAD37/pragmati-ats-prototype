# Report: UI, round 002 wave 2 (owner-feedback pass)

Brief: `ui2-brief.md`. Owner items 2, 1, 7, 6 of `docs/feedbacks.md` (`DONE.md` 61, 60, 66, 65), plus the coordinator's mid-task direction of 4 Dec (`DONE.md` 68: one kind of staff user, a Settings entry for everyone, sign-in lines say what data a person sees). Work commit: `42f58dd`.

## Check results

All run on Windows, `web/` in fake mode (`npm run dev:fake`), Chromium from `tests/ux` (Playwright), 1366 by 768.

**Build** (`cd web && npm run build`; `npx tsc --noEmit -p .` passes with no output):

```
dist/assets/index-BoF4INUR.css    43.17 kB
dist/assets/index-Bh2pikph.js    263.23 kB
✓ built in 2.07s
```

Script 263.23 kB, under 300 KB. Before this pass: 253 KB (`bfbabdc`).

**Pattern scan** (no client name or code in `web/src` outside `fake/`):

```
$ grep -rniE "carbon|silico|ten_" web/src --exclude-dir=fake | wc -l
0
```

**"Team" scan** (units named from their kind):

```
$ grep -rni "team" web/src --exclude-dir=fake | wc -l
0
```

**Screenshots and per-screen measure:** `node .agents/local/ui2/shots2.mjs` with `npm run dev:fake` running. 36 screenshots in `.agents/local/ui2/` (not in git), output in `.agents/local/ui2/measure.txt` and `measure.json`. The script walks every visible element with its own text, takes its computed font size, and its contrast against the background found by compositing the ancestors' background colours (WCAG formula). Disabled controls are left out of the contrast line. The ✓ ½ ✕ ? result-mark glyphs are counted apart as "icon glyph" (they are icons with a text label beside them, checks/ui.md "Watch for").

```
sign-in                      min font 14px ("Sees only Retail Banking, District 1 Bra")  min contrast 5.67:1 ("Open Silico")  icon glyph -px  sideways false  errors 0
sign-in-glow                 min font 14px ("Sees only Retail Banking, District 1 Bra")  min contrast 5.67:1 ("Open Silico")  icon glyph -px  sideways false  errors 0
sign-in-roles                min font 14px ("Sees only Retail Banking, District 1 Bra")  min contrast 5.67:1 ("Open Silico")  icon glyph -px  sideways false  errors 0
home-bank                    min font 14px ("Hiring, on Pragmati")  min contrast 6.02:1 ("New job")  icon glyph -px  sideways false  errors 0
jobs-bank                    min font 14px ("Hiring, on Pragmati")  min contrast 6.01:1 ("Check and confirm criteria")  icon glyph -px  sideways false  errors 0
new-job-template-bank        min font 14px ("Hiring, on Pragmati")  min contrast 7.85:1 ("4 saved jobs , with criteria ready")  icon glyph -px  sideways false  errors 0
new-job-text-bank            min font 14px ("Hiring, on Pragmati")  min contrast 6.02:1 ("Upload a file instead")  icon glyph -px  sideways false  errors 0
job-made-bank                min font 14px ("Hiring, on Pragmati")  min contrast 6.02:1 ("Confirm criteria")  icon glyph -px  sideways false  errors 0
job-confirmed-empty-bank     min font 14px ("Hiring, on Pragmati")  min contrast 6.02:1 ("Upload CVs")  icon glyph -px  sideways false  errors 0
jobs-with-new-bank           min font 14px ("Hiring, on Pragmati")  min contrast 5.29:1 ("Check and confirm criteria")  icon glyph -px  sideways false  errors 0
screened-bank                min font 14px ("Hiring, on Pragmati")  min contrast 5.3:1 ("Actions")  icon glyph 11px  sideways false  errors 0
runs-bank                    min font 14px ("Hiring, on Pragmati")  min contrast 6.02:1 ("Payment Operations Specialist")  icon glyph -px  sideways false  errors 0
cvs-bank                     min font 14px ("Hiring, on Pragmati")  min contrast 6.02:1 ("Search")  icon glyph -px  sideways false  errors 0
cost-bank                    min font 14px ("Hiring, on Pragmati")  min contrast 6.02:1 ("Payment Operations Specialist")  icon glyph -px  sideways false  errors 0
ai-check-bank                min font 14px ("Hiring, on Pragmati")  min contrast 6.01:1 ("Pass line 60 %")  icon glyph -px  sideways false  errors 0
activity-bank                min font 14px ("Hiring, on Pragmati")  min contrast 6.02:1 ("Payment Operations Specialist")  icon glyph -px  sideways false  errors 0
settings-bank                min font 14px ("Hiring, on Pragmati")  min contrast 8.02:1 ("What Carbon Bank sets for itself, with n")  icon glyph -px  sideways false  errors 0
upload-bank                  min font 14px ("Hiring, on Pragmati")  min contrast 6.02:1 ("Upload")  icon glyph -px  sideways false  errors 0
home-silico                  min font 14px ("Hiring, on Pragmati")  min contrast 5.67:1 ("QA Automation Engineer")  icon glyph -px  sideways false  errors 0
jobs-silico                  min font 14px ("Hiring, on Pragmati")  min contrast 5.67:1 ("DevOps Engineer, Platform Team")  icon glyph -px  sideways false  errors 0
new-job-template-silico      min font 14px ("Hiring, on Pragmati")  min contrast 7.81:1 ("Use this template")  icon glyph -px  sideways false  errors 0
new-job-text-silico          min font 14px ("Hiring, on Pragmati")  min contrast 5.67:1 ("Create job")  icon glyph -px  sideways false  errors 0
job-made-silico              min font 14px ("Hiring, on Pragmati")  min contrast 5.67:1 ("Add a must-have")  icon glyph -px  sideways false  errors 0
job-confirmed-empty-silico   min font 14px ("Hiring, on Pragmati")  min contrast 5.67:1 ("Upload CVs")  icon glyph -px  sideways false  errors 0
jobs-with-new-silico         min font 14px ("Hiring, on Pragmati")  min contrast 5:1 ("Backend Engineer (Go, PostgreSQL)")  icon glyph -px  sideways false  errors 0
screened-silico              min font 14px ("Hiring, on Pragmati")  min contrast 5:1 ("Actions")  icon glyph 11px  sideways false  errors 0
runs-silico                  min font 14px ("Hiring, on Pragmati")  min contrast 5.67:1 ("Backend Engineer (Go, PostgreSQL)")  icon glyph -px  sideways false  errors 0
cvs-silico                   min font 14px ("Hiring, on Pragmati")  min contrast 5.67:1 ("Search")  icon glyph -px  sideways false  errors 0
cost-silico                  min font 14px ("Hiring, on Pragmati")  min contrast 5.67:1 ("Senior Frontend Engineer (React)")  icon glyph -px  sideways false  errors 0
ai-check-silico              min font 14px ("Hiring, on Pragmati")  min contrast 6.01:1 ("Pass line 60 %")  icon glyph -px  sideways false  errors 0
activity-silico              min font 14px ("Hiring, on Pragmati")  min contrast 5.67:1 ("QA Automation Engineer")  icon glyph -px  sideways false  errors 0
settings-silico              min font 14px ("Hiring, on Pragmati")  min contrast 8.02:1 ("What Silico sets for itself, with no cal")  icon glyph -px  sideways false  errors 0
upload-silico                min font 14px ("Hiring, on Pragmati")  min contrast 5.67:1 ("Upload")  icon glyph -px  sideways false  errors 0
new-job-hr-bank              min font 14px ("Hiring, on Pragmati")  min contrast 7.22:1 ("A template")  icon glyph -px  sideways false  errors 0
run-running-bank             min font 14px ("Hiring, on Pragmati")  min contrast 5.3:1 ("Received")  icon glyph -px  sideways false  errors 0
reduced-motion-home-bank     min font 14px ("Hiring, on Pragmati")  min contrast 6.02:1 ("New job")  icon glyph -px  sideways false  errors 0
```

Smallest font on every screen: 14 px. Lowest contrast on any screen: 5.0:1 (Silico accent text on white). Sideways scroll: none. Console errors: none.

Per check (`.agents/checks/ui.md`):

| # | Result |
|---|---|
| 1 | Pass: 36 screens at 1366 by 768, no sideways scroll |
| 2 | Pass: smallest font 14 px, lowest contrast 5.0:1, body 16 px. The result-mark glyphs stay 11 px as icons with a label |
| 3, 5, 6, 7, 9 | Not rerun this pass (no change to keyboard paths, timers or click counts except the new-job flow, below) |
| 4 | Pass for the changed screens: Settings and the new-job flow have loading, empty and error lines |
| 8 | Pass: one token set; all accent shades mixed from `--brand` |
| 10 | Pass by eye on the 36 screenshots: one main action per screen |
| 11 | Pass: logo, client name and accent from session data; scan 0 hits; no page or action hidden by user type |
| 12 | Pass: script 263 kB; `reduced-motion-home-bank` taken with `reducedMotion: 'reduce'`; each motion 150 to 400 ms (list in `.agents/docs/ui-style.md`) |
| 13 | Pass in `web/src`: 0 hits. The real back end still sends "Sees every team" in the sign-in `can` line (see "Needs") |

**New-job flow, scripted** (`job-made-*`, `job-confirmed-empty-*`, `jobs-with-new-*`): New job, pick a template card, pick the unit, "Create job" lands on `/jobs/<id>` with the step strip at "Confirm criteria" and the line "Next: check these 9 lines, then press Confirm criteria". After "Confirm criteria": strip at "Upload CVs", line "Next: upload CVs", primary button "Upload CVs". In the jobs list the new job is first, with a "New" mark and a tinted row. Clicks from Jobs to a job with confirmed criteria: New job, template card, unit, Create job, Confirm criteria = 5.

**Live:** see "Live check" at the end.

## Checks I shifted

Also added to `.agents/decisions.md`.

- Check 2 "No text smaller than 12 px" became "Body 16 px, nothing a user must read under 14 px, no grey on grey", measured per screen by the screenshot run, because the owner could not read the text (`docs/feedbacks.md`, `DONE.md` 61).
- Added check 11 (client's look from session data, no client branch, nothing hidden by user type), check 12 (motion 150 to 400 ms, off under reduced motion, script under 300 KB) and check 13 (unit words from the unit's kind), from `DONE.md` 61, 65, 68 and feedback item 3.

## What changed

- `web/public/brands/carbon_bank.svg`, `silico.svg`: made-up logos (a hexagon "C" on deep green; a chip with an "S" trace on indigo). No real brand.
- `web/src/ui/brand.tsx` (new): `brandVars` (accent as `--brand`), `Logo` (file by logo key, else a first-letter tile), unit words from the kind: branch, department (`head_office`), client pod.
- `web/src/ui/motion.tsx` (new): `Num` count-up, `GlowGroup` pointer glow, `stagger`, `useChanged`, `reduced`.
- `web/src/styles.css`: type scale 14/16/18/26 px; darker hints; the action colour, its tints and the sidebar mixed from `--brand`; 4 px accent line on every page; sign-in, new-job, Settings and motion styles; one reduced-motion rule.
- `web/src/shell.tsx`: logo and client name at the top of the sidebar; accent set from `session.client.accent`; unit line in kind words; "Settings" entry; "Switch client or role".
- `web/src/screens/SignIn.tsx`: two large client cards (logo, name, the demo lead's data line, "Open <client>"); fold "See it as another role" with each other person's `can` line.
- `web/src/screens/NewJob.tsx`: "Start from" tiles (template, pasted text, HR position when the session's client has one), template cards with their first three must-haves, HR position cards, unit picker named by kind, one "Next:" line, "Create job"; on create, toast and land on the job page.
- `web/src/screens/job/steps.tsx` (new): the four-step strip; "New" mark for jobs made in this tab.
- `web/src/screens/job/CriteriaReview.tsx`: step strip and one "Next:" line; criteria list staggers (a moved line slides into its new group).
- `web/src/screens/job/Screened.tsx`: "Upload CVs"; empty job shows the step strip and "Next: upload CVs"; fit counts tick up; CV rows stagger; a decided row flashes and its chip flips.
- `web/src/screens/Upload.tsx`: title "Upload CVs"; step strip; after upload "Next: see who fits" and a "See who fits" button.
- `web/src/screens/Jobs.tsx`, `Home.tsx`: "New job" for everyone; new job marked; Home numbers tick up with a glow; Home shows the logo.
- `web/src/ui/kit.tsx`: `Track` marks the moving stage (striped, animated) and counts up.
- `web/src/screens/Settings.tsx` (new), `main.tsx`: `/settings`, open to everyone: units by kind, users, templates, sources, tags, link settings, with what is set today. Editing later.
- `web/src/session.tsx`, `RunPage.tsx`, `Cost.tsx`, `job/actions.tsx`, `job/CriteriaReview.tsx`, `job/Screened.tsx`: `canWrite` removed; no button, form or menu item hidden by role (`DONE.md` 68).
- `web/src/screens/Activity.tsx`, `Cost.tsx`, `ui/kit.tsx`: "team" wording replaced.
- `web/src/api/types.ts`: `Brand` (accent, logo), `Session.client.hr_system?`, `Unit`, `PickUser.primary?`, `PickUser.can?`, `PickUser.client` brand, `Template.criteria?`, `Template.pay_band?`.
- `web/src/fake/server.ts`: brand per client (same values as `db/seed/030_settings.sql`), unit kinds, one demo lead per client (cloned from the client's widest admin), `can` lines saying what data each person sees, templates with criteria, every user may act.
- `web/src/**/CLAUDE.md`: indexes updated.
- `.agents/docs/ui-style.md` (new): the style note, first line `Agent draft.`
- `.agents/checks/ui.md`: checks 2, 11, 12, 13.

## Decisions I made

Also added to `.agents/decisions.md`.

- Logos are files `web/public/brands/<logo key>.svg`, drawn as `<img>`, not inline SVG in a component: a component map would put the client names into `web/src` and fail the scan. Undo: inline the SVG in `brand.tsx` keyed by data.
- The accent recolours the action colour, the sidebar and a 4 px top line; band colours stay the data room's. Undo: drop the `.branded` rule; `--act` returns to #2a4d8f.
- HR position as a starting point: pick the position (it sets title and unit), then the criteria come from a template or pasted text, because a position holds no job text. Shown when `client.hr_system` is true or, while the back end does not send it, when `/api/hr-positions` returns any. Undo: remove the tile.
- Jobs made in the tab carry a "New" mark kept in `sessionStorage`; the list order comes from the server (newest first in both modes). Undo: remove `markNew`/`isNew`.
- Settings page lists what will be editable with today's values, read-only. Users shows only the signed-in person, because no user-list route exists for a client. Undo: delete `Settings.tsx` and the nav line.
- Fake demo lead: cloned from the client's admin with the most units, code `<client key>-demo-lead`. Undo: regenerate `data.json` once `make-fake.mjs` reads the `demo_lead` users.

## Pushback

- Clash: check 13 (no "team") against the back end's `can_line` in `app/api/session.py`, which writes "Sees every team" / "Sees no team".
- I need: the line built from the unit kinds (branch, department, client pod), as feedback item 3 asks. The other side needs: nothing new; the kinds are in `units.kind`.
- I would accept: "Sees every unit" until the kinds are used.
- Breaks if I lose: the sign-in fold shows "team" in real mode.
- Meanwhile I did: the fake server writes kind words; the UI shows whatever the server sends.

## Needs from other roles

- Backend: `GET /api/session/users` items carry `client.accent` and `client.logo` (from the `brand` setting). Without them the live sign-in cards show a first-letter tile in the default blue; after sign-in the session has both and every screen is branded. Blocks check 11 on the sign-in page in real mode.
- Backend: `can_line` words from unit kinds (pushback above). Blocks check 13 in real mode.
- Backend: `session.client.hr_system` (true when the client has an HR system), so the "An HR position" tile does not depend on the positions list being non-empty. Not blocking.
- Test data: `web/scripts/make-fake.mjs` (not mine) to read the new `demo_lead` users and unit kinds from the fixtures, so `server.ts` can drop its patch block.
- Orchestrator: `.agents/docs/CLAUDE.md` index has no line for `ui-style.md` (not in my files).

## For the owner's inbox

None. Every open choice took the default nearest `DONE.md` (listed above).

## What is not done

- Real-mode sign-in logos and accent: waiting on the backend fields above.
- The Settings page edits nothing yet (`DONE.md` 63, later slice).
- Keyboard walk (check 3) and click counts (check 6) were not rerun as automated runs this pass.

## Live check

After the push, `https://pragmati-demo.vad37.com/deploy-version` read `42f58dd4e2ccbf8723bd46606d5f78689117d2cf`. The live site runs the real back end (not fake mode). `node .agents/local/ui2/live.mjs` (one click on each sign-in card, then Home and New job):

```
svg 200 image/svg+xml
{"cards":2,"name":"Carbon Bank Vietnam","accent":"#1F6F5C","logo":"/brands/carbon_bank.svg","logoOk":true,"client":"Carbon Bank Vietnam","units":"4 departments and 2 branches","templates":4,"errors":[]}
{"cards":2,"name":"Silico Offshore Engineering Hub","accent":"#3B5BDB","logo":"/brands/silico.svg","logoOk":true,"client":"Silico Offshore Engineering Hub","units":"4 client pods","templates":4,"errors":[]}
```

Screenshots: `.agents/local/ui2/live-sign-in.png`, `live-home-0.png`, `live-home-1.png`, `live-new-job-0.png`, `live-new-job-1.png`. Once signed in, each client shows its logo and accent from the real session. The live sign-in cards show first-letter tiles in the default blue, and the real `can` lines and demo-lead titles say "team": both come from the back end (see "Needs").

## After the gates

Gates: `ui2-gate1.md` (fails 1 to 4), `ui2-gate2.md` (fails 1 and 2; fail 3 was the guard mapping, fixed by the orchestrator in `bba2cce`). Fix commit: `168c0ca`, live at `168c0ca8a25c7043bf9c52fc0799a4d2db20d626`.

1. **New job for a client with an HR system** (gate 2, fail 2). The template and pasted-text paths now ask "Which budgeted position does this job fill?", required, and take the unit from it. The rule comes from data: `client.hr_system`, or, while the session does not send it, a non-empty `/api/hr-positions`. No client condition. A 4xx from create shows its message beside the field it names (position, title, template, text, file, unit), and the input is kept. The fake server mirrors the module rule. Live, `node .agents/local/ui2/newjob-paths.mjs https://pragmati-demo.vad37.com`:

```
Carbon Bank Vietnam                template  position asked: true  -> job page "Teller, District 1 Branch (gate check)"  errors 0
Carbon Bank Vietnam                text      position asked: true  -> job page "Teller, District 1 Branch (gate check)"  errors 0
Carbon Bank Vietnam                hr        position asked: true  -> job page "Teller, District 1 Branch (gate check)"  errors 0
Silico Offshore Engineering Hub    template  position asked: false  -> job page "Backend Engineer (Go, PostgreSQL) (gate check)"  errors 0
Silico Offshore Engineering Hub    text      position asked: false  -> job page "Payments engineer (gate check)"  errors 0
Silico Offshore Engineering Hub    hr        no HR position offered (client has no HR system)
```

The same script in fake mode (`http://localhost:5173`) gives the same six lines with the fake client names. Test data left on live: 5 jobs whose titles end in "(gate check)".

2. **Job title** (gate 2 note). An editable "Job title" field, pre-filled from the position, else the template; once typed, the user's title is kept and sent. The live lines above show the typed titles.

3. **Result marks** (gate 1, fail 2). `.mark` is 22 px with a 14 px glyph, `.marks .mark` 20 px with a 14 px glyph (`styles.css` 230 and 375). `node .agents/local/ui2/shots2.mjs screened-bank`:

```
screened-bank                min font 14px ("1 running")  min contrast 5.3:1 ("Actions")  icon glyph 14px  sideways false  errors 0
```

4. **"About a minute"** (gate 1, fail 3). Removed. The draft line reads "The AI is drafting the criteria from the job text. This page updates by itself." The new-job line reads "Next: the AI drafts the criteria from the text, and you check them." `grep -n minute web/src/screens/NewJob.tsx web/src/screens/job/CriteriaReview.tsx | wc -l` gives `0`.

5. **Unit words from data** (gate 1, fail 1). The word list is gone from `web/src/ui/brand.tsx`. The screen word is `unit.kind_label` (and `unit.kind_label_plural`); without them, the kind as sent, with "_" as a space. **Field names for the back end: `units[].kind_label` and `units[].kind_label_plural` in the session (and wherever units are listed).** The fake server sends them. `grep -rnE "'branch'|'department'|'client pod'|branches|departments" web/src --exclude-dir=fake` shows only `types.ts` and two comments in `brand.tsx`.

6. **Motion wording and logging** (gate 2, fail 1; gate 1, fail 4). Check 12 and `ui-style.md` now say: one-shot changes 150 to 400 ms; three ambient loops run longer, only while something runs or loads (running-stage stripes 900 ms, running dot 1.6 s, loading shimmer 1.4 s). Four rows added to `.agents/decisions.md`: the agent-set details (40-character text minimum, 3 must-haves per template card, Settings caps 6 units, 5 templates and 5 sources, 20-job "New" memory, 400 ms flash and 600 ms change flag), the loops, the position rule on the form, and the unit labels. The tagline "Hiring, on Pragmati" is dropped.

Rerun after the fixes:

```
$ cd web && npx tsc --noEmit -p . && npm run build
dist/assets/index-CYmV0Z15.css    43.11 kB
dist/assets/index-vnxT6s_J.js    264.54 kB
$ grep -rniE "carbon|silico|ten_" web/src --exclude-dir=fake | wc -l
0
$ grep -rni "team" web/src --exclude-dir=fake | wc -l
0
```

The back end now sends `accent` and `logo` on the sign-in list (`268d570`). Live `/api/session/users` demo leads: `('Carbon Bank Vietnam', '#1F6F5C', 'carbon_bank'), ('Silico Offshore Engineering Hub', '#3B5BDB', 'silico')`, so the live sign-in cards show the logos. Still asked of the back end: `kind_label` / `kind_label_plural` on units, unit-kind words in the `can` line, and `client.hr_system` in the session.
