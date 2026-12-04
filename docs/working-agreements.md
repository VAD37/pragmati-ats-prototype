# Working agreements

## **MUST**

- **Index-only CLAUDE.md files.** subfolder upto 4 level from roots gets its own `CLAUDE.md`.
## Some basic guidelines

- **Restrict product fit based on `sources/data-room/`.**
- **Real core, mocked edges.** Front end, back end and database are real, and API calls read the database. Only systems outside the ATS are mocked (HCM, Bench ERP, payroll, job boards, AI model, sign-in), each documented and running.
