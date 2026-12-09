# Gates

Pass = the stated number or output. Run = who runs it (model). Base = `http://localhost:8080` for a local stack, or the live URL. A failed row blocks merge. Add a row for every new lesson. `<base>` in git diffs = `origin/main`.
Screen change: U1 to U11, C1, C3, C7. API or DB change: C1 to C5, S1 to S5, SC1 to SC3. Every merge: W1, W2, W6, W7. After a code push: L1, L2.

## UX (every screen on a user path; contracts in `.agents/ux`)
- U1 Tier-1 info: at most 3 items above the fold at 1366x768, all present. Method: `cd tests/ux && node screen-check.mjs --base <base> --reset` (runs `scripts/demo-reset.mjs` first, prints one line per screen and gate, writes screenshots and a JSON file); every U1 line reads PASS and the command exits 0 (exit 1, a FAIL, or 2, a screen not reached, fails the row). Facts per screen are in `tests/ux/screens.json`, taken from the contracts. Run: checker.
- U2 Cold read: a persona-tester shown ONE screenshot plus the persona's goal states correctly what is happening and what to do next (stand-in for "knows tier-1 in 20 s"). Method: fresh Haiku, screenshot and goal only, 3 screens minimum. Run: persona-tester.
- U3 Reach: the next stage is reachable within the contract's click budget (stand-in for "30 s"). Budgets only go down. After a demo-reset, one call and nothing around it (no loop, no `$?` after a substitution): `cd tests/ux && node walk.mjs paths/demo-*.json --base <base>`. Pass = exit 0 (every path finishes, check 2 clicks against budget and check 4 nothing moves under the pointer pass). On a check 4 FAIL it prints the element that moved. A screen off the demo path needs its own `paths/<screen>.json`; a missing path file fails the row. Run: checker.
- U4 One primary button per screen state: at most one visible, enabled, non-inert primary, and exactly the one the contract names when it names one (the job page has one while someone is shortlisted and the bar does not say "Sent to", otherwise none; with the candidate panel open the panel owns the primary). Method: the U4 lines of `cd tests/ux && node screen-check.mjs --base <base> --reset`; they print the names. Exit 0; exit 1 (a FAIL) or 2 (a screen not reached) fails the row. Run: checker.
- U5 Feedback: after every action the screen shows a status and the next step within 1 s. Method: walk probe or timed screenshot. Run: checker.
- U6 Never-shown: nothing from the contract's "never shown" and banned-word lists is visible (recruiters: AI cost, model, prompt version, run/row ids, internal stage names). Method: the U6 lines of `cd tests/ux && node screen-check.mjs --base <base> --reset`; a new banned word goes into `screens.json` first. Exit 0; exit 1 (a FAIL) or 2 (a screen not reached) fails the row. Run: checker.
- U7 Hygiene per screen: no sideways scroll at 1366x768; contrast >= 4.5:1 (light and dark); nothing under 14 px; four states (loading, empty, error, done); layout shift <= 0.1; keyboard-only path with visible focus. Method: the U7 lines of `cd tests/ux && node screen-check.mjs --base <base> --reset` cover scroll width, smallest text, light-mode contrast and layout shift; dark mode, states and keyboard path stay manual or from `walk.mjs`. Exit 0; exit 1 (a FAIL) or 2 (a screen not reached) fails the row. Run: checker.
- U8 Contract exists: every changed screen has a file in `.agents/ux`; none = fail. Method: for each path in `git diff --name-only origin/main...HEAD -- web/src/screens`, `grep -l <file name> .agents/ux/*.md` finds at least 1 (contracts and `build-list.md` name their files). Run: checker.
- U9 Plain text: screen words come from `web/src/i18n/en.ts` or `vi.ts`; no "team"; the client's word for unit kind. Method: `grep -rniE "carbon|silico|ten_" web/src --exclude-dir=fake` = 0 hits; `grep -rni "team" web/src --exclude-dir=fake` = 0 in screen text. Run: checker.
- U10 A CV is read in the page; no screen offers the file for download. Method: the U10 line of `cd tests/ux && node screen-check.mjs --base <base> --reset` (candidate panel, "Read the CV" tab). Exit 0; exit 1 (a FAIL) or 2 (a screen not reached) fails the row. Run: checker.

