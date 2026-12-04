# Report: UI owner, round 002 wave 5 (ui4)

Brief: `ui4-brief.md`, plus the orchestrator's note to fix the failed items of `ui3-gates.md` in the same pass. The pass was kept short because usage is near the owner's pause line.

Commits:

- `76d09c2`: the three fix-now items, plus item 9.
- `ff9fc98`: the gate 1 and 2 items on ui3.

Both are on `main` with CI green; live results are below. Items 4 to 8 and 10 are left (see the end).

## Check results

### The three fix-now items: fail before, pass after

The checks are scripts in `.agents/local/ui4/`. "Before" is the live site on `bf3daf4` (the old code), with each fault made by intercepting the network. "After" is fake mode on this tree, with the fault made by the fake's hooks (`fakeBreak` renames every field of one reply; dropping `fakeUser` makes every call answer 401). The same script runs on live after the deploy (see "Live").

```
$ node .agents/local/ui4/fixnow.mjs https://pragmati-demo.vad37.com     # before: bf3daf4
1 renamed field   [live] words on page 0; nav links 0; message []; after clicking Jobs: h1 "(none)"
2 session ended   [live] at /cvs; "Try again" buttons 1; name in sidebar 1; sign-in line []
$ node .agents/local/ui4/fixnow.mjs                                       # after: this tree, fake mode
1 renamed field   [fake] words on page 58; nav links 8; message ["This part of the page could not be shown."]; after clicking Jobs: h1 "Jobs"
2 session ended   [fake] at /sign-in?next=%2Fcvs; "Try again" buttons 0; name in sidebar 0; sign-in line ["Your session ended. Open your client again to go on where you were."]
```

Item 3, the word scan. The pattern was `(bank|client) manager|: '[^']*\b(positions?|grades?|bank|pods?|branch(es)?)\b|\bGrade \{|\{n\} open`, run on `web/src` without `fake/`:

```
before (git grep HEAD, the commit before 76d09c2):
web/src/i18n/en.ts:137:  'job.position': 'position {ref}',
web/src/i18n/en.ts:351:  'nj.posOption': '{title}, {unit} ({n} open)',
web/src/i18n/en.ts:353:  'nj.posMeta': '{unit}. Grade {grade}, {n} open',
web/src/i18n/vi.ts:355:  'nj.posMeta': '{unit}. Ngạch {grade}, còn {n} chỗ',
web/src/screens/Activity.tsx:17:const ROLE ... bank_manager: 'Bank manager', client_manager: 'Client manager'
web/src/screens/NewJob.tsx:30:const FIELD_OF ... external_ref: 'position' ...
after (tree): count 0
```

The identifier scan `\b(positions?|grades?|bank|pods?|branch(es)?)\b` outside `fake/` and comments now finds only `Criterion.position` (the order of a criterion, a product field) and `JobRefItem.grade?`, which is optional and never shown.

### Gate 1 and 2 items on ui3

- **G2-1, tag save.** Fake mode now refuses a save with no `unit_id`, as live does. The screen sends the job's unit. `node .agents/local/ui4/tagsave.mjs` in fake mode: list open after pick 0; tags 0 to 1; dialog closed; no error; restored, on both clients. Live is under "Live".
- **G2-2.** The list closes on a pick (same script: "list open after pick 0").
- **G2-3.** Placeholders use `--ink-3`. `shots3.mjs` now measures them: 108 shots, 64 with a placeholder, lowest 6.94:1 light and 7.79:1 dark. Text: smallest 14 px, lowest 5.0:1 (Silico accent on the light "All CVs" tile). Clipped 0, sideways 0, page errors 0.
- **G2-6.** The job page and the jobs list print `client.job_ref.label` and the value ("Budgeted position POS-CB-1041"), or the value alone when there is no label.
- **G2-7 and G1-1.** The reader note now reads "This page shows the text of the CV. Nothing is saved on this computer." `cvFileUrl` is removed from `client.ts`.
- **G1-2.** A decisions row now records that a CV shows as extracted text, not rendered pages.
- **G2-5.** The claim is corrected in `ui3-report.md` and in its decisions row. The grouped picker is drawn only for a client with no reference list and with units that have parents. Neither pilot is such a client, so no screen shows a group today. It is not proven in fake mode, because the fake holds two clients only.
- **G2-4.** Numbers below are pasted from the commands.

### Build and health, as printed after `ff9fc98`

```
$ cd web && npx tsc --noEmit        (no output: 0 errors)
$ npm run build
dist/assets/en-*.js        15.11 kB
dist/assets/vi-*.js        15.64 kB
dist/assets/index-B5NRGiST.js   282.27 kB
$ node tests/checks/health.ts      (run before 76d09c2)
12 general core ...: core.client-names 0; core.pilot-words.app 11 (ceiling 38, can go down); core.pilot-words.schema 0 (ceiling 36, can go down); core.pilot-words.web 13 (ceiling 30, can go down) PASS
13 shared core share of app/: core.shared-pct 98.5 ... PASS
14 baseline only tightens: no ceiling raised since HEAD PASS
PASS 14 rows
```

The pre-commit hook (`health.ts --fast`) passed on both commits.

## Live

