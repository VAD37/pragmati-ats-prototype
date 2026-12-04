# wire-2 report (round 003)

Builder `wire-2`, `web/**` only. Commits: 591c94f, c2b7486, d68e329, 0e5dfda, bb64f09, a44e3ae, 412c84d, 0913fbb, 194ec7b, e69dba8, e19db26.

## Proof lines

- `cd web && npx tsc --noEmit`: 0 errors. `npm run build`: main script `index-*.js` 271.7 kB (limit 300 kB).
- `node tests/checks/health.ts` passes before each push (one fix: `types.web/scripts` back to 165).
- Local stack `pragmati-dev` (port 8080, `AI_MODE=mock`, reset + `seed-demo`), 3 clients, light/dark, EN/VI:
  - `wire-rest.mjs`, 4 combos: **852 ok, 0 failed** (reset stack, e69dba8).
  - `wire-share.mjs --sql`, 4 combos: **528 ok, 0 failed** (e69dba8).
- Live `https://pragmati-demo.vad37.com` (health commit a34d92e, which holds e69dba8): `wire-share.mjs` **516 ok, 0 failed**; `wire-rest.mjs` (light-en and dark-vi, 3 clients): **411 ok, 2 failed**. Both failures are in one moment of card 0 dark-vi: the live site answered 502 on `/api/session` while it redeployed (a push landed during the run). The other 5 flows ran clean. Not re-run (wrap-up order); left.
- No volume uploads to live. One CV is sent and erased by `wire-rest` as before.

## Item by item

1. Server changes on screens and in the fake: done. Consent basis ("consent not stated"), `client.upload_limits` (upload page and refusals), `held_people` (send and shortlist lists), `level_below_floor` (Settings, beside the level, names the kinds), ranges link_hours 1-1440, link_max_wrong 3-10, session_idle 5-240 and the single link range, guest 429 `slow_down` with Retry-After, 503 `busy` (files kept, "Upload those files again"), bell for the plain client, `outbox.set_aside` on Operations, LinkedIn import without cap text, `pick`, template `unit`, ISO `at` on Operations, guest `reason`. Walk lines in `wire-rest`, section "limits, consent, ranges, floors, words, AI calls".
2. Rows `stories` gives to screens (`.agents/issues.md`, last column written):
   - 27 split: "Split from the other CVs" on the CV panel when a person has two CVs (`POST /api/persons/{id}/split`). Proved on the fake; the local and live seeds hold no person with two CVs, so the walk says "not tried".
   - 29 notes and tags: "Write a note" opens the notes dialog (CV menu, CV page, job page); a job shows its tags and notes under the title; `wire-rest` proves a job note and a job tag, and that the server holds both.
   - 32 erase receipt dialog: every dialog is capped to the window and its body scrolls; `wire-rest` proves the buttons of the erase and receipt dialogs sit inside 1366 x 768.
   - Not mine: 35 (plain client cannot make a job: the server asks for a pay band, owner modules/backend; the form has no pay band field because the client has none).
3. `wire` "Left": done. English in VI (receipt tables, event names incl. `run.started`, entry-dialog field labels, min/s units via the dictionary); `cv_download` not offered; Event `subject_key` read.
4. Gate 3 web "next": done: 1 one-time password (modal send dialog), 2 ISO `at`, 3 link range from the server, 5 duplicate level keys, 8 reviewer reload keeps the visit, 9 take-back guard. New in this pass: a late job read can no longer undo a newer shortlist count. Skipped on purpose: generated types, ESLint, screen tests, router upgrade.
5. AI telemetry: `/ai-calls` page (filter by run and job, row opens the full entry, fail codes in words), Mock/Real chip on the run page, AI cost page, Operations and the AI check rounds; own vs outside-product cost labelled apart on Operations; failed calls on Operations. Read on the real route (`GET /api/ai/calls`, `ai {mode, model}`).

## Fixes found while proving

- Reviewer page: a reload keeps the visit only for the link opened in that page entry; another link in the same browser asks for its own password (the share walk caught the lock test skipping the password form).
- Shortlist count: only the newest job read sets it.
- Walk scripts: reload expectation, clear-by-list, wait for the screened list; walks do not leave stale state on a reset stack (stack state, not the screens, caused 5 timeouts on a stack run 6 times without reset).

## Left

- Live `wire-rest`: card 0 dark-vi hit a 502 during a live redeploy (2 FAIL lines). Re-run once the deploy is quiet.

- Split on a real server with two CVs for one person (needs data).
- Bell still reads events (works for all 3 clients); `/api/notifications` not used.
- Skipped Gate 3 big items listed in 4.

## Needs from the server

- Northwind: `POST /api/jobs` without a pay band (issue 35).
