# ui-m report, round 003

Commits (pushed to main): da6745c (ui-b's commit carried my QuickDate, lowhw, ModulesPage, modules api/fake/i18n, styles block, nav and route lines), ad552e7 (motion.tsx), 7aa02cb (NewJob, Jobs), ff9f91d (server shapes, confirm-step question, typed scripts), 74e164d (no-template start, live script).

## Per item
1. QuickDate (`web/src/ui/QuickDate.tsx`): props `value`, `onChange`, `choices?` (default 3, 7, 14), `label?`, `min?`, `disabled?`. Buttons plus native date input, both languages. In HEAD since da6745c.
2. Low-hardware look: `web/src/ui/lowhw.ts` sets `data-motion` and `data-density` on the root from `session.client.ui` (default full, normal); CSS block in `styles.css` ("ui-m"); `reduced()` in `motion.tsx` also true under `data-motion=off`. Fake: `node scripts/ui-m-check.mjs <base>` (3 clients, light/dark, en/vi, 1366x768): bank 0 running animations, 0 non-zero transitions on home, jobs, new job, modules, CVs; Silico 35 to 91 transitions; no sideways scroll; smallest text 14 px; primary action in view on jobs and new job. Real (local stack, `node scripts/ui-m-live.mjs`): bank 0 and 0, off/compact; Silico and plain full/normal, 17 transitions.
3. HCM question: `NewJob.tsx` dialog (server's `message`, "Continue anyway" resends with `confirmed: true`, "Pick another" closes and clears the field); same dialog at the confirm step in `job/CriteriaReview.tsx`. Fake proves both (`scripts/ui-m-flows.mjs`: 11 ok). Not run against the real server by UI: the position picker lists only budgeted positions, so no question can come from it; shape taken from `api.md` section 7 (HTTP 409 `error.code = confirm_needed`, `message`, `field`).
4. Modules page (`/modules`, lazy): card per module, name, line, on/off, last did and when. Real: bank 6 cards, Silico 7, plain client "This client runs on the core alone." Words by module code from the dictionary in both languages (code with a leading client part is looked up without it); unknown module shows the server's `title` and `description`.
5. Sign-in: data-driven, 3 cards in fake and real; no overlap or sideways scroll at 1366x768, 1024x700, 360x740, light and dark. Plain client in fake data: Northwind Retail Group, logo key `northwind` (no file), colour; unknown logo key falls back to initials ("NR").
6. Click audit (from landing on Jobs, counting every click and every select choice):
   - Job from a template: before 5 (New job, open unit list, choose unit, template card, Create job); after 4 first time for a client with several units, 2 once the unit is remembered on this machine (New job, card button "Make job from this"). Bank: New job, open position list, choose, card button = 4 (before 5). Fake: first 4, next 2. Real bank 4, real Silico 4.
   - Open a job's screened list: before 1 (row), after 1, plus an explicit "Open list" button on the row.
   - Upload CVs to a job: before 2 (row, Upload CVs), after 1 ("Upload CVs" on the row; the job page already had it).
   - Open a CV: 2 (job row, CV row) before and after; CV row click already opens the preview (ui-b).
   - A client with no saved template now starts from pasted text (was an empty template picker).

## Differences from my first assumption, now matched to `api.md`
`GET /api/modules` items `{name (code), title, description, on, position, last}`; confirm question under `error`. Fake answers the same shapes.

## Left / needs from others
- Server `last.text` is English only, so "Last did" lines show English in Vietnamese. server-m: send a Vietnamese line or a code the screens can word.
- Live site: not checked; `live` is behind until CI `health` is green (not my files). After it moves: `node web/scripts/ui-m-live.mjs https://pragmati-demo.vad37.com` needs a sign-in route reachable from the card clicks (it uses them).
- Working-tree health rows 2, 4 to 7, 23 fail on other builders' files; `types.web/scripts` 165 of 166.
- Checks are run against `web/dist`-free builds: `node node_modules/vite/bin/vite.js build --mode fake --outDir ../.agents/local/ui-m-dist` then `vite preview`; `web/node_modules` has no `.bin` or `@babel`, so `npm run dev` does not start here.
- Screenshots: `.agents/local/ui-m/` (fake: `<client>-<theme>-<page>.png`, sign-in at three widths; real: `live-*.png`).
