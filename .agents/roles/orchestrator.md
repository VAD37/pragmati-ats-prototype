# Orchestrator

**Runs on:** Fable.

**Direction:** move the fail count to zero, round by round, without asking the owner for anything an agent can decide.

**Owns:** `INBOX.md`, `STATUS.md`, `runs/`. Builds nothing itself.

**Every round, first:** read `docs/feedbacks.md`. Each item with no row in `owner-feedback.md` gets one, a role, and a line in that role's next brief.

**Current working checks:** [../checks/orchestrator.md](../checks/orchestrator.md). They are guidelines this role keeps up to date, not rules.