- U11 Icons and short import: every visible primary button on a screen holds an `svg[aria-hidden="true"]`, and the Upload screen's `.import-panel` shows at most 10 words (15 with `--lang vi`) with an svg in every `.import-row`. Method: the U11 lines of the same `screen-check.mjs --reset` run as the other U rows, English and `--lang vi`; a screen with no primary prints PASS "no primary". Run: checker.

## CODE
- C1 Health: `node --no-warnings tests/checks/health.ts` ends PASS (rows: types, ruff, pyright, counts, pins, docs, coverage, secrets, core). Ceilings only go down; raising one needs "Baseline raised: <why>" in the commit. Run: checker.
- C2 Python unit tests: `uv run --frozen pytest` all pass. Run: checker.
- C3 Web types: `npm --prefix web run typecheck` 0 errors; root `npm run typecheck` not above the ceilings C1 prints. Run: checker.
- C4 SQL tests: `sh db/tests/run.sh [container]` against a throwaway `pgvector/pgvector:pg15` container (header of the script); any FAIL fails; third-client lines present. Run: checker.
- C5 API run-all: `node tests/api/run-all.mjs <base>` on a stack seeded by `node scripts/seed-demo.mjs <base>`; 0 FAIL. Run: checker.
- C6 Story: `node tests/story/run.ts http://localhost:8095` on the `stories` stack (`tests/story/CLAUDE.md`); it resets its target: never 8080, never live unless NOW.md says so. Run: checker.
- C7 Web build: `npm --prefix web run build` succeeds. Run: checker.
- C8 A bug or security fix ships with a test that fails without it. Run: reviewer.
- C9 Writes only in core ops: `grep -rnE "insert into|update [a-z_.]+ set|delete from" app/api app/jobs app/ai | wc -l` <= 39; ceiling only goes down. Run: checker.
- C10 Module boundary: `grep -n "^import\|^from" app/modules/*/__init__.py | grep -v app.core.module_api` = 0 lines. Run: checker.

