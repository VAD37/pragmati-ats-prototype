# ui-c report, round 003

Commits: 9c61fd6 (predecessor), 34ce175, bcce0eb, fb6b5b4, e98de04, 5cf9cb2.

## Per item
1. Erase a person: confirm dialog says what goes and what stays; receipts page `/erasures`. Fake: ok, both clients. Real (stack on 8091): erased one person, receipt page shows numbers only, no API errors. Live site: not checked (site stuck, CI red on others' rows).
2. Operations (`/ops`) and numbers (`/numbers`): fake ok. Real: ok. Numbers rows now use the server's `label`, `text` and ids; pick "anchor" has a dictionary word, any other pick shows the client's name from the session (no client name in code). Projection chip is by column, never "measured".
3. Upload: files only, no source, no consent field. Import panel beside it (`GET /api/sources/waiting`, `POST /api/sources/{module}/import`): LinkedIn "Import", sample CVs "Import sample CVs". Fake ok. Real: LinkedIn took 25, sample CVs 10 twice (1 and 2 repeats reported), no errors.
4. Whole entry: `ui/Entry.tsx`. Activity log (any row click; columns time, what, who, fields), runs list (row click), jobs list ("All details" button; the row click still opens the job), run page (button). Every field plain, raw JSON one click further, copy button. Fake ok, real ok (events, runs, jobs).
5. Library: age, hide older, check held CVs against a job, fits. Real: held check started a run (22 CVs). Predecessor built the screens; I checked them.
6. In both dictionaries: Home, Upload, Runs, a run, AI cost, AI check, Activity (new `i18n/pages.en.ts`, `pages.vi.ts`); Settings was already. Language switch keeps half-filled fields (`i18n/keep.ts`): test KEPT; the chosen upload files also kept per job.
7. Screened list refreshes when the run ends and after a decision (2 lines in `Screened.tsx`). Dialog focus trap and return (kit.tsx). Bell: Escape returns focus to the bell, panel takes focus on open, leaving it closes it. Tag box already worked by keyboard. Both switches: Enter on VI changes language (tested). Accent text colour by luminance: done (brand.tsx).

Settings lists (units, reviewers, sources, tags, words, links, rules, brand): all save in fake mode for both clients (`.agents/local/ui-c/fakesave.mjs`: 16 of 16).

## CI
9c61fd6 broke health rows 6 and 12 (client names in `admin.*.ts` and `pages.tsx`, casts, suppressions). Fixed in 34ce175. Now ts.as-casts 51 of 54, suppressions 23 of 24, client names 0.

## Checks
- `cd web && npx tsc --noEmit` clean; `node node_modules/vite/bin/vite.js build`: main script 266 KB (limit 300). (`npm run build` fails here: no `.bin` in `web/node_modules` on this machine.)
- Headless walks (`.agents/local/ui-c/walk.mjs` fake, `real.mjs` real; both pilots, light and dark, EN and VI): no page errors, no sideways scroll, nothing under 14 px. Screenshots in `.agents/local/ui-c/`.

## Shapes I assumed
- None new. Fake `GET /api/events/{id}` returns the list row plus `actor_name`, `unit_id`, `raw`. Runs and jobs `stored` is absent in fake; the dialog then shows the whole object.

## Decisions
- Runs list: row click opens the entry, the run title is the link to the run page. Jobs list: the row click keeps going to the job (one click to the common action, default 89); "All details" opens the entry.
- Activity "Fields" shows the first 2 fields as chips plus "N more"; the dialog shows all.
- Field names in the entry dialog are the stored names, spaced (plain, not translated): they are data.
- A server answering 404 or 501 on `/api/sources/waiting` shows no import panel.

## Left
- Live site check for both clients: the site is stuck behind red CI (api rows of server-b and server-c, not mine). Real mode was checked on server-c's local stack (port 8091).
- Template editor and units tree were not re-walked on the real stack (predecessor's, checked in fake only).
- Row 6 `suppressions` is at 24 of 24 across the tree when all unsaved files are in; none are mine.

## Need from server-c
- Nothing blocking. `GET /api/runs/{id}` and `/api/jobs/{id}` `stored` is read when present.
