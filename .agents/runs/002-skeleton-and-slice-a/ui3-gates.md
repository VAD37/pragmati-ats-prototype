# Gates on the UI report, round 002 wave 4 (ui3)

Cold validator. Report: `ui3-report.md`. Brief: `ui3-brief.md`. Live site at the time: `https://pragmati-demo.vad37.com`, commit `bf3daf4` (`/api/health` ok before and after). Clean worktree of `origin/main` at `c2d61a3` (removed at the end). Browser: Playwright Chromium, 1366 by 768, my own scripts in `.agents/local/gate-ui3/s/` (`t1.mjs` to `t27.mjs`, `measure.js`). Screenshots are in the same folder. No product file changed.

Test debris I left on live (reseed wipes it): one bank job with an 80-character "xxx..." title, one Silico job "Gate validator probe...", three tags ("gate-ui3 tag cb", "gate-ui3 tag cb459" in the bank). Job titles I edited were restored. Tags I put on applications were removed.

---

## Gate 2: validator

### 1. Sign-in (both clients are on one page)

Command: `node t1.mjs` (loads `/sign-in`, lists every text).

- Cards: 2 ("Carbon Bank Vietnam", "Silico Offshore Engineering Hub"). Pass.
- Every text on the page: "Light", "Dark", "VI", "EN", "Pragmati pilot", "Which client are you opening?", "Carbon Bank Vietnam", "Open Carbon Bank Vietnam", "Silico Offshore Engineering Hub", "Open Silico Offshore Engineering Hub", "Pilot sign-in. Each client will sign in with its own company account." Pass.
- Person list, "demo", "role", "persona", "recruiter", "admin": none in visible text. Pass. (The word `role` is in the HTML only as `role=` attributes.) Page title tag: "Pragmati".
- `GET /api/session/users` sends exactly 2 users, each `primary: true` (Khanh Bui, Huy Tran). Pass.

### 2. CV read in the page

Commands: `node t4.mjs`, `node t5.mjs`, `node t27.mjs`.

- Bank, first CV of "Payment Operations Specialist": "Read the CV (3 pages)" opens 3 sheets headed "Page 1 of 3" to "Page 3 of 3", 100 lines, 8 marked quotes. Silico, first CV of "Senior Frontend Engineer (React)": 2 pages, 66 lines, 7 marked. Pass.
- CV library (`/cvs`), same button: bank 1 page, 33 lines; Silico 6 pages, 192 lines. Pass.
- Download links and buttons: counted on 12 routes per client (`/`, `/jobs`, `/jobs/new`, a job, its upload, `/cvs`, `/runs`, a run, `/activity`, `/cost`, `/ai-check`, `/settings`), the quick look, the actions menu, the library read. `a[download]`: 0. Links to `/file`, `.pdf`: 0. Buttons or links reading download, original, tải: 0. Pass line 0: pass.
- Source: `grep -rniE "download|cvFileUrl" web/src --include=*.tsx`: 1 hit, the comment in `CvReader.tsx`. `cvFileUrl` is still defined in `web/src/api/client.ts:133` and used nowhere (dead code, note).
- The old file route by hand: `GET /api/cvs/<cv>/file` answers `200 application/pdf`, `cache-control: no-store`, `content-disposition: attachment; filename="cv-e8bc2d61.pdf"`, body `%PDF-1.3`. It still serves the original. It also writes an activity row "cv original opened". The reader page says "The file itself is never sent to this browser." (`reader.note`, `web/src/i18n/en.ts:327`). The live site does not back that sentence. FAIL (item G2-7).
- The CV text route `GET /api/cvs/<cv>/text` answers 200 JSON, `no-store`. Pass.
- The report's page and line counts (5 pages 151 lines, 1 page 37 lines; 1 page 33 lines, 3 pages 97 lines) are for CVs on earlier seeds. They cannot be rerun: different CVs. The behaviour matches.

### 3. Editable job

Command: `node t6.mjs`.

- Bank draft "Director of Treasury 92217": title changed to "... (gv)", saved, page reload shows it, `GET /api/jobs/<id>` returns it. Restored by the same screen; API shows the original. Same on Silico "SRE, SG Logistics". Pass.
- Description on a draft job: the typed text stays, the page says: "The server did not keep this change. Your text is still here; copy it before you leave the page." `GET /api/jobs/<id>` has no `description` or `text` key. Matches the report. Pass.
- Description on a confirmed job: the page shows, beside the field: "This job is confirmed, so its criteria are fixed. Make a new job to change them." That is the server's text. It talks about criteria and the user edited a description. Note.
- A job made from pasted text still reads "No description yet." because the server does not return it. The report says so (Needs). Note.

