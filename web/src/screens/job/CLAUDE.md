# web/src/screens/job/ index

The parts of one job page.

- `CriteriaReview.tsx`: the drafted criteria; edit, move between must-have and nice-to-have, confirm.
- `Screened.tsx`: the screened list. Band strip that is also the filter, filters, list of CV rows, live-run strip.
- `JobHead.tsx`: the job's title (editable) and meta line, and `JobText`, the full description (editable); refusals show beside the field.
- `QuickLook.tsx`: the side panel for one CV. Summary tab (criteria with the quoted line, pages read, sources, other jobs) and "Read the CV" tab.
- `CvReader.tsx`: the CV's read text, page by page, quoted lines marked. No download.
- `steps.tsx`: the four steps of a new job (make, confirm, upload, see who fits); `markNew`/`isNew` for the "New" mark in the jobs list.
- `actions.tsx`: the one actions menu (button, right click, Shift+F10) and the move or reject dialog (reason of 20 characters or more), and the tags dialog.
- Notes and tags on a job sit under the job's meta line (`JobHead.tsx`); the CV menu's "Write a note" opens the notes dialog. `GET/POST /api/notes`, `PUT /api/jobs/{id}/tags`.
