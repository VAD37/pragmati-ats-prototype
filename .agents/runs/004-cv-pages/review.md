# Round 004 cold review: CV as pages

Reviewer: cold code review, read-only. 5 Dec.
Scope: A = commit 6512597 (web, fake mode). B = server work in progress in the working tree (render.py, pageview.py, screening.py, share.py, intake.py, schema.sql, api.md section 8).
Method: read the code; ran `app/jobs/render.py` and `app/jobs/extract.py` from the repo venv (PyMuPDF 1.25.1) against crafted PDFs and 40 fixture PDFs.
Probe scripts (not in the repo): C:\Users\vad\AppData\Local\Temp\claude\s\213020623143\scratchpad\t\probe2.py (long line), probe3.py (font map), probe5.py (fixtures).
Fixtures: 40 PDFs, anonymous level: 125 pages ready, 1 not text, 0 withheld. The redaction works on clean PDFs. Every leak below needs a PDF whose text layer does not match what is drawn on the page.

The common cause of findings 1 to 3: the check after redaction reads only the PDF's text layer (`page.get_text`), but the PNG shows the drawn pixels. Anything drawn that is not in the text layer, or that is in it under other letters, passes the check.

## FIX NOW

1. CONFIRMED. A line over 1000 characters hides what comes after character 1000 from both the mask and the check.
   - Where: app/jobs/render.py:33 `clean` cuts at 1000 and is used for the re-read at render.py:118. app/jobs/extract.py `clean` cuts the stored line the same way.
   - Input: one PDF line made of 1000 invisible characters (render mode 3, 0.2 pt), then `leak.me@example.com` at 12 pt on the same baseline.
   - Seen: the stored line has 1000 characters and no email, so the mask finds nothing. The re-read has no email, the page is `ready`, and the PNG shows the email (661 dark pixels on that line). A candidate who wants to be identified can do this on purpose.
   - Fix: in render.py, run the re-read check on the full lines, without the cut. Withhold any page whose extracted line is over 1000 characters.

2. CONFIRMED. The text layer can say different letters than the glyphs show, and the check passes.
   - Where: app/core/pageview.py:108-127. The check only sees `out["text"]`, and `"�"` is its only guard against unreadable text.
   - Input: Helvetica with a ToUnicode map shifted by one letter. The page draws "John Smith"; the text layer reads "Kpio Tnjui", with no `�`.
   - Seen: `left_over(..., {"name": "John Smith"}, {"name"})` returns `[]`, the page passes, and the PNG shows "John Smith" (saved as scratchpad\t\tounicode.png).
   - Real-world triggers:
     - Broken or subset font maps.
     - Legacy Vietnamese encodings (TCVN3 ".Vn*" fonts, VNI fonts), where the stored text has the wrong accents.
     - A name taken from somewhere other than the CV text (persons.name already set before the mask step), so the mask never finds it in the text.
   - Fix, the cheapest guard: at levels that hide the name, withhold every page of a CV when the mask step found no span of the person's own name (found_by `pattern`, kind `name`).
   - More guards:
     - Withhold pages that use a font with no ToUnicode map and a non-standard encoding.
     - Withhold pages that use a font named `.Vn*` or `VNI-*`.

3. PLAUSIBLE: the mechanism is confirmed in the code; the real-world trigger is not proven. Vector drawings are never removed and never checked.
   - Where: render.py:78 and :101 pass `graphics=0`, and nothing else looks at drawings.
   - Input: a CV whose name heading was exported as outlines (Canva, Figma "outline text", some PDF printers), or an employer logo drawn as vector paths. A vector logo matters at the anonymous level, where the employer is hidden.
   - Seen: neither is text or an image, so the mask, `images_left` and `left_over` all miss them. The PNG shows the name or logo, and the page is `ready`.
   - Fix: for every guest level, also add one full-page redaction with text NONE, images REMOVE and graphics REMOVE_IF_TOUCHED, so only text glyphs are left to draw. The guard in item 2 also catches an outlined name.