Live at `ff9fc98` (CI green; the Pi took 636 s). Page errors 0 throughout.

```
$ node .agents/local/ui4/fixnow.mjs https://pragmati-demo.vad37.com
1 renamed field   [live] words on page 47; nav links 8; message ["This part of the page could not be shown."]; after clicking Jobs: h1 "Jobs"
2 session ended   [live] at /sign-in?next=%2Fcvs; "Try again" buttons 0; name in sidebar 0; sign-in line ["Your session ended. Open your client again to go on where you were."]
```

The first live run of check 2 forced 401 on every route, including the public `/api/session/users`. That left the sign-in page's own "Try again" for the client list. The script now leaves `/api/session*` alone, which matches a real ended session.

`.agents/local/ui3/live3.mjs`:

- Sign-in: 2 cards; the text is only the pilot lines and the two client names.
- Bank, new job: tiles "A template", "Pasted text" and "Budgeted position". "HR position" appears nowhere. Units line: "6 main branches, 42 branches and 8 departments".
- Silico, new job: two tiles. Units line: "18 client pods".
- A draft title on each client was edited and restored.
- Both languages and both themes: `lang=vi` nav reads "Trang chủ", "Vị trí tuyển dụng", "Kho CV", in light and dark.

**Not shown on live: G2-1, the tag save.** At check time live held no confirmed job: the deploy reseeded, the demo runs had not run again, and the bell said "Nothing yet". So `tagsave.mjs` found no screened list. It passes in fake mode, where the fake now refuses a save with no `unit_id`, as live does. To prove it on live once a job is screened: `node .agents/local/ui4/tagsave.mjs https://pragmati-demo.vad37.com` (it restores the tags it adds).

## Checks I shifted

None. Check 2's script now also measures placeholders (gate 2 asked for this); the check's wording already covers them.

## What changed

- `web/src/ui/Boundary.tsx` (new): an error boundary. One sits around each page in the shell (keyed by path) and one around the app. It shows one line with "Reload" and "Home".
- `web/src/api/signout.ts` (new): one 401 hook and a list of caches to forget. `client.ts` and `calls.ts` report every status; `/api/session` itself is not reported.
- `web/src/session.tsx`: on a 401 the session is cleared once, caches are emptied, and `ended` is set. The shell unmounts, so every timer stops. Sign-in, sign-out and "Switch client" also empty the caches.
- `web/src/screens/SignIn.tsx`: the "session ended" line. `next=` is taken only when it is a path inside the app.
- `web/src/screens/Activity.tsx`: "Who" is the server's `actor_role_label`, else the product's words for who acted (A person, System, AI). The two pilot roles are removed.
- `web/src/screens/NewJob.tsx`, `ui/brand.tsx`, `Jobs.tsx`, `job/JobHead.tsx`: the reference uses the client's label everywhere. There is no grade and no open count; a `detail` line shows only when the server sends one. Code names change from position to ref, and `/api/hr-positions` is removed from the client.
- `web/src/screens/job/actions.tsx`, `Screened.tsx`, `api/calls.ts`: tags are saved with the job's `unit_id`.
- `web/src/ui/TagPicker.tsx`: the list closes on a pick.
- `web/src/styles.css`: the placeholder colour.
- `web/src/fake/server.ts`: the `fakeBreak` test hook, and the tag save refuses a missing `unit_id`.
- `.agents/decisions.md`: 2 rows added, 1 corrected. `ui3-report.md`: the G2-5 claim corrected.

## Decisions I made

Also added to `.agents/decisions.md`.

- **The boundary's words.** It says "This part of the page could not be shown.", with Reload and Home, and no detail. Why: the user cannot act on a stack trace; the console keeps it. Undo: `Boundary.tsx`.
- **The session-ended line.** It says "Open your client again to go on where you were." Why: sign-in is one card per client, and `next=` returns the user to the page. Undo: `signin.ended`.
- **Tags are saved for the job's unit.** Why: G2-1. Undo: `unitId` in `useCvActions`.
- **A CV shows as text, not rendered pages.** Why: G1-2. Undo: a page view once a route serves images.

## Pushback

None.

## Needs from other roles

- **Backend:** `actor_role_label` on events, so "Who" can carry the client's role word. Until then it shows who acted.
- **Backend:** `detail` on `/api/job-refs` items, if a client wants a second line such as grade and open count.
- **Backend:** the CV file route (G2-7). The reader no longer claims anything about it.
- **Not mine, as the brief says.** The `react-router` advisory is cleared only by version 7 (`react-router-dom` 6.30.6 is the latest 6.x). That is a major upgrade, not a patch.

## Left from the brief

These are not started, in the brief's order:

- 4: the screened list refreshes when a run ends and after a decision; CVs with no band are counted.
- 5: keep the description once the server stores it.
- 6: the other 8 screens in the dictionaries; the language switch keeps a half-filled form.
- 7: dialog focus trap and return, and keyboard reach for the quick look, the tag box and the bell.
- 8: text colour on the accent chosen by luminance.
- 10: the React and router chunk, and pages loaded on demand.

The gate 3 "fix this week" items stay as listed in `gate3-web.md`.

## For the owner's inbox

Nothing.
