# web/src/screens/ index

One file per page. Route in brackets.

- `SignIn.tsx` (`/sign-in`): one large card per client; one click opens as the client's one recruiter (`primary`). Nothing else about people (`DONE.md` 60).
- `Home.tsx` (`/`): five numbers, "Needs you", running now, CVs per day, fit across jobs.
- `Jobs.tsx` (`/jobs`): jobs list.
- `NewJob.tsx` (`/jobs/new`): make a job from a template (cards), pasted text or a file, or one of the client's outside references (`client.job_ref`, named by its `label`; picked from a list when `lookup`, else typed). Units are grouped under the unit above them. Lands on the job page.
- `JobPage.tsx` (`/jobs/:id`): a draft shows criteria to confirm; a confirmed job shows the screened list. See [job/CLAUDE.md](job/CLAUDE.md).
- `Upload.tsx` (`/jobs/:id/upload`): one batch from one source, with consent time.
- `Runs.tsx` (`/runs`), `RunPage.tsx` (`/runs/:id`): runs and one run's files; stop a run; type a missing name.
- `Library.tsx` (`/cvs`): CV search; a refused search reads as "no CVs found".
- `Cost.tsx` (`/cost`), `AiCheck.tsx` (`/ai-check`), `Activity.tsx` (`/activity`).
- `Settings.tsx` (`/settings`): what each client will edit here, with what is set today. Editing comes later.
