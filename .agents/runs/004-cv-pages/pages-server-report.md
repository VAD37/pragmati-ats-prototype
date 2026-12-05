# pages-server report (5 Dec, resumed; local commits only, nothing pushed)

## Git
- 31e8702 api.md section 8 (contract). 6f948dc the whole server change ("schema changed"): render.py, pageview.py, screening.py, guest.py, share.py, intake.py, schema.sql, SQL tests, unit tests, API test step05-cv-pages.mjs, api.md, tables.md, events.md, index lines. Pre-commit hook passed. Not pushed.

## What the owner can click (stack `pages-server`, http://localhost:8090, AI mock, left running)
- Sign in: "Open Carbon" (u_cb_recruiter). Jobs > Payment Operations Specialist > any CV > "Read the CV": Original file / Identity hidden / Text as read.
- Reviewer: http://localhost:8090/r/#6a399zugc7 , password rv4fyBh4eyv9 (anonymous level, Payment Operations Specialist, 5 people, ends 8 Dec 09:21). Open it in a private window, type the password, open a person: the CV pages with identity hidden.

## Built
- `GET /api/cvs/{id}/pages/{n}?view=original|masked` (PNG, rendered on request in a child process). `page_view` in `GET /api/cvs/{id}`.
- Guest pages: made by the jobs part when a view is made (work kind `guest_pages`), stored in `guest_pages` (no grant, no policy; r_guest reads them only through `guest_pages(token)` and `guest_page(token, n)`; r_jobs writes them only through `guest_view_cv`, `guest_pages_start`, `guest_page_put`). `GET /api/guest/people/{token}` adds `pages`; `GET /api/guest/people/{token}/pages/{n}`.
- r_guest has no right on `cv_files` (SQL test 89).

## Review 004: closed, by number
- 1 (line over 1,000 chars): the re-read check reads whole lines; `long_lines` > 0 withholds (`long_line`). Test: crafted PDF, 1,000 invisible chars then an email.
- 2 (text layer differs from the glyphs): at a level that hides the name, every page is withheld when the mask step has no `name`/`pattern` span (`name_not_in_text`); pages with `.Vn*`/`VNI-*` fonts withheld (`legacy_font`). Signed-in masked view checks the same. Tests: a CV whose stored name the text never shows; font names.
- 3 (vector drawings): every masked or guest page first gets one full-page redaction (text NONE, images REMOVE, graphics REMOVE_IF_TOUCHED); `drawings_left` > 0 withholds. Pixel test: a black vector box is gone and the name's box is the grey fill.
- 5: an empty span counts as missing (test).
- 6: the CV comes from the view (`guest_view_cv`), never the payload.
- 7: on the work row's last try a failure stores every page `withheld` (`not_made`); one view stops rendering at 120 s (rest `not_made`), inside the 180 s lease.
- 8 in part: the signed-in route answers 503 busy at once (no 25 s wait). No per-user limit.
- 9: `preexec_fn` dropped; render.py sets RLIMIT_AS itself in `main()` before PyMuPDF loads.
- 11: `no_page` gives 404; no file bytes gives 409 no_page_view; "no file" has its own reason `no_file`.
- 12: `pages_key` holds a hash of patterns.py, mask.py and pageview.py.
- guest.py list: pages only through `guest_page` as r_guest; bytes only when ready and the PNG signature checks; `pages` in the same transaction as guest_person; n checked (1..1000) before the database.

## Review 004: left
- 4 (pattern-filled photo): narrowed by item 3's full-page redaction (images REMOVE); no pattern-fill test.
- 8 rest: no per-user limit on the signed-in route.
- 10: guest pages share the jobs part's 2 threads (no own thread or priority).
- 13 in part: crafted tests for 1, 2, 3, 5 added; no shifted-ToUnicode PDF built (tested through the mask outcome instead), no outlined-name PDF, no rotated-page regression.
- 14-17: web (pages-web's).

## Tests (8090 build of the review fixes)
- pytest: 254 pass (test_pageview.py 13).
- SQL tests (throwaway `pages-server-dbtest`): 463 pass, 0 fail.
- API: run-all against 8090: all 38 passed (step05-cv-pages: carbon 11 pages ready, silico 8, 0 withheld; ready = PNG, withheld = 403).
- health.ts --fast --staged (pre-commit): pass. Full health.ts rows 2, 4, 5, 6 were FAIL before the fixes, partly from other builders' open work in the same tree; my files: ruff format clean, my suppressions removed; pyright still reports 2 errors in screening.py that are in HEAD already (type_name, make_tag).
- Guest pages on 8090 after the seed, run-all and the walk: anonymous 36 ready, masked 39 ready, 0 withheld; guest_pages work 662 done, 0 failed.

## Browser walk (headless Chromium on 8090)
- `.agents/local/pages/real-1-recruiter-original.png`: Read the CV > Original file, page 1 of 3, name, phone, email, ID shown.
- `real-2-recruiter-identity-hidden.png`: Identity hidden: [NAME], [PHONE], [EMAIL], [ADDRESS], [ID], [BIRTH DATE] grey boxes; employers stay (AI level).
- `real-3-recruiter-links.png`: the anonymous link sent, Waiting.
- `real-4a-reviewer-list.png`: the reviewer's list, "You see: Anonymous".
- `real-4-reviewer-pages.png`: Person 1, "CV, identity hidden", page 1 of 2: [NAME], [PHONE], [EMAIL], [ADDRESS], [ID], [BIRTH DATE], [PAY], [EMPLOYER] grey boxes; no photo.

## Decisions
- r_jobs has no right on `shared_views` or `guest_pages`: SECURITY DEFINER functions check the view's `created_at`.
- The server middleware sets `Cache-Control: no-store` on every answer and drops "private"; api.md says so (server.py not mine).
- Withhold reasons are stored, never sent to the guest; the guest sees one plain line.
