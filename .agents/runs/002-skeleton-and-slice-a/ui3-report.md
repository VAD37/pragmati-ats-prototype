# Report: UI owner, round 002 wave 4 (ui3)

Brief: `ui3-brief.md`. Commits: `a8d1e96` (part 1, gate fixes), `4e09e2a` (part 2, owner items 6 to 12), `ea15f86` (the new-job screen in both languages). All three are on `main` with CI green; live result below.

## Check results

Build (`cd web && npm run build`, after `ea15f86`):

```
dist/assets/index-dD7jNRcX.js   280.00 kB   (main script; check 12 limit 300 KB)
dist/assets/en-*.js              15.0 kB    (English words, own chunk)
dist/assets/vi-*.js              15.5 kB    (Vietnamese words, own chunk)
```

`npm run typecheck`: 0 errors. Health (`node tests/checks/health.ts --fast`): `ts.as-casts` 50 (ceiling 54, was 53), `core.pilot-words.web` 24 (ceiling 30, was 25), `core.client-names` 0.

Scans, outside `web/src/fake/`:

- `grep -rniE "carbon|silico|ten_" web/src --exclude-dir=fake`: 0 hits.
- `download` or `cvFileUrl` in a `.tsx`: 1 hit, the comment in `CvReader.tsx` saying there is none. No download link on any screen.