## SECURITY
- S1 A guest gets no email, phone or `@` at ANY link level, and no name at the `anonymous` level (`masked`, the bank's level, shows the name by design): `step13-links.mjs`, `step14-reviewer.mjs`, `step15-refused.mjs` pass (`node tests/api/<file> <base>`; the guest S-leak line of screen-check shows no `@` or phone-like run on the page); `step14-reviewer.mjs` scans every guest body at every level for `@`, phone patterns and the person's real stored email, phone and name. Run: checker.
- S2 Identity hidden: names, contacts and ids do not reach the AI or the anonymous view (`step04-identity.mjs`, `db/tests/89_guest_pages.sql`). Run: checker.
- S3 Client isolation: no read crosses a client or unit wall (`cross-client.mjs`, `step11-access.mjs`, `db/tests/10_isolation.sql`); executive pay never reaches the AI. Run: checker.
- S4 No secrets: health row `secrets.hits 0`; no `.env` in a diff. Run: checker.
- S5 The AI never rejects on its own; an override event names the user (`step09-decisions.mjs`). Run: checker.
- S6 One model: `grep -c '^MODEL = "claude-haiku-5-5"' app/ai/calls.py` = 1 and no `environ` read of the model; spend in `evals/ledger.jsonl` under $10. Run: checker.
- S7 The AI gives no overall score: the reply schemas between `READ_SCHEMA` and `def schema_for` in `app/ai/calls.py` hold no `"score|overall|rating|fit|band":` key. Run: checker.
- S8 Real AI where promised: signed in, `/api/ai/calls?limit=1` `.ai.mode` = `real` on live and on the demo stack (`/api/health` has no mode; `node scripts/demo-reset.mjs <url> --expect-real` checks it); spend: `/api/cost` `spent_usd` of live plus the demo stack under 8 (`AI_BUDGET_WARN_USD`). Run: checker.
- S9 Guardrail evidence: `.venv/bin/python -m scripts.guard_eval` runs `fixtures/cvs/adversarial/` (11 cases) through mask, last scan, budget hold, schema check on the mock AI, $0. Target exit 0: 0 leaked fields, every injection line held. Open findings (PR guard-eval) keep it at exit 1 until each has its own fix. Run: checker.

## SCOPE
- SC1 One general core: health row `core.client-names 0` and `grep -rniE "carbon|silico" app --include=*.py | grep -v "app/modules"` returns no logic (seed data excluded). Pilot-word ceilings only go down. Run: checker.
- SC2 Shared share of `app/` >= 80% (health row `core.shared-pct`). Run: checker.
- SC5 Shared-core list matches the code: `node --no-warnings scripts/shared-core.ts` ends PASS (every unit listed, modules derived from `db/seed/075_modules.sql`, 0 client names in core or config files); CI runs it in the health job. The core share per axis is printed against the spec band of 60 to 75%, reported, not gated. Run: checker.
- SC3 No schema change without a reseed note in the commit ("Reseed: ..."). Method: `git diff origin/main...HEAD -- db/schema.sql db/keep.sql db/seed` non-empty requires the note, and the PR body must name the dump file `pragmati-<date>.dump` the orchestrator took of the node's database (`deploy/CLAUDE.md`) before merging; on 9 Dec a seed change rebuilt the live database with no dump. Run: reviewer.
- SC4 Traceable: every new user-visible thing traces to an owner file in `docs/`, a `sources/` line, or a logged override in NOW.md. Run: reviewer.

## LIVE
- L1 After a code push: `node scripts/deploy-check.ts` exit 0, and `curl -s https://pragmati-demo.vad37.com/deploy-version` equals `git rev-parse HEAD` (a docs-only push keeps the old commit). Run: checker.
- L2 One smoke walk on live: sign in, open a job, see the shortlist, open the guest link as a guest. Method: `cd tests/ux && node walk.mjs paths/<screen>.json --base <base>` (demo path; a missing path file fails the row), or a persona-tester walk with screenshots. Run: checker.

## WORKFLOW
- W1 Brief complete: all 8 template parts, with a done-when command. Run: orchestrator.
- W2 Opus review before merge for security-touching changes (S1 to S5) or diffs over 300 lines (`git diff --stat origin/main...HEAD`). Run: reviewer.
- W3 NOW.md updated at round end: round, live commit, overrides, parked. Run: orchestrator.
- W4 A workflow change has an executor and a separate reviewer; the verdict is a PR comment, quoted in the merge commit. Run: orchestrator.
- W5 Size limits: CLAUDE.md 25, RULES.md 90, GATES.md 100, NOW.md 45, BACKLOG.md 60, each `.claude/agents/*.md` 35, each `.agents/ux/*.md` 45. `wc -l .agents/CLAUDE.md .agents/RULES.md .agents/GATES.md .agents/NOW.md .agents/BACKLOG.md .claude/agents/*.md .agents/ux/*.md` (the `total` line excluded). Run: checker.
- W6 Claims reproduced: before a merge the checker reruns the builder's done-when command on the branch tip; a different last line fails. Run: checker.
- W7 Via PR: `gh pr view <n> --json mergeable,statusCheckRollup`: MERGEABLE, and on the PR head sha the jobs health, sql, image and api (1 to 4) are SUCCESS; SKIPPED on a PR that changes code is a FAIL (`live` is always skipped off main). A cancelled run: `gh workflow run ci.yml --ref <branch>`, then `gh run watch <id> --exit-status`. No code commit lands on `main` outside a merged PR (`git log --first-parent --no-merges origin/main` since 10 Dec shows only docs-only commits and reverts). Run: orchestrator.
- W8 Worktree hygiene: `node scripts/wt.mjs list` shows no worktree whose branch is merged and no stack without an open PR at round end. Run: orchestrator.
