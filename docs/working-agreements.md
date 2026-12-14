# Working agreements

## **MUST**

- **Index-only CLAUDE.md files.** subfolder upto 4 level from roots gets its own `CLAUDE.md`.
## Some basic guidelines

- Work directly on the repository’s default branch. The prototype uses `main` and the course repository uses `master`.
- Import each required course source locally for the next agent. Record its original URL, verified local path and any missing material in the [source index](sources.md). Session notes and the timestamped transcript satisfy the recording requirement.

- **Restrict product fit based on `sources/data-room/`.**
- **Real core, mocked edges.** Front end, back end and database are real, and API calls read the database. Only systems outside the ATS are mocked (HCM, Bench ERP, payroll, job boards, AI model, sign-in), each documented and running.