Screenshot run (`.agents/local/ui3/shots3.mjs all`, plus `new-job`, 1366 by 768, Chrome): 92 shots in `.agents/local/ui3/`, named `<screen>-<client>-<theme>-<lang>.png`. Each screen in both clients, light and dark, English and Vietnamese; sign-in in 4. Clipped text 0, sideways scroll 0, page errors 0 (one dev-mode warning seen once on a rerun of `cvs-text-silico-dark-en`, from the dev server's hot reload; gone on a clean rerun).

| Screen | Shots | Smallest font | Lowest contrast (where) |
|---|---|---|---|
| sign-in | 4 | 14 px | 5.67:1 (light, en) |
| jobs list | 8 | 14 px | 5.67:1 (Silico, light) |
| new job | 8 | 14 px | 6.88:1 (Silico, light) |
| job, draft criteria with the description open | 8 | 14 px | 5.41:1 (bank, light) |
| job, title being edited | 8 | 14 px | 5.67:1 (Silico, light) |
| job, confirmed, description edit refused beside the field | 8 | 14 px | 5.0:1 (Silico, light) |
| screened list, CV read in the page | 8 | 14 px | 5.0:1 (Silico, light) |
| screened list, same-name pair | 8 | 14 px | 5.0:1 (Silico, light) |
| screened list, tag search open | 8 | 14 px | 5.0:1 (Silico, light) |
| tag dialog (actions, Tags) | 8 | 14 px | 5.0:1 (Silico, light) |
| bell, Recent open | 8 | 14 px | 5.0:1 (Silico, light) |
| CV library, CV read in the page | 8 | 14 px | 5.67:1 (Silico, light) |

The 5.0:1 is Silico's accent on the light "All CVs" tile. Dark lows are 5.48:1 (the white tick on the Met mark).

Per check:

1. Pass. 0 sideways scroll in 92 shots.
2. Pass. 14 px smallest, 5.0:1 lowest, both themes, marks included.
3. Not rerun this wave. New controls are keyboard-usable (tag search: arrows, Enter, Escape; bell and theme switch are buttons).
4. Pass for the new parts: the CV text and the bell have loading, empty and error states.
5. Pass. No pop-up on a pop-up; the tag dialog replaces the menu.
6. Not rerun (the user tester's walk).
7. Pass. The bell reads on page change, no timer.
8. Pass. Two themes from one set of tokens; the client colour is the accent in both.
9. Partial. Translated: shell, sign-in, jobs list, new job, job page (criteria, screened list, quick look, CV text, actions and dialogs), CV library, bell. Not yet: Home, Upload, Runs, a run, AI cost, AI check, Activity log, Settings. Clipped text 0.
10. Pass. No download anywhere; the CV is read in the page.
11. Pass. 0 hits; both clients shot.
12. Pass. 280.00 kB; motion off under reduced motion as before.
13. Pass. No new unit words.

## Live, after `ea15f86`

Live at `8009833` (it contains `ea15f86`), after the reseed that came with it, by `.agents/local/ui3/live3.mjs` (screens in `.agents/local/ui3/live-*.png`). Page errors 0 on both clients.

- Sign-in: 2 cards. The only text is "Pragmati pilot", "Which client are you opening?", the two client names with "Open ...", and "Pilot sign-in. Each client will sign in with its own company account." Nothing about people.
- 6, CV read in the page: Read the CV shows 5 pages, 151 lines and 2 marked quotes (bank), and 1 page, 37 lines and 9 marked quotes (Silico). Download links: 0.
- 7, editable job: the title was edited and saved on both clients, then put back. Description edits are not stored: the page says "The server did not keep this change..." and keeps the typed text, because the back end neither stores nor returns `description` (see Needs).
- 8, tags by typing: typing "a" lists 6 bank tags and 4 Silico tags, and picking one filters the list. The picked tag is on no CV of that job yet, so 0 rows.
- 9, bell: count "9+"; Recent shows 15 lines, newest first, e.g. "Job made: Director of Treasury 92217, 2 minutes ago".
- 10, same name: the bank list shows 2 rows reading "Shares a name with 1 other here: Phòng giao dịch Long Biên, Biên Hòa · Referral · ref 8ACD99". The Silico list has no same-name pair.
- 11, theme: dark sets `data-theme=dark` and a page background of rgb(15, 21, 27).
- 12, language: VI makes the nav read "Trang chủ", "Vị trí tuyển dụng", "Kho CV", in light and dark.

An early run of this script renamed two live jobs and could not undo them during the reseed. Both are back: "Nhân viên Kiểm soát Nội bộ" was restored by PATCH, and the reseed reset the other. The script now restores each title right after editing it.

## Checks I shifted

Also in `.agents/decisions.md`.

- Check 2 now covers both themes and the result marks, measured by `shots3.mjs`.
- Check 8 adds the two themes. Check 9 adds both dictionaries. Check 10 adds "no download" (`DONE.md` 80). The owner's feedback items made each change.

## What changed

- `web/src/api/calls.ts` (new): the calls `client.ts` lacks (job refs, CV text, tags, job patch, new job with the server's `field`).
- `web/src/i18n/` (new): `en.ts`, `vi.ts` (about 350 keys each), `t`, `tn`, `LangProvider`. Each language is its own chunk.
- `web/src/ui/Bell.tsx`, `prefs.tsx`, `TagPicker.tsx`, `sameName.ts` (new): the bell and Recent, theme and language switches, tag search, same-name line.
- `web/src/screens/job/CvReader.tsx`, `JobHead.tsx` (new): CV read in the page; job title and description shown and editable.
- `web/src/screens/SignIn.tsx`: two client cards, nothing about people.
- `web/src/screens/job/{QuickLook,Screened,CriteriaReview,actions,steps}.tsx`, `screens/{Jobs,Library,JobPage,NewJob}.tsx`, `shell.tsx`, `ui/kit.tsx`: translated; download removed; tag filter by typing; Tags in the actions menu; menus and dialogs in a portal.
- `web/src/styles.css`: dark theme tokens; Met mark fill 5.5:1; styles for the new parts.
- `web/src/fake/server.ts`: one recruiter per client; descriptions, about 490 tags per client, a same-name pair, CV text, job patch, tag routes, `field` on errors.
- `.agents/checks/ui.md`, `.agents/docs/ui-style.md`: as above.

## Decisions I made

Also in `.agents/decisions.md` (11 rows dated 4 Dec, UI).

- Sign-in: one card per client, opens as the `primary` user: `DONE.md` 60. Undo: `SignIn.tsx`.
- Met mark on `--strong-fill` (5.5:1): gate 2 note. Undo: one CSS line.
- Title cap 80 in the UI (the server allows 120): the AI contract's stored cap. Undo: `TITLE_MAX`.
- New calls in `calls.ts`, both field names read: `client.ts` is the back end's file. Undo: move them when its owner takes them.
- Description shown from `description`, else `text`; when the server answers without it, the page says it was not kept: `DONE.md` 79. Undo: `JobHead.tsx`.
- Tag search lists 8 matches, prefix first, accents ignored: `DONE.md` 72. Undo: `SHOWN`.
- Bell: 200 events, newest 15, count since last opened in the browser: `DONE.md` 73. Undo: `ASK`, `KEEP`.
- Same name: what differs, else the short line, plus a 6-character CV reference: `DONE.md` 74. Undo: `sameName.ts`.
- Theme from the OS until chosen; language English until chosen; both kept in the browser, not per user on the server (no route): `DONE.md` 77, 78.
- Vietnamese wording ("Vị trí tuyển dụng", "Kho CV", "Lượt xử lý", "bắt buộc", "cộng điểm", "nhãn"; CV, AI, shortlist kept in English).
- Menus and dialogs render in a portal: a transformed page breaks `position: fixed`.

## Pushback

None. No clash with my checks.

## Needs from other roles

- Backend: `PATCH /api/jobs/{id}` to take `description` and `GET /api/jobs/{id}` to return it (`app/core/ops/jobs.py` takes title, level, place, nice_half only). Until then the page shows the description as missing and says an edit was not kept. Blocks owner item 22 being fixed on live.
- Backend: the 80-character title cap on create and patch (now 120), so the server and the UI agree.
- Backend: `field` on 4xx error bodies; `client.job_ref` and `/api/job-refs`; `unit.kind_label`. The UI reads both old and new names until they land.
- Backend: list cards to carry `employer`, `place` and `arrived_at`, so two people with one name differ by more than title and years.
- Data: the live tags sit on few CVs, so a tag filter mostly shows 0 rows. Seed tags on screened CVs to make the filter visible in the demo.

## For the owner's inbox

Nothing that an agent cannot decide.
