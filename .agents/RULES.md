# Rules for every agent

Short on purpose. A lesson that is not a row in [GATES.md](GATES.md) does not exist: add the row.

## Who decides
- Agents decide and log. Nobody waits for a human gate. Ask the owner nothing, except before a destructive act on something outside this project.
- Outranking everything: the owner's direct messages, then the owner's `docs/` files. Where a repo doc is stale or wrong, override it and write one line in the Overrides log in NOW.md (date, what, why).
- Where sources disagree: owner's `docs/` > data room and course `sources/` > `.agents/docs/` (agent-written). Agent docs never beat a source.
- Deploying live is allowed at any time; code reaches `main` only as Git below says. If a push breaks live, fix or roll back first.

## Models and parallelism
- Orchestrator = the main session (the strongest model available). Explore/locate = Haiku (`explorer`). Build/execute = Sonnet (`builder`, `checker`). Review, UX design, hard problems, challenges = Opus (`reviewer`, `ux-owner`). Persona testing = Haiku (`persona-tester`).
- Designer = Opus (`designer`): owns `DESIGN.md` (the design system) and `web/src/styles.css`, and the text budgets in `.agents/ux/design.md`; never a screen's contents.
- Writer = Opus (`writer`): owns `.agents/ux/voice.md` and the wording of every string in `web/src/i18n/`; loads `.claude/skills/humanizer/SKILL.md`; never a screen's contents, flow or look.
- Fire many agents in parallel, each on disjoint files. Two agents never edit the same file.
- Every change to the agent workflow itself (`.agents/*.md`, `.claude/agents/`) = one executor agent + one separate reviewer agent.

## Brief template (no brief goes out without a done-when)
1. Persona: who the agent is (builder, checker, a recruiter at Silico...).
2. Goal, in the owner's own words (quote the message or doc line).
3. Success as numbers (counts, seconds, clicks, pass/fail rows by GATES id).
4. UX contract: path of the `.agents/ux` file if any screen is touched.
5. Files to touch (explicit paths).
6. Out of scope.
7. Done-when: one command whose last lines prove it. Without it the brief is not sent.
8. Output format: terse fact lines; judgement calls one line each; what could not be done.

