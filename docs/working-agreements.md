# Working agreements

- **Index-only CLAUDE.md files.** Every folder's `CLAUDE.md` lists what is in it and links to it. Detail goes in the docs, not in `CLAUDE.md`. A new folder gets its own `CLAUDE.md`.
- **Gates come first.** The plan and its three human gates are in `sources/workspace/01-plan.md`. Don't build past an open gate. No stack, framework or code before Gate 2.
- **Case data comes from `sources/data-room/` only.** The instructors' answer pack is deliberately not linked; never look for it. Never use the Session 5 lab repo.
- **No real personal data** in fixtures, logs, events or screenshots. Synthetic data is labelled synthetic and built from data-room facts.
- **Real core, mocked edges.** Front end, back end and database are real, and API calls read the database. Only systems outside the ATS are mocked (HCM, Bench ERP, payroll, job boards, AI model, sign-in), each documented and running.
- **Happy path first,** then edge cases. Every flow has a recovery path.
- **No auto-reject.** The AI only bands CVs. Recruiters can override; every override is logged with who and why.
- **Both clients, always.** A shared flow must visibly work for Carbon Bank (one company) and for Silico (many client pods).
- **Numbers trace.** Every Impact Statement number adds up from a flow step and is computed from stored events. Separate statements per client.
- **Stack decisions need an ADR** if they differ from the data room (React 18 TS, FastAPI on Python 3.11, Postgres 15 with pgvector, Redis 7.2). See [decisions/](decisions/CLAUDE.md).
- **List assumptions** where the owner can review them. Report signals and metrics; conclusions are the owner's.
- **Plain writing.** Short sentences, no unexplained codes. Use the course skill `plain-tech-brief` for ADRs and briefs.
- **Git:** commit only when the owner asks. Remote: github.com/VAD37/pragmati-ats-prototype (private). A push to `main` deploys (see [deploy.md](deploy.md)).
- **Platform:** Windows. PowerShell and Git Bash are both available.
