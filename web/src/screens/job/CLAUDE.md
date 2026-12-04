# web/src/screens/job/ index

The parts of one job page.

- `CriteriaReview.tsx`: the drafted criteria; edit, move between must-have and nice-to-have, confirm.
- `Screened.tsx`: the screened list. Band strip that is also the filter, filters, list of CV rows, live-run strip.
- `QuickLook.tsx`: the side panel for one CV. Criteria with the quoted line, pages read, sources, other jobs.
- `steps.tsx`: the four steps of a new job (make, confirm, upload, see who fits); `markNew`/`isNew` for the "New" mark in the jobs list.
- `actions.tsx`: the one actions menu (button, right click, Shift+F10) and the move or reject dialog (reason of 20 characters or more).
