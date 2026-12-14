# CLAUDE.md

Prototype of 3 redesigned hiring flows for Pragmati's AI applicant tracking system (ATS), for pilot clients Carbon Bank and Silico. FDE course Week 3 (Artifacts 10–12).

Project is in development phase. Deployment commit linked to test server.

This file is an index only. Detail lives in subfolders; each has its own `CLAUDE.md`.

- [HANDOVER.md](HANDOVER.md): paste-in prompt for the new orchestration that rebuilds and owns the ATS prototype (new repo, fresh server). Detail in [handover/CLAUDE.md](handover/CLAUDE.md).
- [silver/CLAUDE.md](silver/CLAUDE.md): silver CV-scoring benchmark (250 CVs × 10 JDs, Fable labels). Real CV text and labels stay in `.agents/local/silver/`, never in git.
- [docs/working-agreements.md](docs/working-agreements.md): rules for working here. **Read it before any change.**
- [.agents/CLAUDE.md](.agents/CLAUDE.md): the agents' workspace: RULES, GATES, BACKLOG, UX contracts, reference docs. The owner reads `.agents/NOW.md`. The old setup is at git d995f05.
- [docs/CLAUDE.md](docs/CLAUDE.md): dedicated hand written docs that rarely drift, if agents need generated docs (document that can drift), prefer `.agents/docs/`.
- [tests/CLAUDE.md](tests/CLAUDE.md): headless browser walks that measure user effort per task (the `checker` agent runs them).
- [fixtures/CLAUDE.md](fixtures/CLAUDE.md): test data: CV generator, 100 CVs with manifest, job texts, seed JSON, expected bands, scenarios.
- [evals/CLAUDE.md](evals/CLAUDE.md): AI prompts, spike, recorded replies, the AI spend ledger.
- [scripts/CLAUDE.md](scripts/CLAUDE.md): helper scripts. `link-sources.ps1` recreates `sources/`.
- [deploy/CLAUDE.md](deploy/CLAUDE.md): Docker stack behind a Cloudflare tunnel; push to `main` deploys to https://pragmati-demo.vad37.com. Secrets: `.env` (node), `.env.cloudflare` (VADPC only), both gitignored.
- [Course sources and import workflow](docs/sources.md) lists verified local copies, original URLs and missing resources. Search local course links with `rg -L`. Start with Session 8 and assignment 07 for the final showcase.



## notes
- Permission: agent can push, commit on mains and deployment. Same with PR review and merge, worktree.
- Permission: agent can verify live deployment works and debug deployment worker as they see fit
- permission: tailscale access ssh
- permission: docker deployment, local build, local test, CDP browser, automated testing
- rpi5,rpi4 as deployment node for test. rpi5 will be main demo deployment for now