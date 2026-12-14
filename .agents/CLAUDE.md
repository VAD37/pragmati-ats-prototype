# .agents/ index

Every agent reads, in order: this file, [RULES.md](RULES.md), [NOW.md](NOW.md), then ONLY the files its brief names.

- [RULES.md](RULES.md): who decides, models, the brief template, git, safety, writing.
- [GATES.md](GATES.md): numbered pass/fail rows with the command and who runs it. A lesson that is not a row there does not exist.
- [NOW.md](NOW.md): live URL and commit, the current round, the overrides log, parked items.
- [BACKLOG.md](BACKLOG.md): ranked open work with where each item came from.
- [ux/](ux/): screen contracts, flows, UX decisions. Written by the `ux-owner` agent. A screen change without a contract fails GATES U8.
- [docs/](docs/CLAUDE.md): reference, read on demand: API contract, architecture, ADRs, product criteria, `case-brief.md` (what the sources say, agent-written; sources win), `architecture/platform-core.md`.
- `local/`: gitignored scratch (logs, screenshots). Never read it.
- Subagent definitions: `../.claude/agents/` (builder, explorer, checker, persona-tester, reviewer, ux-owner).

The old setup (14 roles, 17 check files, STAGES, DONE, STATUS, INBOX, runs 000-007) is at git commit d995f05:
`git show d995f05:.agents/<path>`. Do not read it unless a brief names it.

New orchestrator session, paste:
```
You are the orchestrator (Opus). Read .agents/CLAUDE.md, RULES.md, NOW.md, then BACKLOG.md.
Brief agents per RULES.md (explorer Haiku, builders Sonnet, review/UX/hard problems Opus), in parallel on disjoint files.
Work directly on the default branch with the checks in RULES and GATES. Read docs/sources.md for the local source workflow.
Decide yourself and log overrides in NOW.md. Keep NOW.md current at the end of every round.
```
