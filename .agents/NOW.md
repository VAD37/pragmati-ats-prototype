# Now

Updated: 9 Dec 2026, end of round 008. Written by the orchestrator at round end (GATES W3).

## Live
- URL: https://pragmati-demo.vad37.com. Code commit: `curl -s https://pragmati-demo.vad37.com/deploy-version` (dc45e2f at 16:40 on 9 Dec). Real AI (`claude-haiku-5-5`) since 15:12 on 9 Dec; spend $0.29 of the $10 budget (`/api/cost`).
- Demo data on live: made by `scripts/demo-reset.mjs --live --expect-real` at 16:30 on 9 Dec. Job "DevOps Engineer (16 years)", 49 CVs screened in 87 s for $0.0285, 3 shortlisted, one guest link (the reset prints link and password; a new reset makes new ones). Junior si-029: low, "3.2 of 16 years". Senior si-032: partial, "8.2 of 16 years".
- The node (rpi5) is reached through the PC: `ssh vadpc 'ssh home-pi5 "<command>"'`. Its `.env` has `AI_MODE=real` and three generated DB passwords (backup `.env.bak-20261209`). Dumps on the node: `~/pragmati-2026-12-07.dump` (before round 008), `~/pragmati-20261209-before-real.dump` (after the 9 Dec rebuild).
- The live database was rebuilt on 9 Dec by the deploy of PR #2 (seed change). Data made on live between 7 Dec 20:44 and then is gone; no dump was taken first. Rule from now: GATES SC3 plus a dump before merging a PR that changes `db/schema.sql`, `db/keep.sql` or `db/seed/*`.
- Demo fallback on the Mac: stack `pragmati-real-ai` on http://localhost:18770, real AI, own budget $2 (worktree `../pragmati-wt-real-ai`; do not run `wt.mjs done` on it before the demo).
- Old setup, if a brief names it: git d995f05.

## Round 008 (9 Dec): done
Merged by pull request, each with green CI: #2 contact after shortlist + masked level hides email, #3 worktree and PR flow (`scripts/wt.mjs`), #4 years rule `score.v3`, #5 upload and progress, #6 send and shortlist bar, #7 UX gates as one command (`tests/ux/screen-check.mjs`, demo walks), #8 candidate panel, #9 guest page, #10 real AI on the demo stack, #11 guest leak tests, #12 seams. Before the flow existed: workflow reset, Mac lock fix, UX groups G1, G2, G5, G6, integration, demo reset script.
Last gate run on main dc45e2f (mock stack): 8 of 12 screen states pass every UX row; walks 1/1, 6/6, 7/7, 10/10, 5/5, 5/5; guest scan 0 leaks. Open rows went to PR `last-fixes` ("partly" tooltip, progress reach in the tool, one control moving on Upload, Vietnamese gaps, given name, reason beside "Low fit"). Persona quiz (cold Haiku): 13 screens asked over two rounds, upload failed in round 1 and passed in round 2.

## Next round starts here
1. Merge `last-fixes` if still open; rerun `screen-check.mjs --reset` and the walks on main; all rows must be PASS with exit 0.
2. BACKLOG items 1 to 8.
3. Course repo drafts for Session 8: `/Users/vad/projects/641labs/assignments/06-week4-validate-and-pitch/{change-log.md,numbers-card.md,pitch-tradeoff.md}`.

## Overrides log (date, what, why)
- 9 Dec, owner: human gates removed. Agents decide and log.
- 9 Dec, owner: real AI on live and the demo stack; automated tests keep the mock (orchestrator's reading of `docs/ai-model-budget.md` rule 4).
- 9 Dec, owner: every code change goes worktree, pull request, merge (`scripts/wt.mjs`, RULES Git).
- 9 Dec, orchestrator: the old check runner is retired; GATES.md rows replace it. `health.ts` stays.
- 9 Dec, orchestrator: `db/schema.sql` comments still cite old `.agents` paths on purpose (editing it rebuilds the live DB).
- 9 Dec, orchestrator: the `masked` link level also hides email and links; the name still shows there (bank flow); `anonymous` also blanks a role title that holds an employer or a town.
- 9 Dec, orchestrator: the years rule threshold is half the need (UX contract), not 80%.
- 9 Dec, orchestrator: the 1,000-CV result stays a local result; `step14-reviewer.mjs` is never run against live (it rewrites shortlists and links).

## Parked
- CV pages served from the server; the Week 3 User Validation Package.
- Bench and payroll simulators; events without `ui_trigger` and the collision-block event.
- Docker networks of the owner's other projects removed on 5 Dec by a prune: `docker compose up -d` in each project makes them again.
