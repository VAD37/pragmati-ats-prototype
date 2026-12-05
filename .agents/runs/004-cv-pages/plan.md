# Round 004: the CV itself on the screen, as pages

Owner, 5 Dec, in session (rank 1, overrules `DONE.md` defaults 24 and 80 where they differ):

> recruiter cannot see original PDF, file/view from CV uploaded. Same with shortlister who reading CV. they only see AI output and not original CV that have been anonymized. check original sandbox repo from pragmati course, they just edit pdf file text

What it means here:

- A signed-in user who may open a CV sees the uploaded file itself, page by page, in the page (no download, no file link).
- A reviewer on a link sees the same CV pages with identity hidden at the link's level: the text of the PDF is replaced in place, the layout stays. Today the reviewer sees only the short CV the AI made (anonymous) or the lines of text (masked).
- The course sandbox and lab hold no PDF code to copy (`sources/data-room/05_tech_sandbox/sandbox/service_stub.py` and the lab's `app/extract.py` only cut plain text). So: PyMuPDF (already pinned, `pymupdf==1.25.1`) redaction: find the text, replace it with the mark, render the page to PNG. Nothing new to install.

Two builders at once, own files only. Rules 2 to 9 and 11 (caveman mode) of `runs/003-build-all/plan.md` hold; `GUIDE.md` sections 5 and 7 hold. Report: `.agents/runs/004-cv-pages/<name>-report.md`, short fact lines.

## The contract (both builders code to this; the server builder copies it into `api.md` first)

```
GET /api/cvs/{id}                       existing; adds  "page_view": true|false   (true: the file is a PDF and its bytes are stored)
GET /api/cvs/{id}/pages/{n}?view=original|masked      n from 1
    200 image/png   Cache-Control: no-store, private; Content-Disposition: inline; X-Content-Type-Options: nosniff
    view=original (default): the page as uploaded. One `cv.original_opened` event when n = 1.
    view=masked: identity hidden as the AI is sent it (mask.AI_KINDS and referees), the mark in place of the text.
    404 not_found (CV or page), 409 no_page_view (not a PDF), 422 bad_request (view), 422 page_unreadable (the file would not render)
    Not tied to the `cv_download` setting: this is reading in the page, not a download. `GET /api/cvs/{id}/file` stays as it is.

GET /api/guest/people/{token}           existing; adds  "pages": [{"page": 1, "state": "ready"|"pending"|"withheld"}]   ([] when the CV is not a PDF)
GET /api/guest/people/{token}/pages/{n}
    200 image/png, same headers.  The page at the link's level, identity hidden.
    404 not_found, 409 page_pending ("This page is being prepared. Try again in a moment."), 403 page_withheld ("This page cannot be shown with identity hidden. Read the text below.")
```

## `pages-server` (Opus)

Own: new `app/core/pageview.py`, a child-process entry for rendering (new file in `app/jobs/` or a mode of `extract.py`), `app/api/screening.py` (the new route only), `app/api/guest.py`, `app/core/ops/share.py`, `app/core/ops/work.py`, `app/jobs/worker.py` and `intake.py` (a new work kind only), `db/schema.sql`, `db/tests/**`, `tests/unit/**`, `tests/api/**`, `scripts/seed-demo.mjs` (only if the seed must wait for pages), `api.md`, `tables.md`, `events.md`, the `CLAUDE.md` index lines of folders you add files to.

1. **Render, in a child process** with the limits `intake.read_file` already uses (empty environment, memory cap, time cap). PDF bytes in, PNG out, about 110 dpi, width at most 1,240 px. Never parse a PDF inside the api or worker process itself. At most 2 renders at once per process.
2. **Hide by replacing text.** For each span to hide (`mask_spans`: page, line, start, len, kind; referees always): the string is `cv_text` line text `[start:start+len]`. Find the PDF line whose cleaned text equals the `cv_text` line (same `clean` as `extract.py`), then `page.search_for(string, clip=<that line's box>)`; if the line is not found, search the whole page. `add_redact_annot(rect, text=<mask.MARK of the kind>, fill=<light grey>)`, then `apply_redactions()`. A line held back as an instruction (`cv_masked_lines.held_back`) is redacted whole. For every guest level also remove every image on the page (a photo is identity; the text mask has no photo kind).
3. **Fail closed, guest side.** After redaction and before rendering, read the page's text again from the redacted document and run the existing checks on it (`share.left_over` with the person, the level's hidden kinds and the learned employers; the referee rules of `mask.scan`). Anything left, or a page with status `image` or `unreadable_font`: the page is `withheld`, no PNG is stored. Never store or serve a guest page that did not pass.
4. **Guest pages are made when the views are made, not when the guest asks.** `build_views` (or the send) queues one work row per shared view; the jobs part renders and stores the PNGs in a new table keyed by the shared view and page (bytes, state). The guest reads them through new `SECURITY DEFINER` functions granted to `r_guest`, shaped like `guest_person` (same link, level and token checks). `r_guest` gets no right on `cv_files`. Rows go when the view, the link's person or the CV goes: erase (`work.CV_TABLES` or a cascade) must leave none; add it to the erase test. Views rebuilt: old pages replaced.
5. **Signed-in route**: renders on request from `cv_files`, as the caller (`user_tx`, `_cv`), so the fences hold as for `/text`.
6. **Tests that fail without the code:** unit (`tests/unit/test_pageview.py`): a fixture PDF from `fixtures/cvs/files/` redacted at the anonymous level has no name, email, phone, employer or referee in its re-read text and no image; a span the search cannot find gives `withheld`, not a page. API (`tests/api/stepNN-cv-pages.mjs`, in `run-all.mjs`): original page 1 is a PNG and writes one event; masked page is a PNG that differs from the original; a second client's user gets 404; the guest gets `ready` pages after the send (poll up to 30 s), a PNG at each, 404 past the last page, and nothing after take-back; an anonymous-level link's stored pages pass the scan for every seeded shortlisted person of both pilots (count hits, want 0). SQL: `r_guest` cannot select the page table or `cv_files` directly.
7. **Prove** on your own stack (`docker compose -p pages-server`, your own port, not `pragmati-dev`; never any `docker ... prune`; remove only your own stack by name at the end): pytest, SQL tests, `node tests/api/run-all.mjs`, `node tests/checks/health.ts`. Save one original and one anonymous PNG of the same page under `.agents/local/pages/` and name them in the report.
8. The schema changes: say "schema changed" in the commit message. Push when green; the orchestrator reseeds live.

