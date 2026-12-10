# .agents/ index

Leads start with [RULES.md](RULES.md), [NOW.md](NOW.md) and the relevant backlog item. Workers use their role and brief. Give a cold tester only the persona, goal and screenshots.

- [RULES.md](RULES.md): who decides, orchestration and budget, git, safety, writing.
- [GATES.md](GATES.md): numbered pass/fail rows with the command and who runs it. A lesson that is not a row there does not exist.
- [NOW.md](NOW.md): live URL and commit, the current round, the overrides log, parked items.
- [BACKLOG.md](BACKLOG.md): ranked open work with where each item came from.
- [ux/](ux/): screen contracts, flows, UX decisions. Written by the `ux-owner` agent. A screen change without a contract fails GATES U8.
- [docs/](docs/CLAUDE.md): reference, read on demand: API contract, architecture, ADRs, product criteria, `case-brief.md` (what the sources say, agent-written; sources win), `architecture/platform-core.md`.
- `local/`: gitignored scratch (logs, screenshots). Never read it.
- Role instructions: [project roles](../.claude/agents/). Claude Code loads them directly. [Codex CLI role files](../.codex/agents/) use the same role contracts. The cold tester receives its instructions inline so it can open only the screenshots. For a new session, run `claude` or `codex` from the repository root.

To inspect a run, open `/subagents` in Codex CLI or `/tasks` in Claude Code and select the worker. The round handoff links decisions to the session when available.

The old workflow is archived at commit `d995f05`.
