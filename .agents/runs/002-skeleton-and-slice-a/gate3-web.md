# Gate 3: production review, the screens

Reviewer: cold, 4 Dec. Read at `origin/main` commit `c2d61a3` in a clean worktree (removed at the end). The live site runs `bf3daf4`; `web/` is the same in both, and my build gives the same script file name as live (`index-D3WnKuZE.js`).

Scope: `web/` (37 source files, 6,176 lines of TypeScript, of which 802 are the two dictionaries and 560 the fake server; 679 lines of CSS), how the proxy serves the build (`deploy/Caddyfile`, the web block only), and the web rows of `tests/checks/health.ts`. The server is in `gate3-server.md` and is not repeated here.

Classes: **fix now** (blocks the next commit of the UI role), **fix this week** (goes on `issues.md`, the gate's "fix soon"), **accept** (with the reason; the gate's "note"). Effort: S is under an hour, M is half a day, L is more than a day. "Run" means I ran it. "Read" means I read the code and did not run it.

## What I did not run

- **I did not sign in on the live site.** Signing in writes a session row, and I was allowed to read only. So the live comparison uses the three public replies (`/api/health`, `/api/session/users`, the 401 from `/api/session`) and, for every other shape, the server's own code at `origin/main` (`app/api/*.py`).
- **The Docker stack.** Not started. Everything about a real run (a list that updates while CVs are screened) is read from code.
- **The headless checks ran in fake mode only**, on a dev server I started from the worktree (port 5231). My first attempt went to port 5199, which another dev server from the main working tree already held; my own start failed and the script tested that one. I threw those results away and ran again on my own server. The numbers below are from the second run.
- **One side effect on live.** I asked for `/assets/nope-123.js` to see what a missing file answers. The edge now keeps that answer (see B8.6). No product data changed.
- **Screen readers.** Not used. Accessibility is from the lint rules, the code and keyboard runs.

## Part A: by command