## `pages-web` (Sonnet)

Own: `web/src/**` (screens, api, fake, both dictionaries, `styles.css` by appending). Use the `frontend-design` skill. Start now in fake mode against the contract above; do not wait for the server.

1. **`CvReader`** (the CV preview over the list and the CV page): when `page_view` is true it opens on "Original file": the page images one under another, each with "Page n of N", loaded lazily, a skeleton while loading, a plain line and a retry when a page fails. A switch with three choices: "Original file", "Identity hidden" (`view=masked`), "Text as read" (what the reader shows today, with the quoted lines marked). When `page_view` is false: the text, as today, with one line saying this file type is shown as text. No download button, no link to the image, `draggable={false}`.
2. **Guest page** (`web/src/screens/guest/`): for each person, under what is there now, a section "CV, identity hidden": the pages from `pages`. `pending`: "Being prepared", asked again every 3 s, at most 20 times. `withheld`: the plain line of the contract. `[]`: no section.
3. **Before and after** (`screens/share/BeforeAfter.tsx`): leave as it is.
4. **Fake mode**: `src/fake/` answers the new routes with a generated page image (a data URL is fine) so every state can be seen: ready, pending then ready, withheld, not a PDF. Images come through one helper in `src/api/` that both modes use.
5. Every new word in both dictionaries. 1366 x 768: a page image fits the panel width, never wider. Reduced motion respected.
6. **Prove**: `npm run typecheck`, `npm run build`, and a headless walk in fake mode with screenshots under `.agents/local/pages/` (recruiter original, recruiter hidden, guest ready, guest withheld). When `pages-server` has pushed, walk the same four on a real local stack and say which passed.
