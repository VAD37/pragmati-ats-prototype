# Lessons from past rounds

The knowledge base of what went wrong, so the next round doesn't repeat it. One entry per lesson: what happened, why, and the rule it set. Agents add an entry when a gate, the owner or a cold check finds a mistake that no check caught. Newest last.

Raw history is in `runs/` (briefs, plans, reports per round). This file keeps only what changes how agents work.

## Rounds 000 to 002 (4 Dec): the investigation

Found by the owner and an investigation on 4 Dec, after round 002 wave 1. The live site showed sign-in and empty screens; jobs and CVs answered "not built".

| # | What happened | Why | Rule now |
|---|---|---|---|
| 1 | The sign-in offered 11 people: a presenter per client, an HR director, a delivery lead, three Silico pod recruiters, two admins, a branch manager | Each must step or security check got its own persona. No source asks for more than a recruiter per client, a pod lead, and reviewers on a link | Users and roles trace to a source line (gate 1, check 1). A security proof is an automated test, not a person on the sign-in screen |
| 2 | A "presenter" role with admin rights, and steps P1 to P5 for it | Invented to have someone open dashboards and run the reset. In no source | Same as 1 |
| 3 | Only an admin may erase a person | Invented. The data room asks only for automated erasure with a receipt, and says nothing about who triggers it | Silent areas are left out or take the cheapest default, logged (gate 1, check 4) |
| 4 | The branch manager got a login, though the bank manager reviews the shortlist through the password link | The login existed only to prove "executive pay returns 0 rows" | Same as 1 |
| 5 | An admin page to lower the AI budget | Invented. The data room has a quota meter, no config screen | Same as 3 |
| 6 | Per-client code modules for client behaviour | The architecture was re-designed instead of reusing the Week 2 decision: one core, clients at the edges, settings over code | `platform-core.md`: about 80% shared core, adopt the Week 2 architecture (gate 1, check 5) |
| 7 | About 4,300 lines of database rules and 174 SQL tests before any flow worked end to end | Security items from the data room's go-live list were all built first. The instructor asked for "very simple", happy path first | Happy path of the 3 flows before production controls (gate 1, check 6) |
| 8 | Briefs cited the data room's user flows (3.2) and personas (4.2) once each | Agents built from `DONE.md` and each other's files, not from the case | Every agent reads `case-brief.md` first; it cites the sources line by line |
| 9 | Agent-written docs were placed in `docs/`, the owner's folder | No rule kept them apart | `docs/` holds only the owner's files. Agent docs live in `.agents/docs/` |
| 10 | Reports said "done" and the orchestrator committed them unchecked | No check between a report and a commit | Gate 2, the validator check, reruns every claim before commit |
| 11 | `node scripts/deploy-check.mjs --path /api/health` reported FAIL while the site was fine | Git Bash rewrites `/api/health` into a Windows path | Run it from PowerShell, or set `MSYS_NO_PATHCONV=1` in Git Bash |
| 12 | The orchestrator ran `git stash` to pull while two agents were writing: 17 uncommitted files of theirs left the working tree for three minutes, and the pop refused | One working tree and one index shared by every agent; stash and rebase assume a single writer | Never stash, reset or check out others' files. Commit with explicit paths. Sync with `git pull --no-rebase --no-edit` (guide, section 5) |
| 13 | Every push, also of `.agents/` files only, cost an 8-minute rebuild on the Pi with a 502 window; agents waited on queued deploys and live tests failed mid-deploy | The deployer rebuilt on any new commit | The deployer skips docs-only commits and follows the `live` branch, which CI moves only when green (`deploy/CLAUDE.md`). Batch pushes |
| 14 | The orchestrator ran `docker network prune -f` to free address pools: it removed five networks of the owner's other projects on the same machine | "Unused" in Docker means no running container, not "not needed"; the machine is shared | No `docker ... prune` and no command that acts on everything unused. Remove this project's things by name (`docker compose -p <name> down`, `docker network rm <name>`), and list what a command will touch before running it |
