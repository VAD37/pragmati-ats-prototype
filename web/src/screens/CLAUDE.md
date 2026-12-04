# web/src/screens/ index

One file per page. Route in brackets.

- `SignIn.tsx` (`/sign-in`): mock sign-in, users grouped by client.
- `Home.tsx` (`/`): five numbers, "Needs you", running now, CVs per day, fit across jobs.
- `Jobs.tsx` (`/jobs`): jobs list.
- `NewJob.tsx` (`/jobs/new`): make a job from a saved job, pasted text or a file.
- `JobPage.tsx` (`/jobs/:id`): a draft shows criteria to confirm; a confirmed job shows the screened list. See [job/CLAUDE.md](job/CLAUDE.md).
- `Upload.tsx` (`/jobs/:id/upload`): one batch from one source, with consent time.
- `Runs.tsx` (`/runs`), `RunPage.tsx` (`/runs/:id`): runs and one run's files; stop a run; type a missing name.
- `Library.tsx` (`/cvs`): CV search; a refused search reads as "no CVs found".
- `Cost.tsx` (`/cost`), `AiCheck.tsx` (`/ai-check`), `Activity.tsx` (`/activity`).