| # | Check | Number today | Ceiling | Against zero | Class |
|---|---|---|---|---|---|
| - | `cd web && npm ci` | installs from the lock. `npm audit --omit=dev`: 2 shipped packages flagged, `react-router` and `react-router-dom` 6.30.6 (1 high, 1 moderate; 4 advisories); the fix is version 7 | none | not met | fix this week, M (see B9.3) |
| 1 | Types, screens (`npx tsc --noEmit`) | 0 errors, 8 s | 0 | met | pass |
| 1 | The same with `--noUncheckedIndexedAccess` (reading a list entry that may be missing) | 44 errors, 35 outside the fake. Was 33 in the stack review | none | not met | fix this week, M |
| 1 | `any` | 0 in screens and client. 86 in `web/src/fake/server.ts`, which the health row leaves out. Was 74 | 0 | fake not met | fix this week (B4.5) |
| 1 | `as` casts | 51, all in `web/src`: 44 in screens and client, 7 in the fake. Was 30 | 54 | not met | accept: the ceiling stops growth. 4 of them are the client trusting the server (`client.ts:43,62,74`, `calls.ts:57`), see B2 |
| 1 | Suppression comments | 4 in `web/` (`kit.tsx:76`, `Screened.tsx:55,227`, `fake/server.ts:6`), all for a linter that is not installed | 24 (whole repo) | not met | fix this week with the linter |
| 2 | ESLint | Not installed. Run from a scratch folder with `typescript-eslint` strict (type-aware), `react-hooks` and `jsx-a11y` strict: **1,249 errors**, 966 of them in the fake. In screens and client: 283. Of those, 206 are style (151 arrow functions that return a setter's result, 55 numbers put into text). The ones that matter: 17 async functions handed to `onClick`, `onSubmit` or a timer, where a throw would be lost, 1 promise left hanging (`actions.tsx:202`), 17 accessibility (B5), 8 `!` assertions, 8 conditions that can never be true, 2 unused names. `react-hooks`: 0, because the 3 disable comments hide 4 warnings | none | not met | fix this week, M: install in the root tooling package, start with these three plugins and today's count as a ceiling |
| 3 | Tests for what changed | 0 component tests, 0 flow tests. CI builds the web image and runs no screen | none | not met | fix this week (B10) |
| 4 | Dependencies | `web/package-lock.json` is used (`npm ci`). 0 problems | 0 | met | pass |
| 5 | One source for every shape | 36 shapes typed by hand in `web/src/api/types.ts` (281 lines; 32 at the stack review). Added by hand since then: `CvText`, `JobRefSetting`, `UnitKind`, and `FieldError` in a second client file (`calls.ts`, new) | none | not met: the gate's line is "hand-copied shapes added: 0" | fix this week (B2) |
| - | `npm run build` | Main script **280.9 kB** (86.3 kB gzip). English words 15.0 kB, Vietnamese 18.3 kB, CSS 48.1 kB (9.9 gzip). 54 font files. 1.19 MB in 58 files | 300 kB (UI check 12) | - | see B8 |
| - | `npm run build:fake` | The same main script, plus one 1,258 kB chunk with the fake server and its data. The real build has no such chunk | - | - | pass |
| - | `node tests/checks/health.ts` | **PASS, 14 rows**, 20 s. Web rows: `web.types` 0; `types.web/scripts` 164 (ceiling 166); `ts.any` 0; `ts.as-casts` 51 (54); `core.client-names` 0; `core.pilot-words.web` 15 (30); `js.empty-catch` 0 | as shown | scripts, casts and pilot words not met | see B1, B4 |

Part A verdict: the command passes because each number sits under its ceiling. Three things the command cannot see today: the fake's 86 `any`, 8 failures that are thrown away with `() => {}` (the row looks only for `catch {}`), and every finding in part B.

## Part B: by reading

### B1. General core in the screens (gate row 6)

No condition on a client code, a user type or a unit kind: 0 found. `client.code` is read once, as a grouping key (`SignIn.tsx:20`). The accent, the unit words, the job reference label and the next-stage word come from the session. What is left is words the UI writes itself.

| # | Finding | Where | Why it matters | Smallest fix | Effort | Class |
|---|---|---|---|---|---|---|
| B1.1 | Pilot role names written by the UI, and a role shown as "Who" | `Activity.tsx:17` (`bank_manager: 'Bank manager'`, `client_manager: 'Client manager'`), `:153` | The owner's rule is no pilot word in screen code and no roles in the UI; a third client's roles (`store_manager`) would show as raw codes | Delete the two entries; show "You", "System" or "AI" from `actor_kind` | S | **fix now** (item 3) |
| B1.2 | The UI calls every outside reference a "position" | `en.ts:137`, `vi.ts:139`, used in `JobHead.tsx:80`, `Jobs.tsx:96` | The seeded third client's word is "Requisition number" (`db/seed/070_third_client.sql`); its job line would read "position 4471" | Print `client.job_ref.label` and the value | S | **fix now** (item 3) |
| B1.3 | The bank module's two extra fields are part of the core screen | `types.ts:68-74` (`grade`, `open`), `en.ts:351,353` ("Grade {grade}, {n} open"), `NewJob.tsx:124,211` | A second client with a list of references and no grade shows the text "{grade}" on every card | Show title and unit; show any other field only when the server sends it, as one ready `detail` line | S | **fix now** (item 3) |
| B1.4 | A client's logo is a file inside the web build | `web/public/brands/carbon_bank.svg`, `silico.svg`; `brand.tsx:19-21` | A new client's logo needs a commit and a deploy. Without it a letter tile shows (this part works) | Serve the logo from the server (a settings row, a route), or accept the letter tile for new clients and say so in `settings` docs | M | fix this week |
| B1.5 | An English plural rule and English fallback words in code | `brand.tsx:33-36` (`unit`, `units`, add "s" or "es") | A client with a Vietnamese unit word and no plural gets "chi nhánhs" | Use the word as sent when no plural is sent; move "unit" to the dictionary | S | fix this week |
| B1.6 | The next-stage word may be missing and the type says it cannot | `types.ts:28` (`next_stage_label: string`); server: `app/api/session.py:97` sends null with no setting; `actions.tsx:30` | A client added with rows only reads "Move to null" in the actions menu | Type it `string \| null`; fall back to a dictionary word | S | fix this week |
| B1.7 | The accent is readable only because both pilots chose a dark colour | `styles.css:3-13`, `:123`; `brand.tsx:11-14` | See B7.1: a light accent gives 2.1 to 1 on buttons and links | See B7.1 | S | fix this week |
| B1.8 | A course word on a product screen | `Cost.tsx:57` ("from the handout") | A client reads about a handout it never saw | Use the label the server sends, nothing else | S | fix this week |
| B1.9 | Old pilot names in code | `NewJob.tsx:18,61` (`'hr'`, `hasHr`), `types.ts:76` (`HrPosition`), `client.ts:96` (`/api/hr-positions`, unused) | The names say "HR" where the product says "outside reference" | Rename to `ref`; delete the alias and the unused call | S | fix this week |
| B1.10 | Pilot unit words in comments | `types.ts:40,42,67`, `brand.tsx:51,56,60` (12 of the 15 the health row counts) | Harmless; they are examples | Reword when the file is next touched | S | accept |
| B1.11 | "Pragmati pilot", "Pilot sign-in" on the sign-in page | `en.ts:79,81,84` | True today: sign-in is a mocked edge | None | - | accept |

**A third client, walked.** Northwind Retail Group, the made-up client the repo already seeds (`fixtures/seed/third_client.json`): regions over stores, reference label "Requisition number" (not required, no list), accent `#8A5A2B`, logo key `northwind`, no module.

- **Sign-in.** It is not on the page (no `sign_in_user` setting), by design. Given the setting, the card renders: name from data, accent from data (white on it is 5.9 to 1), a letter tile "N" because no logo file exists (B1.4).
- **New job.** Fits with no code change. The reference is a typed field named "Requisition number (if there is one)". The unit list is labelled "Region or store" and groups stores under their region.
- **Job page.** The meta line reads "North Region, position 4471" (B1.2). Everything else is data.
- **Screened list.** Fits. Bands, decisions and criteria kinds are the product's words, not a pilot's. The actions menu reads "Move to Interview" from the setting.
- **Activity.** "Who" would show `store_manager` as sent (B1.1).

Result: units, colour, reference label and next stage need no code. Three things do: the word "position", the logo file, and the role column. The web has no check for any of this: the fake holds two clients only (B10).

### B2. One source of shapes (gate row 5)

Compared: `web/src/api/types.ts`, `.agents/docs/architecture/api.md`, three live replies, and the server's shape code at `origin/main`.

| # | Where the screens and the server differ today | Where | What the user sees | Class |
|---|---|---|---|---|
| B2.1 | `Job.description` and `Job.text`: the screens read and save them; the server sends neither and drops `description` on `PATCH` | `types.ts:97-98`, `JobHead.tsx:15,104`; server `app/api/jobs.py:54-68`, `app/core/ops/jobs.py:179-199` | The job description panel is always empty on live, and a save says "the server did not keep this change". In fake mode it works. The UI report says so (its "Needs" list) | fix this week (server, already asked) |
| B2.2 | The actions list: the server sends `move_up, move_down, pass, hold, reject, ...`; the menu reads `move_up` for both directions and `reject` for hold | `actions.tsx:32-35` | Nothing today (every user gets every action). The day the server holds one back, the wrong item greys out | fix this week, S |
| B2.3 | Fields the type calls certain and the server may send as null: `client.next_stage_label`, `idle_minutes`, `job_ref.label` | `types.ts:28,31,33`; `app/api/session.py:97-111` | "Move to null" (B1.6) | fix this week, S |
| B2.4 | Band counts: `api.md` says five (`none` too); the server sends four on the list; the type follows the server | `api.md:209`; `app/api/screening.py:164-168`; `types.ts:196` | CVs with no band yet are in no count (B3.4) | fix this week |
| B2.5 | Live sends more than the types know: `units`, `unit_count` on sign-in users; `db`, `schema` on health; `state`, `fail_code` on the quick look; `name`, `text` on templates; `consent_at` on a run; `{requeued}` from the name route (typed `void`) | live replies; `api.md:301-318` | Nothing. Unused fields | accept |
| B2.6 | Two client files with two copies of the request code, and two `makeJob` and two `patchJob` with different types | `client.ts:34-75`, `calls.ts:27-58`; `client.ts:103,106` against `calls.ts:63-64` | The 401 fix (B3.1) and the background header must be written twice; `calls.ts` never sends `X-Background` | fix this week, S: one `request()` that keeps `field`; delete the copies |

Why this matters more than its size: the client casts every reply (`return json as T`), so a renamed field is a blank page at run time, not a build error (B3.2 shows it).

**The smallest path to generated types and a typed client.**

1. **Today, no server change (S).** Save 8 real replies from the API tests (`Session`, `Job`, the screened list, `Run`, `RunItem`, the quick look, the CV text, `Event`) into `tests/api/recorded/`. A script writes each as a TypeScript literal typed with the shape from `types.ts` and runs `tsc`. A missing, renamed or null field then fails the health command. This would have caught B2.1 and B2.3.
2. **Server (M, already on the server gate's list).** Response models for those 8 shapes; dump the OpenAPI document at build time (no public route needed).
3. **Web (S).** `openapi-typescript` in the root tooling package writes `web/src/api/schema.d.ts`; `types.ts` becomes re-exports, so no screen import changes. Health row: regenerate and compare.
4. **Web (S to M).** `request()` takes the path and method from the generated `paths` type. The fake's route table is typed against the same file, which removes its `any` and makes fake drift a build error.

### B3. Data fetching and state (gate row 8)

How it works: `useLoad` (load once per dependency change, with a "still wanted" flag), `usePoll` (a fixed timer, skipped while the tab is hidden). Four timers: a drafting job every 3 s (`JobPage.tsx:12`), a live run on the job page every 5 s (`Screened.tsx:34`), a run page every 4 s with 2 requests (`RunPage.tsx:18-21`), the runs list every 5 s (`Runs.tsx:26`). Each stops when nothing runs. The shell and the bell read again on every page change, not on a timer.

| # | Finding | Where | Why it matters | Smallest fix | Effort | Class |
|---|---|---|---|---|---|---|
| B3.1 | A 401 is not handled anywhere | `client.ts:70-73`, `kit.tsx:112-129`, `session.tsx` (no listener) | Run: after the session ends, the page says "This did not load. Your session ended. Sign in again to continue." with a "Try again" button that can never work; the sidebar still shows the user. The bank's idle limit is 15 minutes, so this is a daily event. Read, not run: timers throw the 401 away, so a page with a timer looks live but is frozen | In `request()`: on 401 call one `onSignedOut` hook; the session provider clears itself and goes to `/sign-in?next=`; `usePoll` stops | S | **fix now** (item 2) |
| B3.2 | No error boundary (a wrapper that catches a crash in drawing a page) | `main.tsx:28-62`, `shell.tsx:62` | Run: with one field of `GET /api/home` renamed, the whole app is blank: 0 elements, 0 words, and a reload lands on the same page. With casts instead of checks (B2), any reply the types did not expect does this | One boundary around `<Outlet>` showing the `Failed` panel with "Reload" and "Go to Home"; one around the app | S | **fix now** (item 1) |
| B3.3 | The screened list is not read again when a run ends | `Screened.tsx:35-39`: the effect returns early once no run is live | Read: the list refreshes on each change while the run is live, but the CVs finished in the last 5 seconds never arrive, and the job head's counts never change, until the user acts | When the live run goes away, refresh the list and the job once | S | fix this week |
| B3.4 | CVs with no band are in no count, and a job that holds only such CVs says "no CVs yet" | `Screened.tsx:67,116`; server sends 4 bands | Read: after the AI budget stops ("new CVs wait unscreened") the recruiter is told to upload again | Use `meta.total` (unfiltered) or `job.counts.cvs` for "All" and for the empty test | S | fix this week |
| B3.5 | After a move or a decision only the row changes | `Screened.tsx:64`; the server counts by the person's band (`app/api/screening.py:164`) | Read: the band strip shows the old numbers, and a row stays in a band filter it no longer matches | Refresh the list after a save | S | fix this week |
| B3.6 | The list refresh that the timer causes is sent as a person's request | `Screened.tsx:37` then `:44` (no `X-Background`) | Read: an open job page with a live run keeps the session alive for the whole run, against `api.md` section 1 | Wrap that refresh in `inBackground` | S | fix this week |
| B3.7 | Timers throw failures away and never slow down | `JobPage.tsx:12`, `Screened.tsx:34`, `RunPage.tsx:19-20`, `Runs.tsx:26` (`() => {}`) | Good during a 30-second deploy (the page recovers by itself). Bad when the server is down for long: one request every 3 to 5 seconds per open tab, for ever, and nothing tells the user | In `usePoll`: double the wait after each failure up to 60 s, show "not updating" after 3, reset on success, refresh at once when the tab shows again | S | fix this week |
| B3.8 | A timer's reply can overwrite a newer view | `RunPage.tsx:18-21`, `Runs.tsx:26` (`.then(items.set)` with the old filter and page) | Read: click "Problems" while a poll is in flight and the "All" rows land in the Problems view until the next tick | Give `useLoad` a `refresh()` that reuses its own "still wanted" flag; timers call that | S | fix this week |
| B3.9 | Home waits for three calls and shows only one failure | `Home.tsx:17-18` | Read: if the jobs or runs call fails, the first page is a grey skeleton for ever | Show `Failed` for any of the three | S | fix this week |
| B3.10 | Home crashes on an empty chart series | `Home.tsx:168` (`days[0].day`) | Read: with B3.2, a blank app | Guard the empty list | S | fix this week |
| B3.11 | A session check that fails for any reason counts as "signed out" | `session.tsx:20-25` | Read: a 502 during a deploy sends a signed-in user to the sign-in page | Only a 401 means signed out; anything else shows "the server is not answering" with retry | S | fix this week |
| B3.12 | The upload page shows success when closing the run failed | `Upload.tsx:73-77,82` | Read: the "files accepted" page has no place for the error; the run stays open until the server's 10-minute rule | Show the error on that page | S | fix this week |
| B3.13 | A new job from a file is two calls with no way back | `NewJob.tsx:91-102` | Read: if the file upload fails, the job already exists; pressing "Create job" again makes a second one | After the job exists, go to its page and retry the file there | S | fix this week |
| B3.14 | Lists that fail quietly | tags (`Screened.tsx:28`, `Library.tsx:18`, `Settings.tsx:16`, `actions.tsx:81`), sources (`Upload.tsx:22`, `Screened.tsx:27`), templates (`NewJob.tsx:158`), job titles (`Activity.tsx:94`) | Read: an empty select or "0 tags" with no reason; on Upload the user cannot pick a source and is told to pick one | Show one line "the list did not load" with retry beside the field | S | fix this week |
| B3.15 | The quick look and the CV text are kept for the life of the tab, never refreshed | `QuickLook.tsx:12`, `CvReader.tsx:10` | Read: after a screen-again the "also on" list and bands in the panel are old | Clear on sign-out (B9.2) and after a run ends; cap at 50 entries | S | fix this week |

What the user sees, by answer:

| Answer | Sees |
|---|---|
| 401 | The page's error panel with the server's sentence and a "Try again" that loops. No return to sign-in (run) |
| 404 | "Nothing found." and a link back. Good (run) |
| 5xx with a JSON body | The server's sentence, in English, with "Try again" |
| 502 during a deploy | "Something went wrong on the server. Try again in a minute." in English; timers recover silently; a fresh load goes to sign-in (B3.11) |
| No network | "The server is not answering..." in English |
| A reply with an unexpected shape | A blank app (B3.2) |

Four states per screen: Jobs, Runs, a run, the CV library, AI cost, AI check and Activity use `Show` and have all four. Missing: Home (errors of two of three calls), Settings (no loading and no error for three lists), New job (templates), Upload (sources).

### B4. Structure (gate row 10)

| # | Finding | Where | Why it matters | Smallest fix | Effort | Class |
|---|---|---|---|---|---|---|
| B4.1 | Three screens do fetching, state and layout in one component | `Screened.tsx` (367 lines, 10 states, its own loader, a timer, filters, the list, the row), `NewJob.tsx` (345 lines, 14 states, three ways to make a job), `Upload.tsx` (230 lines, 10 states, the send queue inside the component) | Each new filter or field touches every part; the send queue cannot be tested without a browser | Pull out `useApplications(jobId, filter)` and `useUploadQueue(files)` as hooks; leave the layout | M | fix this week |
| B4.2 | The same loader written four times | `kit.tsx:60-79`, `Screened.tsx:41-56`, `QuickLook.tsx:13-35`, `CvReader.tsx:12-32` | B3.1, B3.7 and B3.8 must be fixed in four places | One `useLoad` with an optional cache key | S | fix this week |
| B4.3 | Other copies | The quick-look head and tabs (`QuickLook.tsx:52-83`, `Library.tsx:107-129`); stage words three times (`kit.tsx:29` unused, `RunPage.tsx:8`, `Activity.tsx:7`); band words (`Home.tsx:177-182` against `kit.tsx:18`); the result order (`Screened.tsx:342`, `QuickLook.tsx:46`); `cap` (`brand.tsx:70`, `NewJob.tsx:339`); the search delay (`Screened.tsx:220-230`, `Library.tsx:22-28`) | Words drift between screens | One of each in `ui/` | S | fix this week |
| B4.4 | Dead code | 7 of 37 calls in `client.ts` have no user: `health`, `units`, `hrPositions`, `makeJob`, `patchJob`, `application`, `cvFileUrl` (the download route the owner asked not to offer). Also `STAGE_LABEL` (`kit.tsx:29`), the `Stage` import (`kit.tsx:4`), `HrPosition`, `PickUser.can`, an empty `{( ... )}` wrapper (`Cost.tsx:98,129`), 9 personas in the fake data that the product no longer has | A reader cannot tell what is live; `cvFileUrl` invites a download link back | Delete | S | fix this week |
| B4.5 | The fake is a second back end, written by hand | `fake/server.ts` 560 lines and 86 `any`; `scripts/make-fake.mjs` 524 lines, untyped; `fake/data.json` 1.35 MB in git, rewritten whole on each change (2 commits so far) | It already disagrees with the real server (B2.1: descriptions work only in the fake), and nothing reports it. Every screenshot and every future flow test stands on it | Step 4 of B2 (type its route table from the generated shapes). Until then count its `any` in the health row. Build `data.json` in `predev:fake` and CI instead of keeping it in git, if the generator's output is the same on every run | M | fix this week |
| B4.6 | `kit.tsx` holds eight unrelated things | `kit.tsx` (338 lines): words, formatters, two hooks, four states, chips, the menu, the dialog, the toast | Every screen imports it; it will pass 400 lines next round | Split in four files when next touched: `words`, `format`, `load`, `overlay` | S | fix this week |
| B4.7 | The screenshot script in git signs in as personas the product dropped | `web/scripts/shots.mjs` (`cb-branchmgr-bao`, ...); the UI report used `.agents/local/ui3/shots3.mjs`, which is not in git | The tool that proved the last round cannot be run from a clean clone | Commit the script that was used; delete the old one | S | fix this week |
| B4.8 | The translate function `t` is hidden by loop names | `Screened.tsx:298`, `Library.tsx:79`, `Settings.tsx:37`, `NewJob.tsx:67`, `Home.tsx:53` | The next edit that calls `t('...')` inside that loop calls a tag object | Rename the loop names; ESLint `no-shadow` | S | fix this week |
| B4.9 | `styles.css` is one file of 679 lines | `web/src/styles.css` | It is in clear sections and one token block. Past about 1,000 lines, split by screen | None now | - | accept |
| B4.10 | Five menu items that do nothing ("later") | `actions.tsx:30,37,38,41` | They show the plan. They also teach users that grey items never work | Remove before a client sees it | S | accept for the demo |

### B5. Accessibility and input

What is sound: every action has a button or a link; the actions menu opens from a button, a right click and Shift+F10, with arrow keys; band, result and status marks carry words, not only colour; inputs have labels; reduced motion is honoured in CSS and in the two script animations; `lang` on the page follows the switch.

| # | Finding | Where | Why it matters | Smallest fix | Effort | Class |
|---|---|---|---|---|---|---|
| B5.1 | Dialogs do not hold the keyboard | `kit.tsx:290-314` | Run: with the tags dialog open, 12 of 14 Tab presses landed on the page behind it. `aria-modal` says the opposite | The native `<dialog>` with `showModal()`: holds focus, closes on Escape, makes the page behind inert | S | fix this week |
| B5.2 | Closing the menu or a dialog opened from it loses the place | `kit.tsx:275-278,299` | Run: after Escape, focus is on `<body>`; a keyboard user starts again from the top of a 50-row list | Remember the opener in `useCvActions`; focus it on close | S | fix this week |
| B5.3 | The quick look opens far from the keyboard | `Screened.tsx:205-211` | Read: the panel comes after the list, so reaching it from row 1 takes about 100 Tab presses. Nothing is announced | Move focus to the panel's heading on open; back to the row on close | S | fix this week |
| B5.4 | The tag box does not say which option is marked | `TagPicker.tsx:65-101` | Arrow keys move a visual mark only; a screen reader hears nothing. Options hold buttons, which is not allowed inside an option | `aria-activedescendant` on the input, an id per option, no inner button | S | fix this week |
| B5.5 | Tabs that are also toggles | `QuickLook.tsx:76-83`, `Library.tsx:122-129` (`role="tab"` with `aria-pressed`, no tab panel) | Mixed roles; lint error | Keep them as two toggle buttons in a group, as the theme switch does | S | fix this week |
| B5.6 | "Choose files" shows no focus ring | `styles.css:100` (`.sr`), `Upload.tsx:186-189`, `NewJob.tsx:293-296` | Read: focus is on a hidden 1 px input; the visible label is not marked | `.sr:focus-visible + label { outline: ... }` | S | fix this week |
| B5.7 | Colour is the only signal in two places | The fit bar in the jobs list (`kit.tsx:156-164`: no text, a mouse-only `title`); new lines in the bell (`Bell.tsx:104`) | A colour-blind or keyboard user gets nothing | An `aria-label` with the four counts; a "new" word for screen readers | S | fix this week |
| B5.8 | No page structure for a screen reader | `shell.tsx:56` (`<div class="main">`, no `<main>`), no skip link, the tab title is always "Pragmati", nothing moves or speaks on a page change | Every page change is silent | `<main>`, set `document.title` per page, focus the `h1` on a route change | S | fix this week |
| B5.9 | Switching language resets focus and the page | B6.2 | - | - | - | - |
| B5.10 | `autoFocus` in four places; mouse-only handlers on three plain elements | lint list: `Library.tsx:47`, `JobHead.tsx:56`, `actions.tsx:135`, `TagPicker.tsx:76`; `Home.tsx:149,157`, `Screened.tsx:249`, `Upload.tsx:173` | Each has a keyboard path beside it, and the focus is wanted where it is | None | - | accept |

### B6. Languages

How it works: one flat dictionary per language, 378 keys, keys typed from `en.ts`; `vi.ts` must hold every key or the type check fails (run: 0 missing, 0 extra). `t(key, {slots})`; `tn` picks `.one` or `.other`. Each language is its own file, loaded on demand. Numbers in slots and dates use the chosen locale. A missing key at run time shows the key itself.

| # | Finding | Where | Why it matters | Smallest fix | Effort | Class |
|---|---|---|---|---|---|---|
| B6.1 | 8 of 13 screens are English only | Home, Upload, Runs, a run, AI cost, AI check, Activity, Settings: 150 text nodes typed in the markup (run, lint rule `react/jsx-no-literals`), plus sentences built in code that the rule does not see (21 event sentences in `Activity.tsx:36-86`, the "Needs you" lines in `Home.tsx:117-135`). The translated screens have 0. The UI report says the same | A Vietnamese user's first page (Home) and the upload step are English | Move them to the dictionary. Before that, add the count to the health command so it only goes down | M | fix this week |
| B6.2 | Changing the language rebuilds the whole app | `i18n/index.tsx:53-65` (`key={cur}`) | Run: text typed into the new-job form is gone after a click on "VI". An upload in progress loses its page | Hold the language in the top component's state and re-draw without the key, so state survives | S to M | fix this week |
| B6.3 | Text the UI shows but does not own stays English | Every `error.message` (`kit.tsx:116`, and 16 places that show `e.message`), the client's own two fallback sentences (`client.ts:60,72`, `calls.ts:39,55`, `Upload.tsx:66,75`), run item notes (`RunPage.tsx:148`), unit words, the reference label, template and tag names | A Vietnamese screen with English errors and "6 main branches và 8 departments" | Word errors by `error.code` in the dictionary, falling back to the server's sentence; move the fallbacks to the dictionary. Client words: accept, or let a setting hold a word per language | M | fix this week (errors), accept (client words) |
| B6.4 | Four places ignore the chosen locale | `motion.tsx:9` and `kit.tsx:56` (`'en'`), `Home.tsx:142` (`'en-GB'`), `sameName.ts:31` (the browser's own) | In Vietnamese the band strip says "1,000" and the sentence beside it "1.000" | Use `locale()` | S | fix this week |
| B6.5 | Money and durations are built by hand | `kit.tsx:47-53` (`$` + digits, "min", "s", "h") | Fine for US dollars; "5 min 3 s" is not Vietnamese | `Intl.NumberFormat` with `currency`; dictionary words for the units | S | fix this week |
| B6.6 | Lists and phrases joined from pieces | `brand.tsx:49-50` (", " and "and"), `NewJob.tsx:341-345`, `JobHead.tsx:78-83`, `Screened.tsx:86` | Works for English and Vietnamese. A language with another order or other commas needs code | `Intl.ListFormat` for the lists; whole sentences as keys | S | accept until a third language |
| B6.7 | A third language means edits in five places, and plurals have two forms only | `i18n/index.tsx:7,20,31,36,38`, `prefs.tsx:41-46` | Languages with more plural forms cannot be written | One table of languages (code, name, locale, loader); `Intl.PluralRules` in `tn` | S | fix this week |
| B6.8 | An unknown code from the server shows as nothing | `kit.tsx:11-17` (a new run kind or stage reads blank) | A new server value makes an empty cell with no clue | Fall back to the code with spaces | S | fix this week |

A script that finds untranslated strings: the lint rule above gave the 150 with no false hit after 22 punctuation marks were allowed. Add it as a health row (C3). Two more cheap checks from the same data: values that are the same in both files (3 today: an empty one, "AI", "{n} CV") and slots that differ between the files (1: `nj.nextTpl.one`, harmless).

### B7. Themes and style

What is sound: one token block (`styles.css:3-77`), a dark block that overrides the same names (`:629-672`), the client accent through one variable (`--brand`) with derived tints by `color-mix`, font sizes through tokens with nothing under 14 px (run: the smallest value in the file is 14 px), 1 `!important` (reduced motion).

| # | Finding | Where | Why it matters | Smallest fix | Effort | Class |
|---|---|---|---|---|---|---|
| B7.1 | Contrast holds by the pilots' choice of colour, not by construction | `styles.css:5-6,123` (links are the accent itself; buttons are white on the accent) | Run: I computed 18 text and background pairs in both themes. Carbon Bank, Silico and Northwind pass all. A light accent (amber `#F59E0B`, sky `#38BDF8`) fails 6: links 2.1, white on buttons 2.1, the focus ring 2.1, pressed tabs 3.1 | In `brandVars`: if white on the accent is under 4.5, darken the accent in steps until it passes, and set `--act` and `--act-fill` from that. Or refuse such a colour when the setting is saved | S | fix this week |
| B7.2 | Nothing checks contrast again when a token changes | comments in `styles.css` carry the ratios by hand | The next colour edit can break the owner's rule with no signal | The 18-pair script as a health row (C3). It is 60 lines and needs no browser | S | fix this week |
| B7.3 | 7 colours outside the tokens | `styles.css:234,246,441` (`#6cc9a4`, the "good" band bar, three times, the same in the dark theme), `:153,164` (`#e4eaef`), `:173`, `:169` | The good band's bar does not change with the theme | Tokens `--good`, `--side-ink` | S | fix this week |
| B7.4 | 120 inline `style={{...}}` in the screens, mostly spacing | `grep -c "style={{" web/src` | They block a strict content policy for styles (B9.4) and scatter spacing values | Utility classes for the 5 common ones (`mt-8`, `gap-6`, max widths) | M | accept for now |
| B7.5 | No layout for a narrow window | 0 width rules in `styles.css` | A recruiter's laptop at 1366 px is the design size (the screenshot run checks it) | None | - | accept |

### B8. Performance and build (gate row 11)

| # | Finding | Where | Why it matters | Smallest fix | Effort | Class |
|---|---|---|---|---|---|---|
| B8.1 | The 300 kB line will break at the next round | Run, with the libraries split out: React 142 kB, the router 23 kB, the app's own code **115 kB**. Only the last part grows: 264 to 281 kB in one day leaves 19 kB | The line measures two things that do not move and one that does | Split the libraries into their own chunk (`manualChunks`, 6 lines) and load six pages on demand (`React.lazy`: AI cost, AI check, Activity, Settings, Runs, a run). Then set the line on the gzip size of what the first page loads: 101 kB today (script 86, words 5, CSS 10) | S | fix this week |
| B8.2 | The upload page draws every file on every change | `Upload.tsx:54-70,204-211` | Read: 1,000 files give 1,000 rows redrawn about 2,000 times, two million row draws, while the browser also sends files | Show counts and the last few lines; list only the refused files | S | fix this week |
| B8.3 | Lists of 1,000 CVs | Every list is paged by the server, 50 a page: jobs, runs, run files, the screened list, the library, activity | 1,000 CVs are 20 pages; no long list is drawn. No list is virtualised, and none needs it | None | - | accept |
| B8.4 | Three lists are not paged and grow with the client | Outside references as cards and as a select (`NewJob.tsx:122,206`), templates as cards (`:242`), all tags loaded for the box (`api.tags()`) | 6 references and 8 templates today. 300 open positions would be 300 cards. The tag box is fine at 490 tags (read: it tidies 490 short names per key press and draws 8; not timed) | A search box over references past 20; accept for tags | S | accept until a client has 50 |
| B8.5 | Every page change asks for 200 events to draw a count | `Bell.tsx:10,48` | The largest request of every navigation, to show at most 15 lines | Ask with `after=<last seen>` (the route has it) for the count; load the 15 lines when the panel opens | S | fix this week |
| B8.6 | A missing file under `/assets/` answers 200 with the front page, cacheable for a year | `deploy/Caddyfile:55-58`; live: `content-type: text/html`, `cache-control: public, max-age=31536000, immutable`, edge `HIT` | After a deploy, a tab on the old build that switches language asks for the old words file, gets HTML, and the switch fails without a word. The edge keeps the wrong answer for a year | Serve `/assets/*` with no fallback (404); catch a failed word-file load and offer a reload | S | fix this week |
| B8.7 | Extra requests | Activity loads 200 jobs to print titles the events already carry (`Activity.tsx:94-95`, `job_title`); Home loads 50 jobs and 20 runs to work out "Needs you" in the browser (`Home.tsx:14-15,117-135`), which is wrong past 50 jobs | Rules that belong to the server live in a screen | Use `e.job_title`; move "Needs you" to `GET /api/home` | S, M | fix this week |
| B8.8 | The pointer glow measures every card on every mouse move | `motion.tsx:43-48` | Read: with 30 template cards, 30 layout reads per move | Measure only the card under the pointer | S | fix this week |
| B8.9 | 54 font files, most for scripts nobody uses | `main.tsx:3-7` (Cyrillic, Greek and more) | Loaded only when needed, so the cost is build size: fonts are about 0.8 MB of the 1.19 MB | Import the `latin`, `latin-ext` and `vietnamese` subsets only | S | accept |

The one thing most likely to hurt at 10 times the code: reply shapes typed by hand and cast, with no error boundary. The check is B2 step 1 and the flow tests in B10.

### B9. Security in the browser

What is sound. The session is a cookie that scripts cannot read; nothing about it is in script storage. Every change carries `X-Requested-With`. CV text, quotes, names and the job description reach the page as text only: 0 uses of `dangerouslySetInnerHTML` or `innerHTML`, and the reader prints each line as a text node (`CvReader.tsx:46-49`). No link is built from data: 0 `href=`; every link is an in-app route made from an id. The logo key and the accent are checked against a pattern before use (`brand.tsx:8,19`). Nothing is downloaded: 0 blobs, 0 object URLs, 0 `download` attributes, no service worker. The browser keeps four small things: the language, the theme, the time the bell was last opened (per user code), and up to 20 ids of jobs made in this tab. API replies carry `no-store`.

| # | Finding | Where | Why it matters | Smallest fix | Effort | Class |
|---|---|---|---|---|---|---|
| B9.1 | The page after sign-in comes from the address bar, unchecked | `SignIn.tsx:39` (`nav(sp.get('next'))`) | Run: three hostile values (`//example.com`, `/\example.com`, a full address) did not leave the site; the backslash one leaves the user stuck on sign-in. The router version in use has an open advisory for a redirect through this same call (part A, `npm audit`), so other values may work where my three did not | Accept only a value that starts with one `/` and holds no `\`; else `/` | S | fix this week |
| B9.2 | CV text read in the tab stays in memory after "Switch client" | `QuickLook.tsx:12`, `CvReader.tsx:10` (two maps, never cleared) | The owner asked that CVs are not kept on the machine. The maps die with the tab, and another client never lists the same ids, so nothing leaks on screen. But a cached entry is shown without asking the server again | Clear both in `signOut` | S | fix this week |
| B9.3 | `react-router` 6.30.6 has 4 open advisories (1 rated high) | `web/package-lock.json` | One is the redirect in B9.1; the others need server rendering, which this app does not use | Fix B9.1 now; plan the move to version 7 | M | fix this week |
| B9.4 | No content security policy (a header that says which scripts and styles may run) | live headers of `/` and `/api/*`; `deploy/Caddyfile:17-24` | Today no data reaches the page as HTML, so nothing is open. The policy is the second lock if that ever changes | `default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'`. The edge adds its own script to the page; allow it or turn that feature off | S | fix this week (infra) |
| B9.5 | Ids from the address bar go into API paths as they are | `client.ts:102-133` (`/api/jobs/${id}`) | Read: `/jobs/..%2Fsession` asks for `/api/session`. Reads only on load; low | `encodeURIComponent` on every id in a path | S | fix this week |
| B9.6 | The client still knows the download address | `client.ts:133` (`cvFileUrl`, unused) | One line away from a download link the owner asked not to have | Delete (B4.4). The route itself is the server's question | S | fix this week |
| B9.7 | Reading the browser's storage can throw | `i18n/index.tsx:38`, `prefs.tsx:9`, `Bell.tsx:44` | Read: with storage blocked, `startLang` throws and the app never draws | One `try` around the three reads | S | fix this week |

### B10. Tests (gate row 3)

No screen test runs in CI. The five flows that most deserve one, each a keyboard-and-click walk in a headless browser against the fake build:

1. **Sign in and stay signed in.** Each client card opens Home; "Switch client" returns; a session that ends mid-page goes back to sign-in and returns to the same page after it (B3.1).
2. **New job to confirmed.** From pasted text: wait for the draft, edit one line, move one to nice-to-have, confirm, land on the empty screened list. A refusal from the server shows beside its field.
3. **Upload to list.** Three files, the accepted page, the live strip on the job page, and the list and counts are right when the run ends (B3.3).
4. **Screened list by keyboard only.** Filter by band, open the quick look, read the CV, open the menu with Shift+F10, move up with a reason, Ctrl+Enter; the row, the counts and the focus are right after (B3.5, B5.1 to B5.3).
5. **The third client, in Vietnamese and the dark theme.** Northwind from `fixtures/seed/third_client.json` added to the fake: sign in, new job, job page, screened list. Pass lines: no pilot word, no "null", no "{", no English sentence from the dictionary's screens, the primary button at 4.5 to 1 or better, and typed text survives a language switch (B1, B6.2, B7.1).

Each walk also fails on any page error (this alone catches B3.2) and can run `axe-core` on each page it visits.

How to run them in CI in under two minutes: `npm run build:fake --prefix web` (3 s), `npx vite preview --port 4173` on that build, then one Playwright file in `tests/ux/` (Playwright is already installed there; cache its browser between runs). The fake answers in 90 to 160 ms and a fake run moves 2 files a second, so the five walks take about 40 seconds in one browser. A new CI job `screens`, required like `health`.

## The stack review's web findings, one by one

| # in `stack-review.md` | Finding | State now |
|---|---|---|
| 2 | The API contract is typed by hand and validated nowhere | **Open, a little worse.** `types.ts` 265 to 281 lines; a second client file; the fake 517 to 560 lines. The server gate found 0 response models and the API document turned off |
| 2 | The client casts the reply (`client.ts:43,62,74`) | **Open.** A fourth cast in `calls.ts:57` |
| 3 | The TypeScript check is run by nothing | **Closed.** Health row 1, the pre-commit hook and CI |
| 7 | `eslint-disable` comments with no ESLint | **Open.** 4 comments, still no linter |
| 8 | Tooling in untyped JavaScript (`web/scripts`, 606 lines then, 616 now) | **Open, held by a ceiling.** 164 errors, ceiling 166 |
| 11 | `noUncheckedIndexedAccess` off | **Worse in `web/`.** 33 errors then, 44 now (35 outside the fake). `exactOptionalPropertyTypes`: 17 then, 24 now |
| table | `any`: 74, all in the fake | **Worse.** 86, and the health row does not count the fake |
| table | `as` casts: 30 lines | **Worse.** 51; ceiling 54 |
| table | Front-end tests: 0 | **Open.** 0 |
| plan 8 | Generate `schema.d.ts` from the API document | **Not done** |
| plan 10 | ESLint in a root dev package | **Not done** |
| could not check | Dead code in `web/` | **Checked now.** B4.4 |
| could not check | Whether the fake data is in the real build | **Closed.** It is not |

## (a) The ten to fix first

1. An error boundary around the pages and around the app (B3.2).
2. One handler for 401 in the client, the session and the timers (B3.1, B3.11).
3. Remove the pilot words the UI writes: the role names, "position", "Grade ... open" (B1.1 to B1.3).
4. Make the screened list tell the truth: refresh when a run ends and after a decision; count CVs with no band (B3.3 to B3.6).
5. One client file, then a contract check from recorded replies, then generated types (B2, B2.6).
6. Five headless walks on the fake build in CI, with the third client in the fake (B10).
7. The other 8 screens in the dictionary, a count that only goes down, and a language switch that keeps the page (B6.1, B6.2, B6.3).
8. Contrast by construction for any accent, checked by a script; the logo from the server (B7.1, B7.2, B1.4).
9. Keyboard and focus: native dialog, focus back to the opener, the quick look, the tag box (B5.1 to B5.4).
10. Build and serving: libraries in their own chunk and six pages on demand; 404 for a missing asset; a slower timer after failures (B8.1, B8.6, B3.7).

## (b) Standing checklist for gate 3 on the screens

To paste into `.agents/checks/gates.md` (rerun on every report that touches `web/`):

1. Clean worktree of `origin/main`; `cd web && npm ci && npx tsc --noEmit && npm run build`; `node tests/checks/health.ts`. Paste the web rows against their ceilings and against zero, and the gzip size of the first page's files.
2. `grep -rnE "carbon|silico|bank|branch|\bpod|position|grade|manager" web/src --include=*.ts --include=*.tsx | grep -v "src/fake/" | grep -vE "^\S+:\s*(//|\*|/\*)"`: every hit is a word the UI writes for one client. Then walk the seeded third client through sign-in, new job, the job page and the screened list in fake mode.
3. For each field a changed screen reads: find it in the server's shape code (`app/api/*.py`), not only in `api.md` or the fake. A field only the fake sends is a finding.
4. `grep -rnE "\(\) => \{\}\)|\.catch\(\(\) =>" web/src | grep -v src/fake`: each thrown-away failure needs a reason. For each timer (`grep -rn usePoll web/src`): what stops it, what a 401 does, what ten failures in a row do.
5. In fake mode, end the session (`sessionStorage.removeItem('fakeUser')`) and click a menu entry; rename one field in one reply. The first must land on sign-in, the second on an error panel. A blank page is a fix-now.
6. For every action in the diff: what on the page is stale after it (counts, lists, the side panel)? For every list: is it paged, and what happens at 1,000 rows?
7. Keyboard only, on each changed screen: reach every action, open and close every menu, dialog and panel, and say where focus is after each close. Tab 15 times inside an open dialog: 0 presses may leave it.
8. `grep -L "from '.*i18n'" web/src/screens/*.tsx web/src/screens/job/*.tsx`: screens with no dictionary. Switch to Vietnamese on each changed screen: any English sentence that is not client data is a finding. Type into a form, switch language: the text must stay.
9. Run the contrast script over the tokens for every seeded accent and one light test accent, in both themes: 0 pairs under 4.5 to 1. `grep -nE "font-size:\s*(1[0-3]|[0-9])px" web/src/styles.css`: 0 lines.
10. `grep -rnE "dangerouslySetInnerHTML|innerHTML|href=|createObjectURL|download|localStorage|sessionStorage" web/src | grep -v src/fake`: nothing new without a reason. `curl -sI <live>/assets/none.js`: not `text/html`. Read each `CLAUDE.md` beside a changed file: one sentence that is no longer true is a finding.

## (c) Rows to add to `tests/checks/health.ts`

| # | Row | How | Today | Pass line |
|---|---|---|---|---|
| 1 | Error boundary exists | `getDerivedStateFromError\|componentDidCatch` in `web/src` | 0 | 1 or more |
| 2 | One 401 handler | `status === 401` in `web/src/api/` | 0 | 1 or more |
| 3 | Text typed in markup | JSX text nodes with a letter, in `web/src/screens` and `web/src/ui` (the lint rule, or a pattern over `>text<`) | 150 | ceiling, only down, then 0 |
| 4 | Screens with no dictionary | `.tsx` under `web/src/screens` that do not import `i18n` | 8 | ceiling, only down |
| 5 | Pilot words in screen strings | the row's present pattern plus `position\|grade\|handout\|manager`, over string and dictionary values, comments left out | 3 in `Activity.tsx:17`, plus 3 dictionary lines the pattern does not know yet | 0 |
| 6 | Failures thrown away | `() => {})` as a rejection handler, and `.catch(() =>`, outside the fake | 8 | ceiling, only down |
| 7 | `any` in the fake | the `ts.any` pattern over `web/src/fake/` | 86 | ceiling, only down |
| 8 | Index-safe types in the screens | `tsc --noUncheckedIndexedAccess` errors outside the fake | 35 | ceiling, only down |
| 9 | First-page size | after `npm run build`: gzip bytes of `index-*.js` + `en-*.js` + `index-*.css` | 101 kB | ceiling 110 kB |
| 10 | Long files | `.ts` and `.tsx` in `web/src` over 300 lines, dictionaries left out | 4 (`fake/server.ts` 560, `Screened.tsx` 367, `NewJob.tsx` 345, `kit.tsx` 338) | ceiling, only down |
| 11 | Calls nobody uses | keys of `api` and `calls` with no use outside `web/src/api/` | 7 | 0 |
| 12 | Locale written in code | `toLocale*String(` with `'en...'` or with no argument, outside `i18n/` | 4 | 0 |
| 13 | Colours outside the tokens | hex values in `styles.css` outside the two token blocks, other than `#fff` and `#000` | 7 | 0 |
| 14 | Contrast | the 18 token pairs, both themes, every seeded accent and two light test accents | 12 fails, all on the light test accents | 0 |
| 15 | Contract | recorded replies compile against `types.ts` (B2 step 1) | cannot run yet | 0 errors |
| 16 | Accessibility lint | `jsx-a11y` strict errors (needs ESLint in the root tooling package) | 17 | ceiling, only down |
| 17 | Shipped packages with a known hole | `npm audit --omit=dev --prefix web`, high or worse | 1 | 0 |
| 18 | Missing asset answers 404 | in `scripts/deploy-check.mjs`: the content type of `/assets/none.js` is not `text/html` | fails | passes |

Rows 3, 16 and the hooks rule need the linter; the others are a pattern or a short script and can go in today.

## Verdict by gate row

| # | Check | Result | Class |
|---|---|---|---|
| 1 | Types | screens 0 errors; 86 `any` in the fake, uncounted; 51 casts under a ceiling | fix this week |
| 2 | Lint | no ESLint; 283 errors in screens when run by hand, 36 of them about promises and accessibility | fix this week |
| 3 | Tests | 0 for the screens; nothing in CI opens a page | fix this week |
| 4 | Dependencies | locked; 1 high advisory in a shipped package | fix this week |
| 5 | One source for shapes | 36 by hand, 4 added since the stack review, 1 screen feature that only the fake serves | fix this week |
| 6 | General core | conditions on a client 0; pilot words written by the UI in 3 places | **1 fix now** (item 3) |
| 7 | Boundaries | screens call only `api/`; "Needs you" is worked out in a screen (B8.7) | fix this week |
| 8 | Errors handled | no 401 handling; no error boundary; 8 failures thrown away | **2 fix now** (items 1, 2) |
| 9 | Deploy and run | a missing asset answers the front page, cached a year; no content policy | fix this week |
| 10 | Maintainability | 3 components that do everything; 4 copies of the loader; 7 dead calls; 4 files over 300 lines | fix this week |
| 11 | Growth | named: shapes cast with no boundary. Checks proposed: C15 and the five walks | written |

Fix-now items:

1. **One unexpected field in one reply blanks the whole app.** No error boundary anywhere (`main.tsx:28-62`, `shell.tsx:62`). Shown by a run. UI. S.
2. **A session that ends leaves the user on a "Try again" that cannot work, and timers freeze without a word.** No 401 handling (`client.ts:70-73`, `session.tsx`, `kit.tsx:82-92`). Shown by a run. UI. S.
3. **The UI writes pilot words.** Role names (`Activity.tsx:17`), "position" for every client's reference (`en.ts:137`, `vi.ts:139`), the bank's "Grade" and "open" in the core form (`en.ts:351-353`, `NewJob.tsx:124,211`). UI. S.

GATE 3: FAIL (3 fix-now items)