### 4. Tags by typing

Commands: `node t7.mjs`, `t7b.mjs`, `t7c.mjs`, `t7d.mjs`, `t8.mjs`, `t10.mjs`, `t26.mjs`.

- Live holds few tags: bank 8 at first (10 now, 3 of them mine), Silico 6. No CV of the two test jobs carries a tag.
- Typing "a" in the screened list's tag box: bank 7 matches, Silico 4. Matches the report. Pass.
- Picking a tag filters the list: with no tagged CV it shows 0 rows (as the report says). With one application tagged by the application route, the filter shows exactly that 1 row, in both clients. Pass. The tag chip does not show on the row for a tag set that way.
- "Make the tag" is offered for typed text that matches no tag, and the tag is created (bank total 9 to 10). Pass.
- Saving tags on a CV from the actions menu "Tags" dialog: the server refuses, 422. `PUT /api/cvs/<cv>/tags` answers `{"code":"bad_request","message":"Pick the main branch, branch or department this belongs to.","field":"unit_id"}` (bank) and `"Pick the client pod this belongs to."` (Silico). The UI sends no `unit_id`. The dialog shows that unit message beside the tag box. The same call on `/api/applications/<id>/tags` and `/api/jobs/<id>/tags` returns 200. The report and `owner-feedback.md` row 15 say "Tags in a CV's actions menu sets its tags". It does not, on live, in either client. FAIL (G2-1).
- Dialog layout: after a pick, the suggestion list stays open and covers the Save button. Element at the centre of Save: `<button>checked by branch 505</button>`. Clicking where Save is adds another tag. Clicking the dialog title first closes the list. Screenshot: `s/tagdlg-after-pick.png`. FAIL (G2-2).
- Is the full list ever rendered? Code: `TagPicker.tsx` `SHOWN = 8`; `matchTags` filters the in-memory list; at most 8 `li` plus one "Make the tag" line plus one "N more" hint are drawn. `GET /api/tags` returns the whole list with no cap (`app/api/screening.py:386`), 500 tags is about 500 small objects held in memory. Not rendered. Pass.
- Escape in the tag box: first press clears the typed text (the browser's search-box behaviour), the list stays; second press closes it. Note.

### 5. Bell

Command: `node t11.mjs`.

- Count "9+" on both clients (aria-label "Recent: 15 new"). Panel "Recent": 15 lines each. Newest first (code sorts by `at`; live lines run "27 minutes ago" down to "28"). Each line is a plain sentence with a time, e.g. "Run finished for Thu Duc job (gate core): 0 read, 0 failed, 27 minutes ago", "Job made: Exec job (gate core), 28 minutes ago".
- Links: I opened 6 distinct targets per client (`/runs/<id>`, `/jobs/<id>`): all land on the right page; one Silico job page ("Must probe (gate core)") shows one alert (a draft job with no criteria text; not a failure). Clicking the first line in the panel goes to its run or job. After opening, the count is gone on the next page. Pass.
- All 15 lines are the earlier gate agents' test jobs. Note.

### 6. Same-name CVs

Commands: `node t12.mjs`, `t13.mjs`.

- Bank: "Bui Ngoc Chi", 2 CVs, in 3 jobs and in the library. Lines: "Shares a name with 1 other here: Giao dịch viên · Job board B · ref 4D8395" and "...: Phòng giao dịch Long Biên, Biên Hòa · Referral · ref 8ACD99". The library shows the same, without source. Matches the report's bank line. Pass.
- Silico: now has a pair, "Leon Phan", in "EU pod job (gate core)": "Shares a name with 1 other here: Job board A · ref 6F040C" and "...: Job board B · ref B60E24". The report says Silico has none; that was an earlier seed. In the library the Silico lines use the CV's short line plus the ref.
- What tells them apart: title (when it differs), source, and a 6-character reference from the CV id. The list cards still carry no employer, place or arrival date (the report lists this under Needs). Pass.

### 7. Theme, contrast and font size

Commands: `node t17.mjs`, `node t24.mjs` (script `measure.js`: every visible text node, input value and placeholder; colour over the composited background; font size).

Screens per client, each in light and dark: home, jobs, job with quick look and CV read, new job (text tile), CV library, bell open, tag dialog, settings, and the actions menu and open description (t24). Sign-in once per theme.

| | Light lowest | Dark lowest | Smallest font | Body |
|---|---|---|---|---|
| Sign-in | 5.67 | 5.67 | 14 px | 16 px |
| All other screens, both clients, text only (placeholders left out) | 4.98 | 5.67 | 14 px | 16 px |
| Same, placeholders included | 4.61 | 3.56 | 14 px | 16 px |

- Light passes, 4.61 is a placeholder.
- Dark: 3.56 to 1 on placeholders in the jobs search ("Search job titles"), the tag filter, the new-job paste box, the CV search, the dialog's tag box. Below the 4.5 pass line, on 5 screens in both clients. `styles.css` styles no `::placeholder`. The report's check 2 says "Pass. ... both themes". FAIL (G2-3).
- Sideways scroll: `scrollWidth` 1366 = `clientWidth` 1366 on the job page in all four combinations. Pass.
- Disabled menu items ("Later") are 4.6 in light and 5.6 in dark. Pass.
- Report's "5.0:1 Silico accent on the All CVs tile" matches my 4.98 to 5.0. Report's 5.48 for the white tick on the Met mark matches the fill `#047857` under white (5.48). Not re-measured as text.

### 8. Language

Commands: `node t19.mjs` (every text of 18 screens in Vietnamese, ASCII-only lines listed), `t20.mjs`, screenshots `s/vi-*.png`.

English left that is not data from the server, on the screens the report says are translated (shell, sign-in, jobs list, job page, screened list, quick look, CV text, actions menu, tag dialog, new job, CV library, bell): none found. English that does show there is data: user title ("Lead Recruitment Operations Coordinator"), unit words ("6 main branches, 42 branches và 8 departments", "18 client pods": the client's words, joined with the Vietnamese "và"), job titles, criteria and their "2 or more years in...", source names, CV short lines ("9 years. banking operations..."), the next-stage name ("Chuyển sang Ready for HR"), the position label "Budgeted position" and the position list, CV text itself.
The report's list of untranslated screens is confirmed. In Vietnamese these still read English: Home, Upload, Runs (with "Xong" and "thg 12" mixed in), a run, AI cost, AI check, Activity log (raw event names such as "tag set", "cv original opened", "person split" also show even in English), Settings. Pass.

Wording of 15 strings. I read Vietnamese well but am not a recruiter in Vietnam, so this is a reading, not a panel test.

| Key | Vietnamese | Verdict |
|---|---|---|
| nav.jobs | Vị trí tuyển dụng | natural |
| nav.cvs | Kho CV | natural |
| nav.runs | Lượt xử lý | understandable, a bit stiff for "Runs" |
| band.strong / partial / low | Rất phù hợp / Phù hợp một phần / Ít phù hợp | natural |
| crit.nice | Cộng điểm | people say "Điểm cộng" or "Ưu tiên"; reads reversed |
| crit.must | Bắt buộc | natural |
| nav.switch | Đổi khách hàng | natural |
| signin.mark | Pragmati thí điểm | natural |
| job.descNotKept | Hệ thống chưa lưu thay đổi này. Nội dung bạn gõ vẫn còn đây... | natural, polite |
| recent.jobMade | Đã tạo vị trí: {job} | natural |
| recent.received | Nhận {n} CV cho {job} | natural |
| cv.sameName | Trùng tên với 1 CV khác ở đây: ... · mã 4D8395 | natural |
| act.later | Sắp có | natural |
| act.erase | Xóa dữ liệu người này | natural |
| tags.* "nhãn" | Gắn nhãn, Lọc theo nhãn | acceptable; recruiters may say "thẻ" or "tag" |

Wording items: 2 small ones ("Cộng điểm", "Lượt xử lý"). Not failures.

### 9. New names

Commands: `node t14.mjs`, `t15.mjs`, `t16.mjs`, `t23.mjs`, and a source scan.

- Bank new-job tiles: "A template", "Pasted text", "Budgeted position". The field is "Budgeted position: which one does this job fill?". Pass. Silico: two tiles, no reference field (its `job_ref` is null). Pass.
- "HR position", "team", "pod", "branch" written by the UI itself: source scan `grep -rniE "\b(teams?|pods?|branch(es)?|HR position|head.?office|main.branch|department)\b" web/src --include=*.ts --include=*.tsx` outside `fake/`: only code comments (`types.ts:40,42`, `brand.tsx:51,56,60`). Live text scan of 11 screens per client for those words: every hit is server data: unit names and kind words ("6 main branches, 42 branches and 8 departments", "18 client pods", "Thu Duc Branch"), job and template titles ("Operations Team Lead", "EU pod job (gate core)", "DevOps Engineer, Platform Team"), criteria ("Team leadership"), source names ("Branch walk-in"), Settings lines built from the kind words. Pass.
- One UI-written word does not follow the client's label: the job page and the jobs list print `job.position` = "position {ref}", for example "Thu Duc Branch, position POS-CB-1041" (`JobHead.tsx:80`, `Jobs.tsx:96`, `en.ts:137`), not "Budgeted position POS-CB-1041". The report says the job reference is named by `client.job_ref.label`. True for the field and tile, not for these two places. FAIL (G2-6).
- Unit picker groups branches under main branches: not shown on any screen. The bank takes the unit from the budgeted position (`hasHr`), so the picker is never drawn; Silico's pods have no parent, so one flat list with no `optgroup`. In fake mode (built with `npm run build -- --mode fake`, opened on a local port) the bank is the same: 1 select, 0 `optgroup`. The code (`NewJob.tsx` lines 177 to 199) only runs for a client with several units and no position list. Claim not reproduced. FAIL (G2-5).
- Refusals beside the field, made through the real server by changing the request in the browser (an 81-character title cannot be typed: the box stops at 80):
  - Bank, 81-character title: server 422 `Title is over 80 characters. Shorten it.` field `title`. Shown under "Job title". Silico: same. Pass.
  - Bank, no position sent: server 422 `Budgeted position is missing. Pick one from the list.` field `external_ref`. Shown under "Budgeted position: which one does this job fill?". Pass.
  - Bank, nothing picked in the form: the page says "Budgeted position: pick the one this job fills." beside the field before sending. Pass.
  - Silico with no reference: the server accepts (201), as it should; I created a test job.

### 10. Motion

Command: `node t21.mjs` (`document.getAnimations()` running).

- `prefers-reduced-motion: reduce`: 0 running animations on sign-in (at 150 ms and 1.6 s), jobs, home, a job, quick look, bell, runs, both clients. Pass.
- Control with no preference: sign-in 4, a job 25 (`rise`), quick look 3 (`sk`), bell 2, runs 6. So the zero is real.

### 11. Build, types, scans (clean worktree)

- `cd web && npm ci && npm run build`: passes. Main script `dist/assets/index-D3WnKuZE.js 280.91 kB`; `en-DdpoYjbP.js 15.03 kB`; `vi-BGx4EBLF.js 15.54 kB`. Under 300 KB. Pass line met.
- Report numbers: "281.12 kB" (top) and "280.00 kB" (check 12). Real build: 280.91. `--mode fake` build: 280.04. Neither matches 281.12. The two chunks match (15.0, 15.5). FAIL as numbers (in G2-4).
- `npx tsc --noEmit` in `web/`: exit 0, no output. 0 errors. Pass.
- `grep -rnIiE "carbon|silico|ten_" web/src --include=*.ts --include=*.tsx | grep -v "web/src/fake/" | wc -l`: 0. Pass. (Other hits in the web tree are `web/scripts/make-fake.mjs` and `web/scripts/shots.mjs`, which are generator and test scripts.)
- `npm ci` at the root (not `npm run setup`: that runs `git config core.hooksPath`, which would change the shared repo; I ran the same installs by hand: root, web, `fixtures/cvs`, `tests/ux`, `uv sync --frozen`), then `node tests/checks/health.ts`: exit 0, last line `PASS 14 rows`. Pass.
- Health rows the report quotes: `ts.as-casts 51 (ceiling 54)` same. `types.web/scripts 164 (ceiling 166)` same. `core.client-names 0` same. `core.pilot-words.web`: report says 17; I get 15 (full run and `--fast`). FAIL as a number (in G2-4), lower than reported.
- Fake mode: `npm run build -- --mode fake` builds; served with `vite preview` on a free local port: sign-in shows 2 cards, yellow bar "Sample data. Changes last until you close this tab.", new job shows the three bank tiles, jobs list 6 rows, 0 page errors. Pass.

### 12. Check command

`node tests/checks/run.mjs` in the clean worktree: exit 1, "Must steps passing: 0 of 23", 18 pass and 159 fail lines. Compared line by line with `.agents/local/checks-final.txt` (the last stored output, 15:10): passed before and fail now: none. Passes now that did not before: Check cold 9, 10, 12. Regressions: 0. Pass. (The 159 fails are UI and other "no script" lines that fail in the stored run too.)

### Report claims, one line each

| Claim | Got | |
|---|---|---|
| Commits `a8d1e96`, `4e09e2a`, `ea15f86`, `bf3daf4` on `main`, live at `bf3daf4` | all in `git log`; `/api/health` shows `bf3daf4` | pass |
| Build 281.12 kB / 280.00 kB, two chunks 15.0 and 15.5 | 280.91 kB; 15.03, 15.54 | numbers differ |
| typecheck 0 errors | 0 | pass |
| health numbers (casts 51, web/scripts 164, client-names 0, pilot-words.web 17) | 51, 164, 0, 15 | one differs |
| scans: 0 hits; 1 "download" hit in a `.tsx` | 0; 1 (the comment) | pass |
| 108 screenshots in `.agents/local/ui3/` | 104 named `<screen>-<client>-<theme>-<lang>.png` plus 4 sign-in = 108 | pass |
| Per-screen smallest font 14 px, lowest contrast 5.0:1 | 14 px; 4.98 (text) and 3.56 in dark (placeholders) | fail (G2-3) |
| Live sign-in: 2 cards, only those texts | same text, word for word | pass |
| Live CV read: pages, lines, marked quotes, 0 download | same shape, 0 download links | pass |
| Live title edit and restore; description not kept | reproduced | pass |
| Live tags: typing finds 7 (bank) and 4 (Silico); picking filters | 7 and 4; filters | pass |
| Tags in a CV's actions menu set its tags (row 15, What changed) | server 422 `unit_id` on both clients | fail (G2-1) |
| Bell 9+ with 15 lines newest first | same | pass |
| Same-name: 2 bank rows "Giao dịch viên · Job board B · ref 4D8395" | same text on live | pass |
| Silico list has no same-name pair | now has one (test job) | note |
| Dark `data-theme=dark` bg rgb(15, 21, 27); VI nav "Trang chủ", "Vị trí tuyển dụng", "Kho CV" | reproduced | pass |
| Bank tiles "A template", "Pasted text", "Budgeted position"; units line "6 main branches, 42 branches and 8 departments"; Silico 2 tiles, "18 client pods" | same | pass |
| "HR position" on no screen | none | pass |
| Where a unit is picked, branches group under main branches | no screen shows it | fail (G2-5) |
| Job reference named by `client.job_ref.label` | field and tile yes; job page and jobs list say "position" | fail (G2-6) |
| `field` places every refusal | title and external_ref refusals sit beside their fields | pass |
| 15 decisions rows dated 4 Dec, UI | rows 137 to 147 and 149 to 152 of `.agents/decisions.md`: 15 | pass |
| Untranslated list: Home, Upload, Runs, a run, AI cost, AI check, Activity log, Settings | confirmed | pass |
| Reduced motion: 0 animations | 0 | pass |
| Files changed exist and hold the change | all listed files exist; the four commits touch only `web/`, `.agents/checks/ui.md`, `.agents/docs/ui-style.md`, `.agents/decisions.md` (no `app/`, `db/`, `tests/`) | pass |
| Citations (`DONE.md` 60, 72 to 74, 77 to 80; `ui.md` checks 2, 8, 9, 10, 12, 13; `core-report.md` "Differences for the UI owner"; gate 2 note 3.77) | each says what the report claims | pass |

Failed Gate 2 items:

- G2-1: tags cannot be saved on a CV from the actions menu on live (server wants `unit_id`; UI sends none).
- G2-2: in the tag dialog the open suggestion list covers Save; a click on Save picks a tag.
- G2-3: dark theme placeholder text is 3.56 to 1 (pass line 4.5) on 5 screens in both clients.
- G2-4: three numbers differ: main script 281.12 and 280.00 kB (real 280.91; fake 280.04) and `core.pilot-words.web` 17 (real 15).
- G2-5: the grouped unit picker is not on any screen, live or fake, for either pilot client.
- G2-6: the job page and jobs list write "position {ref}", not the client's label "Budgeted position".
- G2-7: the CV reader says the file is never sent to the browser; `GET /api/cvs/{id}/file` still serves the PDF as an attachment on live.

Notes (not counted): quick look in a job can link to the sibling job that holds the same CV (bank: opened `31114dac`, link went to `f5f1c7e6`); the Activity page shows raw event names; four action-menu lines read "Later"; `cvFileUrl` is dead code in `client.ts`; Settings says each unit is shown "with its manager and the people who check its shortlists" but lists names only (untouched this wave).

---

## Gate 1: source drift check

Sources read: `docs/_old_feedback` and `docs/feedbacks.md` (owner; the second holds only its heading), `.agents/owner-feedback.md`, `.agents/DONE.md` defaults 60 to 66, 68, 71 to 80, `.agents/platform-core.md` (through `docs/` and the code scans), `.agents/case-brief.md`, `.agents/decisions.md` (UI rows 137 to 152, 15 of them), and `sources/` for the one sentence below.

| Item on screen | Source line | Result |
|---|---|---|
| Sign-in: two client cards, one click as `primary` user, no people | `_old_feedback` "Silico, Carbon bank login should have single user"; DONE 60; decisions row 137 | pass |
| "Pragmati pilot", "Pilot sign-in" | `_old_feedback` "maybe only first home page is acceptable"; DONE 71 (sign-in may say pilot); row 137 | pass |
| "Each client will sign in with its own company account." | not in row 137. Found by me: `sources/assignments/03-feasibility-brief/eval/08-facts.md:13` "Company login ... [assumed]". A promise of a later feature, not cited by the builder | pass with note |
| No "demo" on any screen | DONE 71. Scan of 11 screens per client and the sign-in: 0 hits (title tag "Pragmati") | pass |
| One recruiter per client, nothing hidden by user type | DONE 60, 68; `grep` for `role ===`, `.can`, user-type branches in `web/src` outside `fake/`: none. `shell.tsx:43` shows `title or role` as text only. Row actions come from the server's per-row `actions` | pass |
| Client name or code in a condition outside `web/src/fake/` | `grep -rniE "carbon|silico|ten_"`: 0 | pass |
| CV read in the page, pages marked, no download link or button | `_old_feedback` "Why i need to download PDF"; DONE 80 | pass for the UI |
| `reader.note`: "The file itself is never sent to this browser." | no source says it; live `GET /api/cvs/{id}/file` serves the file (200, attachment). A claim on screen the live site does not back | FAIL (G1-1) |
| DONE 80 says the original is "rendered by the server page by page"; the screen shows the extracted text lines | no decisions row records that choice (row 140 only lists the text call; the brief asked for text). Contradicts the wording of an owner-derived default | FAIL (G1-2) |
| Editable title and description; refusal beside the field | `_old_feedback` "Why I cant edit Job description"; DONE 79; row 141 | pass |
| Title cap 80 | row 139 (AI contract cap) | pass |
| Tag search: 8 matches, 2-letter minimum to make a tag, no dropdown of all | DONE 72; row 142 | pass |
| Bell: count to 9+, 15 lines, 200 events, since-last-opened count in the browser, events shown | DONE 73; row 143. Shows jobs, criteria, CVs arrived, run finished, decision saved, AI refusal. "link answers" and "waiting for me" from DONE 73 are not shown: left out, not invented | pass |
| Same name: second line from title, employer, years, place, source, arrival, else short line, plus 6-character ref | `_old_feedback` "how do I know different CV"; DONE 74; row 144 | pass |
| Light/Dark switch, client colour as the accent, kept in the browser; VI/EN kept in the browser (DONE says per user) | DONE 77, 78; row 145 logs the difference | pass |
| Vietnamese words ("Vị trí tuyển dụng", "Kho CV", "nhãn"...) | row 146 | pass |
| Unit words from data, grouped by `parent_id`; join words "and"/"or" | DONE 62; rows 127, 150 | pass |
| Job reference label from `client.job_ref.label`; no field when null | row 149; core-report "Differences for the UI owner" | pass |
| Activity words for `person.restricted`, `person_scope`, run codes | row 151 | pass |
| Limits copied from the server: description 20,000 (`JobHead.tsx:12`), reference box 80 (`NewJob.tsx:134`) | `api.md:45`, `core-report.md` (`external_ref` 80); server-set, not agent-set, not in `decisions.md` | note |
| Settings text "with its manager and the people who check its shortlists" (older page) | DONE 63, 67 describe it; the page lists names only | note |
| Later slices built while an earlier one fails | none: all owner items of `feedbacks` rows 13 to 22 | pass |

Failed Gate 1 items:

- G1-1: `reader.note` says the file is never sent to the browser; no source, and the live file route serves it.
- G1-2: DONE 80 says the original is rendered page by page; the screen shows extracted text, with no decisions row for the change.

Gate 3 items such as `cvFileUrl` dead code and the open file route are not scored here.

---

GATE 1: FAIL (2 items)
GATE 2: FAIL (7 items)