## FIX SOON

Server, leaks and fail-closed gaps:

4. PLAUSIBLE. A photo drawn some other way than as a plain image (a tiling pattern fill, as Chrome's CSS `background-image` prints it, or a soft mask) may not be listed by `get_image_info`. Then it is neither removed (render.py:74-78) nor counted (render.py:119). The full-page redaction in item 3 narrows this. A test with a pattern-filled photo is needed.

5. CONFIRMED. A span with empty text is skipped silently and not counted as missing (render.py:89-91; pageview.py:91-92 gives "" when the cv_text line is absent). Count it as missing, so the page is withheld.

6. CONFIRMED, input from code only. make_guest_pages renders the CV named in the payload (pageview.py:151 `p["cv_id"]`), but stores the pages under the view's cv_id (schema guest_page_put). `work_add` lets r_user queue `guest_pages` with any visible cv_id (schema.sql work_add allow-list). Today only build_views queues it, so this is defence in depth. Fix: take cv_id from the view, for example have guest_pages_start return it.

Server, flows that stall:

7. CONFIRMED. Guest pages can stay `pending` for ever.
   - Input:
     - The work row fails 3 times (a psycopg error, a worker restart).
     - Or a heavy PDF: up to 30 pages x 20 s = 600 s, longer than LEASE_SECONDS 180 (app/core/queue.py:21). The row is claimed again while it still runs, renders twice, and ends `failed` after 3 claims.
   - Seen: the reviewer sees "Being prepared", then after 60 s "taking longer than usual", and nothing else.
   - Fix:
     - Store `withheld` with reason `not_made` when the row fails for good.
     - Bound the total time per view.
     - Or queue one row per page.

8. CONFIRMED. The api's thread pool can be starved.
   - Where: `cv_page` is a sync route (screening.py:422). It waits up to 25 s for a slot (pageview.py:53), then up to 20 s for the child.
   - Input: one signed-in user fires about 40 page requests (Starlette's default pool is 40 threads).
   - Seen: every other sync route, health included, stalls for about 45 s.
   - Fix:
     - Fail at once with 503 when both slots are busy, with no 25 s wait.
     - Or move the wait out of the thread pool (async route plus `anyio.to_thread` with a limiter of 2).
     - Add a per-user limit.

9. PLAUSIBLE. `preexec_fn` (pageview.py:58) is not safe in a threaded process (Python docs), and the api runs many threads. The child can deadlock before exec, which ends as render_timeout (422 or withheld). Fix: set RLIMIT_AS inside render.py `main()` before pymupdf is imported, and drop preexec_fn.

10. CONFIRMED. All guest-page rendering shares the jobs part's 2 threads (JOBS_THREADS=2) with unpack, read and mask for every client. One send for 10 people x 2 levels x 3 pages queues 20 rows and 60 renders ahead of new uploads. Fix: give this kind its own thread, or a lower priority.

Server, small ones:

11. CONFIRMED, minor.
    - Render error `no_page` gives 422 page_unreadable, not 404 (screening.py:455-456).
    - A PDF whose cv_files row is gone gives 404 where 409 is checked later (screening.py:434-437).
    - make_guest_pages labels "no file bytes" as `identity_step_missing` (pageview.py:171-172).

12. Note. `pages_key` (pageview.py:131-136) does not change when `patterns.py` changes without a mask VERSION bump. A view made again would then keep pages that were checked with the old patterns. Bump `pageview.VERSION` whenever patterns change, or put a hash of the patterns in the key.

Rights (db/schema.sql):

- No finding.
  - `REVOKE EXECUTE ON ALL FUNCTIONS ... FROM PUBLIC` (2725) covers the new functions.
  - All 5 new functions set `search_path = public, pg_temp`.
  - `_guest_view` (1856) makes the same `_guest_link` (live, level offered) and `_guest_list` (shortlisted, view at the link's level, token) checks as guest_person.
  - guest_page filters on `view_at = v.created_at`, so pages of a view made before are never served.
  - guest_page_put and guest_pages_start check `client_id = ctx_client()`.
  - guest_pages has no grant and no policy, so it is functions only.
  - Erase: erase_person deletes by person_id, and the cvs, persons and shared_views FKs cascade. Taking a link back is handled by `_guest_link`.

Tests (item 6 of the plan):

13. The planned tests would pass with findings 1 to 4 still open.
    - "The re-read text has no name" reads the same text layer the check reads, so it is circular.
    - "The stored pages pass the scan" runs the producer's own scan.
    - "The masked page differs from the original" is true for any change at all.
    - The fixtures are clean generated PDFs, and all 125 pages pass.
    - Add fixtures that must come out `withheld`, or show no leak in pixels:
      - a 1000+ character line
      - a shifted ToUnicode font
      - an outlined name
      - a vector logo
      - a pattern-filled photo
      - a rotated page with a photo (it passed my probe; keep it as a regression)
    - Pixel test: build the PDF with a known name box, and assert that the PNG pixels in that box are the grey fill colour.
    - SQL: r_user and r_guest cannot execute guest_page_put or guest_pages_start; guest_page with another link's token raises person_not_found; after take-back guest_page raises link_taken_back.

What guest.py (not written yet) must not get wrong:

- Read pages only through `guest_page(token, n)` in a `_tx(link_id)` as r_guest. Never read cv_files, never call pageview.render, never fall back to the original.
- Map the errors:
  - person_not_found and page_not_found (P0002) -> 404
  - `pending` -> 409 page_pending
  - `withheld` -> 403 page_withheld
  - link_* (42501) -> the existing refusals
  - anything else -> 500, never an image
- Send bytes only when state is `ready`, png is not null and starts with the PNG signature. Send them with `pageview.PNG_HEADERS`.
- Build `pages` with `guest_pages(token)` in the same transaction as guest_person, so the list and the view agree.
- Validate `n` as an int of at least 1, before the database is asked.

Screens (commit 6512597):

14. CONFIRMED. In real mode an `<img>` cannot read the error code.
    - Where: PageImage.tsx:57 `onError={fail}`.
    - Seen: a recruiter's "Identity hidden" page that the server answers with 403 page_withheld shows "This page did not load." and a Retry that fails every time. api.md section 8 says treat it as a plain line, no retry. The same happens for 503 busy (no wait) and 401.
    - Fake mode hides this, because `pageSrc` reads the code there.
    - Fix: in real mode, fetch the image, read the status, and turn the body into a blob URL (revoke it when the image goes away). Or send a HEAD request first.

15. CONFIRMED. Guest.tsx:270-281 polls 20 times x 3 s = 60 s, then stops for good, with no button to ask again. With item 7 or 10, 60 s is short. Add a "Check again" button that resets `polls`.

16. CONFIRMED, wording.
    - `pv.withheld` says "Read the text below". At the anonymous level there is no CV text below, only the short CV and the checks.
    - Fake mode draws "[name hidden]" and hides the name at every level. The real server writes "[NAME]", and the masked level shows the name. The screenshots therefore do not show the real masked level.

17. Note. With no `page_view` in the reply (an older server), a PDF is labelled "This kind of file is shown in text." (CvReader.tsx). That is harmless while web and server ship together.

Screens, checked with no finding:

- The switch: native buttons with aria-pressed, in a labelled group, focusable, wrapping at 1366 x 768.
- Image width is capped by the panel.
- `draggable=false`. No download link.
- Right-click "Save image" still works; it is no easier than a screenshot.
- The Vietnamese dictionary has every key.
- No client name or internal code in the new words.

Counts: FIX NOW 3 (2 confirmed, 1 plausible). FIX SOON 14: 10 server (items 4-12 and the guest.py list), 1 tests (item 13), 3 screens (items 14-16). Notes 1 (item 17).
