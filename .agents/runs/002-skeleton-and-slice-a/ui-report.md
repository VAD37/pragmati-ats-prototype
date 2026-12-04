# Report: UI owner, round 002

## Check results

```
npm ci && npm run build   (NODE_OPTIONS=--max-old-space-size=512)
dist/assets/index-*.js   253.53 kB      built in 1.87s
dist total               1.2 MB (the rest is font files)
fake data in dist        none (grep for a sample name: no match)
npm run typecheck        0 errors
node scripts/shots.mjs   32 screens at 1366x768, 0 with sideways scroll, 0 console errors
```

Screenshots: `.agents/local/ui/01-sign-in.png` to `32-keyboard-menu.png`. I looked at every one and fixed what a tired recruiter would trip on: future times, "30 of 12", wrapped stage cells, a lower-cased "ready for hr", repeated short lines, a dead end on "Nothing found".

| # | Check | Result |
|---|---|---|
| 1 | 1366 by 768, no sideways scroll | Pass. 32 of 32 screens |
| 2 | Contrast 4.5 to 1, no text under 12 px | Pass on the tokens: 17 text and surface pairs computed, the lowest 4.96. Two fixed this round (hint grey, white on the strong chip). The circle glyphs (9 to 11 px) are icons with a text label beside them. Waits for the axe scan: not installed, and nothing new was to be installed |
| 3 | Keyboard alone, focus visible | Partly. Every control is a button, link or input; focus ring on all; the actions menu opens with Enter, Shift+F10 or the context-menu key and moves with arrows (shot 32); dialogs close on Esc and save on Ctrl+Enter. A scripted keyboard-only walk of each task waits for the user tester |
| 4 | Four states per screen | Pass. One `Show` wrapper gives loading, empty, error and done on every screen (shots 27 to 29) |
| 5 | One tab, no pop-up on a pop-up | Pass. The menu closes before its dialog opens. Guest link: slice B |
| 6 | Click count per task never goes up | Waits for the user tester's first count |
| 7 | 50 rows at most, no polling loop | Pass. Pager at 50. Timed refresh only while something runs or drafts, 3 to 5 s, paused when the tab is hidden, sends `X-Background: 1` |
| 8 | One set of tokens; data-room fonts and band colours | Pass. Inter and Be Vietnam Pro; bands emerald, light emerald, amber, slate; crimson only for errors. One shift: the strong chip fill is one step darker (see decisions) |
| 9 | Plain words, no cut-off text | Waits for the reviewer. Long titles and lines end in an ellipsis on one row; the full text is in the quick look or the page it links to |
| 10 | One main action, AI text one line per item | Pass on my own look (table below). Waits for the reviewer and the user tester to confirm |

### The one-look question, per screen

"What do I want to do now, and does one look show all I need?"

| Screen | What I want to do | Yes? |
|---|---|---|
| Sign in | Pick who I am | Yes |
| Home | See what needs me | Yes. "Needs you" list, each with one button |
| Jobs | Open a job, or make one | Yes |
| New job | Make the job | Yes. One button; the wrong field says what to fix |
| Criteria to confirm | Check the criteria and confirm | Yes. Must-haves counted against 8 |
| Criteria drafting | Wait | Yes. Says nothing is screened until I confirm |
| Screened list | Find the best CVs and act on one | Yes. Band strip is also the filter; missing must-haves in red on the row |
| Quick look | See why, then decide | Yes. Each criterion with its line from the CV and page |
| Actions menu | Move up, reject, hold | Yes. Same menu on button and right click; unbuilt items say "Later" |
| Reject or move dialog | Give a reason | Yes. Counter to 20 characters |
| Add CVs | Upload one batch | Yes |
| Upload done | Know it was taken | Yes. Accepted count and time, then where to go |
| Runs | See what is running or failed | Yes |
| One run | Fix the failed files | Yes. "Problems" filter; stop a run; type a missing name |
| CVs | Search all CVs | Yes. A refused search reads as no match, nothing more |
| AI cost | Know what was spent | Yes. Measured beside the old system's quoted $4.12, labelled as quoted |
| AI check | Know if the AI can be trusted | Yes. Four numbers against the 60% line |
| Activity log | See what happened to a CV | Yes. One sentence per event |

## Checks I shifted

- Check 7 "the page does not poll in a loop" became "a timed refresh only while something runs or drafts, 3 s at most often, paused when hidden, with `X-Background: 1`", because api.md round 002 added the background header and the runs page must move on its own.

