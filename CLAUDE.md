# CLAUDE.md

Prototype of 3 redesigned hiring flows for Pragmati's AI applicant tracking system (ATS), for pilot clients Carbon Bank and Silico. FDE course Week 3 (Artifacts 10–12). Due Sun 6 Dec 2026, 11:59 PM.

This file is an index only. Detail lives in subfolders; each has its own `CLAUDE.md`.

- [docs/working-agreements.md](docs/working-agreements.md): rules for working here. **Read it before any change.**
- [.agents/CLAUDE.md](.agents/CLAUDE.md): the agents' workspace: guide, roles and checks, status, runs. The owner reads only `.agents/INBOX.md`.
- [docs/CLAUDE.md](docs/CLAUDE.md): product, architecture, decisions, validation, telemetry and demo docs.
- [scripts/CLAUDE.md](scripts/CLAUDE.md): helper scripts. `link-sources.ps1` recreates `sources/`.
- [deploy/CLAUDE.md](deploy/CLAUDE.md): Docker stack behind a Cloudflare tunnel; push to `main` deploys to https://pragmati-demo.vad37.com. Secrets: `.env` (node), `.env.cloudflare` (VADPC only), both gitignored.
- `sources/`: read-only links into the course repo (`D:\studies\641labs`): the course workspace with plan and gates, the data room, the Session 6 notes, the Week 2 design, plus all session slides and notes, every previous assignment, the published site, reports, research notes and class notes. Gitignored. See [docs/sources.md](docs/sources.md).