## Git
- Every change reaches `main` through a branch in a worktree and a pull request. builder: `node scripts/wt.mjs new <name>` (worktree `../pragmati-wt-<name>`, all packages installed), commits by explicit path, `wt.mjs sync <name>` if behind, `wt.mjs pr <name> --body-file <filled template>` → checker: W6 on the PR head, rows as a PR comment → reviewer: comment on the PR when W2 or W4 applies → orchestrator: W7, `gh pr merge <n> --merge` from the main clone (merge commit, never squash), `git push origin --delete <branch>` (`--delete-branch` also touches the local branch, which a worktree holds; not tested, so avoid it), L1 after a code merge, then `wt.mjs done <name>`.
- Straight to `main`, without a PR, by the orchestrator only: `.agents/NOW.md`, `BACKLOG.md`, `.agents/ux/*.md`, `.agents/docs/**`, other `*.md` outside the next line; and a revert of a broken push. By PR with a separate reviewer: `.agents/RULES.md`, `GATES.md`, `CLAUDE.md`, `.claude/agents/*`, `scripts/wt.mjs`, `.github/**`, and all code.
- A branch older than `origin/main` runs `node scripts/wt.mjs sync <name>` before its PR (a branch cut before a fix cannot commit until it has it).
- A stack from a worktree: `node scripts/wt.mjs stack <name> <port>` (own project `pragmati-<name>`, mock AI, no tracked file edited; `--real` only for the demo stack, started by the orchestrator). `done` removes only that project, by name.
- Never touch a worktree that is not yours. Never `git stash`, `git reset --hard` or `git checkout -- <file>` on files you do not own. Commit with explicit paths: `git commit -m "..." -- <paths>`; never `git add -A`. Never `git push --force`.
- Never use git stash: worktrees share one stash stack. Commit work in progress to your branch.
- Batch code pushes (each one costs CI and, on `main`, a rebuild on the node). Sync with `git pull --no-rebase --no-edit` or `wt.mjs sync`.
- CI moves the `live` branch only when green on `main`. The node follows `live` if `DEPLOY_BRANCH=live` is set in its `.env`, else `main` (`deploy/deployer.sh`). A docs-only push (everything under `.agents/`, `docs/`, `sources/` or `*.md`) skips the rebuild.
- Once per clone: `npm run setup` (sets `core.hooksPath .githooks`; the pre-commit hook refuses a commit that raises a code-health count). `wt.mjs new` installs the packages of each new worktree.
- Never commit a secret. `.env` files stay out of git.
- Never bypass the pre-commit hook (no `--no-verify`). If it refuses on rows that also fail on untouched `main`, leave the files uncommitted and report; the orchestrator commits.
- Kill only your own PIDs, never `pkill` by pattern (on 9 Dec a pattern kill ended another agent's test run).
- After a code push to `main` (a merged code PR or a revert): `node scripts/deploy-check.ts` (exit 0 = live). On failure `node scripts/deploy-node.ts`.
- The live database may be wiped and its schema replaced at any time. No migration effort; a schema change needs a reseed note (GATES SC3).

## Machines
- The node (rpi5) is off Tailscale: from the Mac reach it through the PC: `ssh vadpc 'ssh home-pi5 "<command>"'`.
- Mac (now): `/Users/vad/projects/...`. Windows PC: `D:\studies\641labs`; this repo's clone is `D:\projects\pragmati-ats-prototype`. Keep paths per machine.
- Windows-only: use Windows `ssh.exe` for the node (Git Bash ssh cannot reach it); Git Bash rewrites `/api/health` into a path, so run `deploy-check` from PowerShell or set `MSYS_NO_PATHCONV=1`. On the Mac use plain `ssh`/`curl`.
- uv 0.13 or newer (CI runs the latest; an older uv writes other markers into `requirements.lock.txt`).
- Build and run inside Docker (compose project names are per stack). Node 23.6+ runs `.ts` scripts directly. `uv` for Python.

## Safety
- No `docker ... prune` and nothing that acts on "everything unused": this machine hosts other projects (a prune once removed five of their networks). Remove this project's things by name (`docker compose -p <name> down`, `docker network rm <name>`) and list what a command will touch first.
- Secrets never go into the repo, logs, events or command lines. On the node they live only in its `.env`: the owner put the AI key there; on 9 Dec the orchestrator generated the three database passwords (`DB_PASS_APP`, `DB_PASS_JOBS`, `DB_PASS_AI`) on the node itself, never displayed, with a backup `.env.bak-20261209`, and set `AI_MODE=real`. Live and the demo stack run the real AI (`claude-haiku-5-5`) since 9 Dec (owner); automated tests and builder stacks use the mock.
- One $10 for live and the demo together (ai-model-budget rule 1): a `--real` stack defaults to `AI_BUDGET_USD` 2 (warn 1.5, env overrides); `wt.mjs done` prints its `/api/cost` `spent_usd` first.
- Keep the guest no-leak tests (GATES S1 to S3). Never weaken a test to get green.
- Do not delete or edit the owner's `docs/` files, except to fix a stale line (log it).

## Writing
- Executors: terse. Fact lines, no narration, no recap of the brief.
- Screen text is plain: short words, no jargon, no internal names, no "AI recommends hiring" or "98% fit". Every word on a screen comes from `web/src/i18n/en.ts` or `vi.ts`.
- Reports name files by absolute or repo-relative path and paste the last lines of the done-when command.

## Workflow changes
- Executor writes, a separate Opus reviewer reads cold against this file, GATES.md and the brief. The workflow change goes through a PR like any other; the orchestrator merges it after the review.
- Keep limits: CLAUDE.md 25 lines, RULES.md 90, GATES.md 100, NOW.md 45, BACKLOG.md 60, each `.claude/agents/*.md` 35, each `.agents/ux/*.md` 45. GATES W5 checks them.
