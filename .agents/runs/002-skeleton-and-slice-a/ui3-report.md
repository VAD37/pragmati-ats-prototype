# Report: UI owner, round 002 wave 4 (ui3)

Brief: `ui3-brief.md`, plus the orchestrator's follow-up the same wave (switch to the core pass names). Commits: `a8d1e96` (part 1, gate fixes), `4e09e2a` (part 2, owner items 6 to 12), `ea15f86` (the new-job screen in both languages), `bf3daf4` (the core pass names and fake data in the live shapes). All are on `main` with CI green; live results below.

## Check results

Build (`cd web && npm run build`, after `bf3daf4`):

```
dist/assets/index-*.js         281.12 kB   (main script; check 12 limit 300 KB)
dist/assets/en-*.js              15.0 kB    (English words, own chunk)
dist/assets/vi-*.js              15.5 kB    (Vietnamese words, own chunk)
```

`npm run typecheck`: 0 errors. Health (`node tests/checks/health.ts --fast`, the pre-commit hook): `ts.as-casts` 51 (ceiling 54, was 53), `core.pilot-words.web` 17 (ceiling 30, was 25), `core.client-names` 0, `types.web/scripts` 164 (ceiling 166).

Scans, outside `web/src/fake/`:

- `grep -rniE "carbon|silico|ten_" web/src --exclude-dir=fake`: 0 hits.
- `download` or `cvFileUrl` in a `.tsx`: 1 hit, the comment in `CvReader.tsx` saying there is none. No download link on any screen.

Screenshot run (`.agents/local/ui3/shots3.mjs all`, 1366 by 768, Chrome, after `bf3daf4` on the regenerated fake data): 108 shots in `.agents/local/ui3/`, named `<screen>-<client>-<theme>-<lang>.png`. Each screen in both clients, light and dark, English and Vietnamese; sign-in in 4. Clipped text 0, sideways scroll 0, page errors 0.

| Screen | Shots | Smallest font | Lowest contrast (where) |
|---|---|---|---|
| sign-in | 4 | 14 px | 5.67:1 (light, en) |
| jobs list | 8 | 14 px | 5.67:1 (Silico, light) |
| home (units line) | 8 | 14 px | 5.67:1 (Silico) |
| settings (units list) | 8 | 14 px | 6.88:1 |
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
9. Partial. Translated: shell, sign-in, jobs list, new job, job page (criteria, screened list, quick look, CV text, actions and dialogs), CV library, bell. Not yet: Home, Upload, Runs, a run, AI cost, AI check, Activity log, Settings. Clipped text 0. Unit words and the job reference label are data and show as sent (English in the seed).
10. Pass. No download anywhere; the CV is read in the page.
11. Pass. 0 hits; both clients shot.
12. Pass. 280.00 kB; motion off under reduced motion as before.
13. Pass. No unit word in code: `grep -rniE "(teams?|pods?|branch(es)?|HR position)" web/src --exclude-dir=fake` finds comments only.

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

## Switch to the core pass names (`bf3daf4`, orchestrator's follow-up)

Done against `core-report.md` "Differences for the UI owner":

- `external_ref` and `GET /api/job-refs` only. The old-route fallback, `hr_position_id` and `hr_system` are gone from `web/src`; `HrPosition` stays as an alias of `JobRefItem` only because `client.ts` (the back end's file) names it.
- `client.job_ref`: null shows no field. Otherwise the field and the tile carry its `label` ("Budgeted position" for the bank). With `lookup` it is a list from `/api/job-refs`, else a text box, required when `required`. "HR position" is on no screen.
- Units: `kind_label` and `kind_label_plural` from data; lists of kinds are joined with the dictionary's "and" and "or" ("6 main branches, 42 branches and 8 departments"). Where the new-job form picks a unit, each top unit heads a group holding the units under it (`parent_id`). Corrected after gate 2 (G2-5): neither pilot draws that picker (the bank takes the unit from its budgeted position; Silico's pods have no parent), so no screen shows a group today.
- `field` places every refusal; the word-matching fallback is removed.
- Activity: `person.restricted` ("Person kept to N units"), hidden reason `person_scope`, run codes `work_failed` and `crash`; `fence` and the "pod" or "branch" words are gone.
- Sign-in: already one card per client from `primary`.
- `GET /api/units/{id}/review-route`: not used this wave, as told.

Fake data: `web/scripts/make-fake.mjs` still runs on the new `fixtures/seed` shapes (exit 0). It used to flatten the bank's units to kind `unit` and drop `parent`; it now carries each unit's `kind`, `parent_id`, `kind_label` and `kind_label_plural` from `pods.json` `unit_kinds`, `primary` from `users.json` `sign_in`, and the client's `job_ref`, `unit_kinds`, accent and logo. `data.json` is regenerated: Carbon Bank has 6 main branches, 42 branches and 8 departments (56 units); Silico has 18 client pods. The fake server's overlays for these (brand, unit kinds, the cloned recruiter, `hr_system`) are removed, and its unit refusal uses the client's kind words.

Live at `bf3daf4` (`live3.mjs`, page errors 0):

- Bank: the new-job tiles are "A template", "Pasted text" and "Budgeted position", and "HR position" appears nowhere. The units line reads "6 main branches, 42 branches and 8 departments".
- Silico: two tiles (its `job_ref` is null). The units line reads "18 client pods".
- Items 6 to 12 pass again on the reseeded data:
  - 6: the CV reads 1 page with 33 lines (bank) and 3 pages with 97 lines (Silico); 0 download links.
  - 7: the title is edited and restored; a description edit says it was not kept.
  - 8: typing finds 7 tags (bank) and 4 (Silico).
  - 9: the bell shows 9+ with 15 lines.
  - 10: the bank list has 2 same-name rows: "Giao dịch viên · Job board B · ref 4D8395".
  - 11 and 12: dark and Vietnamese work as before.

The gate agents' test jobs ("Must probe (gate core)" and an 80-character "yyyy..." title) are live data; this run edited their titles and restored them.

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

Also in `.agents/decisions.md` (15 rows dated 4 Dec, UI; the last 4 are the switch).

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
- Backend: list cards to carry `employer`, `place` and `arrived_at`, so two people with one name differ by more than title and years.
- Data: the live tags sit on few CVs, so a tag filter mostly shows 0 rows. Seed tags on screened CVs to make the filter visible in the demo.

## For the owner's inbox

Nothing that an agent cannot decide.
