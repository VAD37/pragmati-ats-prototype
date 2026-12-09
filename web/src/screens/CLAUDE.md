# web/src/screens/ index

One file per page. Route in brackets.

- `SignIn.tsx` (`/sign-in`): one large card per client; one click opens as the client's one recruiter (`primary`). Nothing else about people (`DONE@d995f05` 60).
- `Home.tsx` (`/`): five numbers, "Needs you", running now, CVs per day, fit across jobs.
- `Jobs.tsx` (`/jobs`): jobs list.
- `NewJob.tsx` (`/jobs/new`): make a job from a template (cards), pasted text or a file, or one of the client's outside references (`client.job_ref`, named by its `label`; picked from a list when `lookup`, else typed). Units are grouped under the unit above them. Lands on the job page.
- `JobPage.tsx` (`/jobs/:id`): a draft shows criteria to confirm; a confirmed job shows the screened list. See [job/CLAUDE.md](job/CLAUDE.md).
- `Upload.tsx` (`/jobs/:id/upload`): the files first, no source and no consent time to fill in (consent is set per source in Settings); beside it the import modules (`upload/ImportPanel.tsx`) with how many new CVs wait and one "Import" click each.
- `Runs.tsx` (`/runs`), `RunPage.tsx` (`/runs/:id`): runs and one run's files; stop a run; type a missing name.
- `Library.tsx` (`/cvs`): CV search; a refused search reads as "no CVs found".
- `Cost.tsx` (`/cost`), `AiCheck.tsx` (`/ai-check`), `Activity.tsx` (`/activity`), `AiCalls.tsx` (`/ai-calls?run=&job=`: every AI call, a row opens the whole entry; reached from a run and from the cost page).
- `Settings.tsx` (`/settings`): every list of the client's own settings, edited where it stands and saved at once (units with manager and review route, people who check, job templates, CV sources, tags, words, link levels, numbers and limits, colour); see `settings/`.
- `share/` (links, shortlists, the check and Confirm), `guest/` (the reviewer's page, `/r/#code`, no sign-in), `modules/` (the client's modules), `admin/` (operations, numbers, erase receipts), `library/` (held CVs, fits), `upload/`: each with its own words in `i18n/`.
