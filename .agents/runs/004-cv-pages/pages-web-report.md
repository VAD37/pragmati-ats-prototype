# pages-web report

- Commit 6512597 (pushed to main). Files: web/src (CvReader, Guest, PageImage, api/pageimg, fake/pages, dictionaries pageview.en/vi, styles appended), web/scripts/pages-walk.mjs.
- Recruiter reader: opens on "Original file" (page images, lazy, skeleton, retry line), switch "Identity hidden" / "Text as read"; `page_view` false: text plus one line. No download, no link, draggable off.
- Guest page: under "Show more", section "CV, identity hidden" above the checks and text; ready / pending (asked again every 3 s, 20 times, then a plain line) / withheld (contract line) / `[]` no section.
- One helper `web/src/api/pageimg.ts` for both modes: real = the path as a plain `<img>`; fake = data URL from `web/src/fake/pages.ts`.
- BeforeAfter untouched.
- Check: `cd web && npm run typecheck && npm run build` -> `built in 2.52s`, typecheck clean. Pre-commit hook passed.
- Walk (fake): `node web/scripts/pages-walk.mjs http://localhost:5191` -> `{"sideways":false,"notPdfSections":0,"errors":[]}`. 1366 x 768, no sideways scroll, no console error.
- Shots in `.agents/local/pages/`: recruiter-original.png, recruiter-hidden.png, recruiter-text.png, guest-ready.png, guest-pending.png, guest-pending-then-ready.png, guest-withheld.png. All looked at.
- Fake hooks (sessionStorage): `fakePages` = ready|pending|withheld|none, `fakePageFail` = page number.
- Real server walk not run: pages-server had pushed nothing and `api.md` had no round 004 section at the time of finishing. Shapes coded to the plan contract only.
- Left: re-read `api.md` round 004 when the server builder writes it and match any shape change; walk the four shots on a real stack; dark theme and Vietnamese not screenshotted (dictionaries complete, typed).
