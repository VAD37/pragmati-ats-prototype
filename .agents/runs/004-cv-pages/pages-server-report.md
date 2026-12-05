# pages-server report (stopped at 08:48 by the orchestrator's deadline; nothing pushed)

## State of git
- Local commit 31e8702 "api.md: round 004 contract, CV pages routes" (only `.agents/docs/architecture/api.md`, section 8). Made before the stop order. NOT pushed: main is ahead of origin by 1. Any later push from this tree carries it.
- Everything else uncommitted in the working tree. Backup: `.agents/local/pages/pages-server.patch` (diff of app, db, tests, scripts, .agents/docs), plus copies of the new files `pageview.py`, `render.py`, and `pages-server-api-md-commit.patch`.
- No `pages-server` Docker stack was ever started (nothing to remove).

## Written (uncommitted)
- `app/jobs/render.py` (new): child-only entry, `python -m app.jobs.render`; JSON spec line + PDF on stdin, JSON line + PNG on stdout. 110 dpi, width <= 1240 px. Redaction: images removed first (own pass, text kept), then held lines whole, then each span searched inside its PDF line box (fallback whole page), grey box with the mark; reports `missing`, `images_left`, re-read text.
- `app/core/pageview.py` (new): `render` (child with empty env, 256 MB, 20 s, 2 at once per process), `spec`, `referee_names`, `withheld` (fail closed: not text, render failed, span not found, image left, U+FFFD, `share.left_over`, referee names), `pages_key`, `make_guest_pages` (the `guest_pages` work kind).
- `app/core/ops/share.py`: `build_views` returns `created_at` and queues one `guest_pages` work row per view (payload cv_id, application_id, level, view_at, hidden).
- `app/jobs/intake.py`: kind `guest_pages` registered.
- `app/api/screening.py`: `page_view` in `GET /api/cvs/{id}`; `GET /api/cvs/{id}/pages/{n}` (original/masked, event on n=1 original, 403 page_withheld, 409, 422, 503 busy).
- `db/schema.sql` (schema changed): table `guest_pages` (FK cascade to shared_views, cvs, persons; no grant, no policy), functions `_guest_view`, `guest_pages(token)`, `guest_page(token, n)` (r_guest), `guest_pages_start`, `guest_page_put` (r_jobs); event keys `share.pages_made`; `guest_pages` allowed in `work_add` for r_user.

## Run and result
- Fixture experiment (in-process, uv, no DB, `C:/Users/vad/AppData/Local/Temp/claude/s/213020623143/scratchpad/exp2.py`): 90 readable fixture PDFs, 256 pages, at anonymous, masked and AI levels: 255 ready, 1 withheld each (cb-020 page 2, not text). 0 withheld for a leak or a span not found.
- Sample: `.agents/local/pages/exp-original.png`, `.agents/local/pages/exp-anon.png` (cb-003 page 1; name, phone, email, address, link, employers, referee replaced by marks).
- `compileall` of the touched Python files: passes.

## Never run
- pytest, SQL tests, `node tests/api/run-all.mjs`, `node tests/checks/health.ts`, the pre-commit hook on code, any Docker build. Schema not loaded once: the SQL may have errors.

## Left
- `app/api/guest.py`: `pages` in `GET /api/guest/people/{token}` and `GET /api/guest/people/{token}/pages/{n}` (409 page_pending, 403 page_withheld, 404).
- Tests: `tests/unit/test_pageview.py`, `tests/api/stepNN-cv-pages.mjs` (+ run-all picks it up by name), SQL: r_guest refused on `guest_pages` and `cv_files`, `guest_pages` in the erase walk (`db/tests/40_erase.sql`, `00_setup.sql` row).
- `tables.md`, `events.md` (`share.pages_made`), `app/jobs/CLAUDE.md` and `app/core/CLAUDE.md` index lines.
- Own stack proof, the two PNGs from the real stack, then commit with "schema changed" and push when allowed.

## Decisions
- r_jobs gets no right on `shared_views` or `guest_pages` (an existing SQL test refuses r_jobs on shared_views): it writes pages through two SECURITY DEFINER functions that check the view's `created_at`.
- Signed-in `view=masked` runs the same leak check as the guest and answers 403 `page_withheld` when it fails (contract addition, written in api.md section 8).
- 503 `busy` when renders stay full 25 s (written in api.md section 8).
- Known limit: text drawn as vector outlines (no text layer) is not seen by the check; a page with no text at all is withheld.