## What changed

- `web/`: new. Vite + React 18 + TS, React Router, two font packages. Nothing else.
- `web/src/api/`: typed client for every api.md route, plus fake mode.
- `web/src/fake/`: fake back end and data built from `fixtures/` (both clients, Vietnamese and English names, all four bands, a run in progress, failed and refused files, a repeat skipped, a failed AI check round, a hidden-instruction CV, a no-name CV).
- `web/src/screens/`: 13 pages (see the index).
- `web/scripts/`: `make-fake.mjs`, `shots.mjs`.
- `web/**/CLAUDE.md`: index files, 8.
- `.agents/checks/ui.md`: reviewed, check 7 shifted, five "Watch for" lines.

## Decisions I made

- Default order on the screened list is best fit first; "Missing must-haves first" is one click away. Why: see pushback. Undo: drop `sort: 'best_first'` in `Screened.tsx`.
- Good fit is the light emerald (outline chip, tinted bar), so the four bands read as one scale from dark to grey. Undo: the `.good` rules in `styles.css`.
- The strong chip fill is #047857, one step darker than the data room's #059669, so white text reads at 5.5 to 1 (the data-room colour gives 3.8). Bars and dots keep #059669. Undo: `.band.strong` in `styles.css`.
- Timed refresh only while something runs or drafts (job draft 3 s, live run 5 s, runs 5 s, one run 4 s); the shell reloads its running count on page change only. Undo: `usePoll` calls.
- Actions not in slice A (next stage, shortlist, note, tag, erase) show in the menu, greyed, labelled "Later", so the menu does not change shape later. Undo: `actions.tsx`.
- Fake mode shifts every sample time so the newest event is now, and shows a yellow "Sample data" bar. Undo: top of `fake/server.ts`, `shell.tsx`.
- Links waiting and answers for you on Home show "–" with "Comes with sharing" until slice B. Undo: `Home.tsx`.

## Pushback

- Clash: my check 10 (one look shows what the user needs) against api.md section 3, "`sort=missing_first` is the default (criteria, step 5)".
- I need: the list to open with the strong fits on top, because the recruiter's task on that screen is to find the best CVs (DONE.md step 5 asks to review strong fits; Home links "N strong fits to review" to this list). The other side needs: missing must-haves shown first (criteria, step 5).
- I would accept: either default, as long as the UI may send `sort` explicitly. Inside each row and the quick look, missing must-haves already come first and in red.
- Breaks if I lose: nothing in the code, the UI already sends `sort`. The first view would show 21 low fits before 4 strong ones on the teller job.
- Meanwhile I did: the UI sends `sort=best_first`; one click gives `missing_first`. Cheap to flip.

## Needs from other roles

- API owner (blocks nothing in fake mode; each blocks the real wiring of one screen):
  - `Session.user.title` (job title under the name in the sidebar).
  - `GET /api/session/users`: no shape. The UI uses `[{code, name, title, role, client: {code, name}}]`.
  - `GET /api/hr-positions`: no shape. The UI uses `[{id, title, unit_id, grade, open}]`.
  - `GET /api/tags` is slice C, but slice A's tag filter needs it. Or `GET /api/skill-tags` must also list the client's own tags.
  - `GET /api/home`: no shape (slice C). Home is built on `{cvs_held, jobs_open, runs_running, links_waiting, answers_waiting, cvs_by_day, bands}`.
  - `Job.created_at` (jobs list "Made" column).
  - Quick look `facts[].tag` needs a display name (`tag_name`).
  - `GET /api/runs/{id}/items?outcome=`: a value for "every problem" (failed, refused, skipped together). The UI sends `problem`.
  - `RunItem.cv.person_id`, so `PUT /api/persons/{id}/name` can be called for a `no_name_found` file.
  - `Run.consent_at`, to show it on the run page.
  - `ApplicationRow.actions` lacks `move_down`, `hold` and `pass`, while decisions accept them.
  - `Event` has no job title and no actor name. The UI joins the title from the jobs list and shows the role.
  - `Card` has no band (DONE.md line 47 shows one on CV cards). The band is per job, so the library shows bands only under "On jobs".
- User tester: the keyboard-only walk (check 3) and the first click counts (check 6).
- Test owner: an axe scan per screen (check 2).
- Reviewer: plain-words pass in English and Vietnamese (check 9).

## For the owner's inbox

None.
