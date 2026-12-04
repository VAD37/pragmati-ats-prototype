# Gate 3: production review, the screens, round 003

Reviewer: cold, 4 Dec. Scope `ff9fc98..ed2cf33`, path `web/` (82 files, +9,126 / -444). Read in a scratch worktree at `ed2cf33` (removed at the end). Builders' briefs and reports not read.

**Real server:** my own stack `gate3w` at `ed2cf33` (`AI_MODE=mock`, port 8097, built from `git archive`, torn down after). The live site runs `2bb2985`, which is older than this round's server, and its sign-in answers `outside_system_down`; so every "real" line below is my stack. On it I signed in, confirmed a job, imported 10 sample CVs, shortlisted 3, hid identity, sent 3 links, opened them as a reviewer on a phone, answered, confirmed, took one back, locked one, erased one person. 121 screenshots and the walk output: `.agents/local/gate3w/` (`real-*.png`, `real-walk1.json`).

**Not run:** fake-mode screens (the builders' ground; read only); Settings edits other than templates (units, reviewers, routes, sources, words, colour: loaded and read, not driven); the HCM question as a dialog (the shape was probed on the server, see B1); a screen reader.

## (a) FIX NOW

**1. Editing a job template in Settings moves it to another unit, on the real server, silently.**
`web/src/screens/settings/Templates.tsx:87` builds every save as `unit_id: tp.unit?.id || me.units[0]?.id`; `:102` shows the unit picker empty. The real `GET /api/job-templates` sends no `unit` (it sends `id, title, name, level, pay_band, text, criteria, criteria_count`); the fake sends one (`fake/admin.ts:387`), so fake mode looks right.
Repro (my stack, Carbon Bank): template "Chuyên viên Quản trị Rủi ro Tín dụng" is in "Risk Management Division" (`GET /api/settings` `templates[].unit`). The body the screen sends on a level edit, `PUT /api/job-templates/{id}` -> 200; `GET /api/settings` now says "Binh Duong Main Branch". Any edit of title, level or a criterion line does this; jobs made from the template then land in the wrong branch.
Smallest fix: take `unit` from `GET /api/settings` `templates[]` (already loaded by the Settings page) by id, and never fall back to `me.units[0]`; if no unit is known, leave `unit_id` out. Better: the server adds `unit` to `GET /api/job-templates` (api.md section 2 lists neither).

**2. The UI writes pilot words again, and overrides the server's own module words.**
`web/src/i18n/modules.en.ts:17-35` and `modules.vi.ts` hold names and descriptions for the pilots' modules (`mod.n.hcm` "HCM positions", `mod.d.pod_wall` "Keeps each client pod's people...", `placed_person`, `client_review`, `numbers`, `light_screen`); `web/src/screens/modules/ModulesPage.tsx:10-15` looks them up by the module code, and if that fails, by the code with its first part (the client's name) cut off. The contract says the server sends `title` and `description` (api.md section 7); the core holds no list of modules.
Repro: Silico, `/modules`: the server says "Keeps each end client's pod apart: a recruiter sees only the pods they are given."; the page shows "Keeps each client pod's people and jobs apart from the others." A third client's module named `<client>_pod_wall` would get Silico's words. Health row `core.pilot-words.web` went 15 to 16.
Smallest fix: delete the `mod.n.*` and `mod.d.*` keys in both files and the `word()` lookup; show `m.name` and `m.description` as sent.

No leak found: the reviewer page, its URL, storage and bundle are clean (B2).

## (b) The ten to fix next, in order

1. **The one-time password can be lost.** `SendDialog.tsx:59-77` and `kit.tsx:300-303,328`: Escape or a click on the dimmed page closes the dialog while `go()` still runs; the link is made, the "Keep these now" dialog never shows (run: 1 link POST, 0 passwords on screen). The "Keep these now" dialog also closes on one stray click outside it (run: 2 secrets on screen, then 0). Block close while `busy`; give `Dialog` a `modal` flag that ignores the scrim and Escape for the sent dialog. S.
2. **Operations shows the read time as January 1970.** `admin.ts` types `Ops.at: string`; the real server sends epoch seconds (`1796385271.53`); `pages.tsx:154` `when(o.at)` prints "Read at 22 Jan, 02:59". The fake sends ISO. Make the server send ISO (api.md section 1 says times are ISO 8601), or read a number as seconds. S.
3. **A link end past 60 days fails on the real server.** `EndPicker.tsx:7` `MAX_DAYS = 90`; server refuses over 60 (`app/core/ops/share.py:366`, 422 on `expires_in_days`); the fake allows 90 (`fake/share.ts:321`). `expires_in_days` is not in api.md section 6 either. Set 60 and write it in api.md. S.
4. **The fake differs from the server in ways the screens depend on; nothing reports it.** Besides 1, 2 and 3 above: guest with no session 401 `not_signed_in` (`fake/share.ts:207`) vs real 403 `link_refused`; empty shortlist 409 `shortlist_empty` vs real 422 `nothing_to_send`; comment limit 1,000 vs 2,000; the fake adds `reason` to guest refusals, the real one does not (the page falls back to matching English message text, `Guest.tsx:19-23`, which works today but breaks on any rewording). `fake/CLAUDE.md` still says "the same error codes and messages". Do last round's B2 step 1 now: record real replies from the API tests and type-check them against the screens' shapes; it would have caught fix-now 1 and items 2 and 3. M.
5. **Duplicate dictionary keys from two builders.** `lvl.anonymous`, `lvl.masked`, `lvl.original` are in `share.en.ts:23-25` and `admin.en.ts:52-61` (same in `vi`); `shareEn` is spread last (`en.ts:405-408`) and wins. Settings, Link levels: the level lines lose their descriptions, and `Look.tsx:92`, meant to say "The original CV file is never shown through a link, at any level.", prints "Original". Three functions name a level (`share/words.ts:9`, `settings/Look.tsx:11`, `settings/Units.tsx:13`). Rename the admin keys; keep one `levelName`. Add a check that fails on a key in two dictionary files. S.
6. **CSS from one builder restyles another's.** `.chip-x` is a small "x" button in `styles.css:605` (the tag dialog, `actions.tsx:127`) and a 30 px pill with a tinted background in `screens/admin/admin.css:47`; `.grow` is `flex: 1` in `styles.css:108` and `flex: 1 1 auto` in `admin.css:20`. `admin.css` loads with Settings, CVs or Operations and stays for the tab, so the job page's tag dialog and every `.grow` row change look depending on which page was opened first. Rename the admin classes; scope `admin.css` under its pages. S.
7. **A third copy of the request code, and shapes typed by hand.** `api/share.ts:327-351` (its own `send`/`call`), beside `client.ts:39-90` and `calls.ts:28-60`. `share.link()` keeps a fallback for "the route is not there yet" (`share.ts:438-455`) that the server now has: dead code that hides a real 404. Two `Reviewer` types (`share.ts:14`, `admin.ts:52`), two `qs`. 47 new interfaces and types in `share.ts`, `admin.ts`, `modules.ts` (gate row 5: 0 added). One `request()`; then the generated types of last round's B2. M.
8. **The reviewer page, small things.** A reload asks for the password again although the `gid` cookie lasts 24 h (`Guest.tsx:34-69` never tries `GET /api/guest/shortlist` on mount; run: password form after reload). After a take-back the reviewer reads "Your visit ended. Type the password again." and must type it to learn the link was taken back (run). The route `/r/:code` (`main.tsx`) accepts the code in the path, where it reaches the proxy log; the server only makes `/r/#code`: drop the path form. The page runs the staff `GET /api/session` (`session.tsx` wraps it) and takes the last staff client's `ui` look from `localStorage`. S.
9. **Double clicks and guards.** Take back sends two POSTs on a double click (`Links.tsx:144-156`, no busy flag; run). Send, Confirm and Erase sent one each (run). `NewJob.tsx:52` reads `localStorage` with no `try` (blocked storage: the page draws the boundary); same as last round's B9.7 in `Bell.tsx:52`, `prefs.tsx:9`, `i18n/index.tsx:39`. S.
10. **English in Vietnamese mode, and docs that are no longer true.** Run in VI: receipt table names ("person keys", "facts", "cv text": `Erase.tsx:93` falls back to the table name), new event names ("person erased", "review answered" on Activity), every field label of the whole-entry dialog (`Entry.tsx:13` makes them from keys), "min" and "s" on Operations (`pages.tsx:56`). Server-sent English on Numbers and Modules is data, as designed. Docs: `screens/CLAUDE.md:10` ("one batch from one source, with consent time") and `:14` ("Editing comes later") are false; `api/CLAUDE.md` does not list `share.ts`, `admin.ts`, `modules.ts`, `fake/CLAUDE.md` not its three new files. S.

For the server gate (not web): the masked view shows "Tiếng [NAME]" for "Tiếng Anh" (English) in a quote on the reviewer page (`real-guest-02-list.png`, person 1): the name mask takes the Vietnamese word for "English" as a name.

## (c) What is solid

- **Fake against real, page by page** (my stack; "fine" means it drew with no 4xx, no page error, no "null"/"undefined"/"{slot}" in the text, at 1366 by 768, all three clients, EN and VI; `real-walk1.json`):

| Page | Real server | Where the fake lies |
|---|---|---|
| Shortlist and hide identity (job page) | Works: 3 added, "Identity hidden for 3 people... Names 10, Phones 4" | none seen |
| Send for review | Works: reviewers filled from the unit's route, 1 POST on a double click, url `/r/#code` | 90-day end (b3), `shortlist_empty` (b4) |
| Links, a link, confirm | Works: 3 of 3 answered, comments shown, Confirm moved 1 to Interview, 1 POST on a double click | none seen |
| Shortlists | Works, incl. after an erase | none seen |
| Reviewer page `/r/#code` | Works, see B2 | guest 401 vs 403, `reason` (b4) |
| Needs you (Home) | Works: the answer line appeared, one click to the check | none seen |
| Erase and receipts | Works: 1 POST on a double click, receipt of numbers only, the person gone from list, shortlist, link page | none seen |
| Operations | Draws; time wrong (b2); poll every 10 s marked `X-Background`, stops on leave (run: 0 calls in 12 s after leaving) | `at` (b2) |
| Numbers | Works; basis chips per column | none seen |
| Upload with import modules | Works: no source picker, no consent field (0 selects, 0 date inputs), "Import sample CVs" made one run of 10 on a double click | none seen |
| Whole-entry dialog | Works on a job line, a log line, a run | none seen |
| Library age, held CVs | Works: age filter, "0 held CVs not yet on this job", price line | none seen |
| Settings that edit | Loads; template edit breaks data (fix-now 1) | templates `unit` |
| Modules | Loads the server's 7 modules; words overridden (fix-now 2) | none |
| Sign-in, three clients | Works: Carbon Bank, Northwind (letter tile), Silico | none |
| HCM question | Not reachable from the form on real data (the bank's reference is a pick from HCM's own list). The server's 409 `confirm_needed` for an unknown position matches what `modules.ts` reads | none seen |

- **B2. The reviewer page holds.** Phone 390 by 844, no sign-in: no sideways scroll; the code rides after `#`, never sent (requests: `POST /api/guest/open`, `GET /api/guest/shortlist`); the password field is `type=password`, `autocomplete=off`, kept in no storage (`localStorage` holds only `ui`, `sessionStorage` empty) and left out of the language-switch snapshot (`keep.ts:13`); the cookie `gid` is HttpOnly, SameSite Strict. At the anonymous level the page text holds none of the three shortlisted names, no `@`, no link. Wrong password, locked (input and button disabled after 5), taken back and "visit ended" each show their own sentence. A guest refusal (403) in a browser where a recruiter is signed in leaves the recruiter signed in (run). The guest chunk is lazy and holds words only.
- **The owner's hard lines.** No download: 0 calls to `/file` or `/original`, 0 `href` from data, 0 object URLs, no `cv_download` control. No client name or code in a condition outside `web/src/fake/` (searched; `client.code` is used only as a grouping key in `SignIn.tsx:20` and a storage key in `NewJob.tsx:49`). Carbon Bank with `motion: off`: 0 animations, 0 transitions, 0 running animations on all 15 pages in both languages, no sideways scroll at 1366 by 768. Nothing under 14 px on any page. Dictionaries: 1,302 keys, 0 missing in either language (typed), 6 values the same in both, all fine ("Shortlist", "File", "Web").
- **Robustness.** One reply missing a field on Operations, Numbers, Home, CVs shows the page's plain error inside the shell (5 of 5); Settings, Shortlists, Links, Modules read tolerantly and still draw. Cookie dropped on Links, click Shortlists: `/sign-in?next=%2Fshortlists` with "Your session ended" (run). Every dialog holds Tab (15 presses, 0 left the erase dialog) and gives focus back on close.
- **Contrast.** Every visible text with a resolvable background on 13 pages, three clients, light and dark, plus the reviewer page: 0 under 4.5 to 1.
- **Few clicks.** Shortlisted to sent: 3 clicks (Send for review hides identity itself). Answer in to people moved: 2 clicks from Home.
- Pages load on demand: the main script fell from 280.9 kB to 266.5 kB while the app grew by 9,000 lines.

## (d) Part A numbers

| Check | Number | Line | Note |
|---|---|---|---|
| `npx tsc --noEmit` (web) | 0 errors, 22 s | 0 | pass |
| `--noUncheckedIndexedAccess` | 77 errors, 48 outside the fake | none | was 44 and 35 |
| `npm run build` | main `index-*.js` **266.5 kB** (83.5 kB gzip); `en` 55.1 kB, `vi` 56.6 kB; CSS 62.5 kB (12.5 gzip); 22 script files; `dist` 1.6 MB | 300 kB | pass. First page gzip (script + English + CSS): 113.5 kB, over last round's proposed 110 kB |
| health row 1 `web.types` | 0 | 0 | pass |
| health row 2 `types.web/scripts` | 165 | 166 | pass; the row fails on `types.tests/ux` 105 > 101 (not `web/`) |
| health row 6 `ts.any` | 0 (fake left out) | 0 | pass. In `web/src/fake/`: 243 lines, 300 uses (87 lines at `ff9fc98`): `admin.ts` 98, `share.ts` 48, `modules.ts` 10 new |
| `ts.as-casts` | 50 repo-wide; in `web/src` 50 (42 outside the fake), was 52 (45) | 54 | pass |
| suppressions | 23 repo-wide; `web/` 3 (`fake/server.ts:9`, `Screened.tsx:62,248`), was 4 | 24 | pass; still for a linter that is not installed |
| `core.pilot-words.web` | 16 (was 15) | 30 | pass by ceiling; see fix-now 2 |
| failures thrown away (`() => {})`, `() => undefined)`, `.catch(() =>`) outside the fake | 14 (was 8) | none | |
| files over 300 lines outside fake and dictionaries | 6: `share.ts` 486, `NewJob.tsx` 427, `Screened.tsx` 391, `kit.tsx` 363, `Units.tsx` 354, `Guest.tsx` 340 (was 4) | none | |
| `npm audit --omit=dev` | 2: `react-router` 6.30.x (1 high, 1 moderate; 4 advisories), unchanged. Full audit 4 (2 high) | 0 high | not met |
| ESLint, screen tests in CI | not installed; 0 | | unchanged |

**Hand-typed shapes against the contract and the real replies** (fields where they disagree):

| Shape (file) | Field | Screen type | Real reply / api.md |
|---|---|---|---|
| `Ops` (`admin.ts`) | `at` | string | number, epoch seconds |
| `TemplateFull` (`admin.ts`) | `unit` | `Named` | absent from `GET /api/job-templates`; real adds `name`, `text`, `criteria` (api.md section 2 lists `id, title, level, criteria_count`) |
| `SettingsValues` (`admin.ts`) | `cv_download` | missing | sent (boolean) |
| `Event` (`types.ts`) | `subject_key` | top level | real top level is `subject`; `subject_key` only inside `raw` (api.md section 5 says top level) |
| `LinkState` (`share.ts`) | `state` | `waiting, answered, ended, taken_back, locked` | `live, locked, ended, taken_back` (mapped by `stateOf`; `status` carries answered) |
| `makeLink` request (`share.ts`) | `expires_in_days` | 1 to 90 | 1 to 60; not in api.md |
| `GuestError` (`share.ts`) | `reason` | read | never sent |
| `ShortlistRow` (`share.ts`) | `sent_to`, `unanswered` | read | real `links`, `waiting`, `to_confirm`, `state`, `count` (read through fallbacks) |
| `NumberRow.measured` (`admin.ts`) | `unit` | optional | never sent |
| `AppQuery` (`types.ts`) | `shortlisted` | new | served (`app/api/screening.py:166`) |

## (e) Last round's three fix-now items

1. **Error boundary: holds.** `ui/Boundary.tsx`, one around the app (`main.tsx`), one per page keyed by path (`shell.tsx`). Run on the real server: a missing field on 5 new pages shows the page's error with the sidebar alive.
2. **A session that ends: holds.** One 401 handler (`api/signout.ts`) used by all three request copies; guest routes are excluded (`share.ts` `guest` flag). Run: cookie dropped, next click lands on `/sign-in?next=...` with "Your session ended"; timers stop (the shell unmounts). Guest 403 does not sign the recruiter out.
3. **Pilot words written by the UI: the three old ones hold** (`Activity.tsx` role names gone, "position" and "Grade" now the server's `detail` line), **but new ones came in** with the module words (fix-now 2).

GATE 3: FAIL (2 fix-now items)
