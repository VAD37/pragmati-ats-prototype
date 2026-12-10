# Pragmati ATS

Prototype of 3 redesigned hiring flows for Pragmati's AI applicant tracking system (ATS), for pilot clients Carbon Bank and Silico. FDE course Week 3 (Artifacts 10–12).

Project is in development phase. Deployment commit linked to test server.

Claude Code and Codex CLI share this index. Leads start with [.agents/RULES.md](.agents/RULES.md) and [.agents/NOW.md](.agents/NOW.md). Read the local `CLAUDE.md` index when working in a subfolder.

- [docs/working-agreements.md](docs/working-agreements.md): rules for working here. **Read it before any change.**
- [.agents/CLAUDE.md](.agents/CLAUDE.md): the agents' workspace: RULES, GATES, BACKLOG, UX contracts, reference docs. The owner reads `.agents/NOW.md`. The old setup is at git d995f05.
- [docs/CLAUDE.md](docs/CLAUDE.md): dedicated hand written docs that rarely drift, if agents need generated docs (document that can drift), prefer `.agents/docs/`.
- [tests/CLAUDE.md](tests/CLAUDE.md): headless browser walks that measure user effort per task (the `checker` agent runs them).
- [fixtures/CLAUDE.md](fixtures/CLAUDE.md): test data: CV generator, 100 CVs with manifest, job texts, seed JSON, expected bands, scenarios.
- [evals/CLAUDE.md](evals/CLAUDE.md): AI prompts, spike, recorded replies, the AI spend ledger.
- [scripts/CLAUDE.md](scripts/CLAUDE.md): helper scripts. `link-sources.ps1` recreates `sources/`.
- [deploy/CLAUDE.md](deploy/CLAUDE.md): Docker stack behind a Cloudflare tunnel; push to `main` deploys to https://pragmati-demo.vad37.com. Secrets: `.env` (node), `.env.cloudflare` (VADPC only), both gitignored.
- `sources/`: read-only links into the course repo (`D:\studies\641labs` on Windows, `/Users/vad/projects/641labs` on the Mac): the course workspace with plan and gates, the data room, the Session 6 notes, the Week 2 design, plus all session slides and notes, every previous assignment, the published site, reports, research notes and class notes. Gitignored. **Search it with `rg -L`**: the links are symlinks or junctions, and a plain `rg` or Grep skips them and finds nothing. Current week (Session 7, the Wed 9 Dec demo, the User Validation Package): `sources/sessions/s07-2026-12-07/` and `sources/assignments/06-week4-validate-and-pitch/`. See [docs/sources.md](docs/sources.md).

## notes
- Permission: agent can push, commit on mains and deployment. Same with PR review and merge, worktree.
- Permission: agent can verify live deployment works and debug deployment worker as they see fit
- permission: tailscale access ssh
- permission: docker deployment, local build, local test, CDP browser, automated testing
- rpi5,rpi4 as deployment node for test. rpi5 will be main demo deployment for now
