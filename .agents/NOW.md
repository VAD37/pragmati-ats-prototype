# Now

Updated: 9 Dec 2026, end of round 008. Written by the orchestrator at round end (GATES W3).

## Live
- URL: https://pragmati-demo.vad37.com. Code commit: `curl -s https://pragmati-demo.vad37.com/deploy-version` (43fc883 at 17:33 on 9 Dec). Real AI (`claude-haiku-5-5`) since 15:12 on 9 Dec; spend $0.29 of the $10 budget (`/api/cost`).
- Demo data on live: made by `scripts/demo-reset.mjs --live --expect-real` at 16:30 on 9 Dec. Job "DevOps Engineer (16 years)", 49 CVs screened in 87 s for $0.0285, 3 shortlisted, one guest link (the reset prints link and password; a new reset makes new ones). Junior si-029: low, "3.2 of 16 years". Senior si-032: partial, "8.2 of 16 years".
- The node (rpi5) is reached through the PC: `ssh vadpc 'ssh home-pi5 "<command>"'`. Its `.env` has `AI_MODE=real` and three generated DB passwords (backup `.env.bak-20261209`). Dumps on the node: `~/pragmati-2026-12-07.dump` (before round 008), `~/pragmati-20261209-before-real.dump` (after the 9 Dec rebuild).
- The live database was rebuilt on 9 Dec by the deploy of PR #2 (seed change). Data made on live between 7 Dec 20:44 and then is gone; no dump was taken first. Rule from now: GATES SC3 plus a dump before merging a PR that changes `db/schema.sql`, `db/keep.sql` or `db/seed/*`.
- Demo fallback on the Mac: stack `pragmati-real-ai` on http://localhost:18770, real AI, own budget $2 (worktree `../pragmati-wt-real-ai`; do not run `wt.mjs done` on it before the demo).
- Old setup, if a brief names it: git d995f05.

## Round 008 (9 Dec): done
Merged by pull request, each with green CI: #2 contact after shortlist + masked level hides email, #3 worktree and PR flow (`scripts/wt.mjs`), #4 years rule `score.v3`, #5 upload and progress, #6 send and shortlist bar, #7 UX gates as one command (`tests/ux/screen-check.mjs`, demo walks), #8 candidate panel, #9 guest page, #10 real AI on the demo stack, #11 guest leak tests, #12 seams. Before the flow existed: workflow reset, Mac lock fix, UX groups G1, G2, G5, G6, integration, demo reset script.
Later on 9 Dec: #13 last rows (no "partly", progress reach in the gate tool, Vietnamese gaps, given name, reason beside "Low fit", SC3 covers seeds) and #14 (light theme by the new `designer` agent, shorter text, icons on actions, import panel as one button per source, gate U11). Gate run on main 43fc883 (mock stack): `screen-check.mjs` English 62 PASS and Vietnamese 38 PASS, no FAIL; six walks finished, one check failed once (demo-6 check 4, moved under pointer 1, shift 0.012). Live read-only check: 26 PASS, no FAIL. Persona quiz on #14 (nine cold Haiku): 6 pass, 3 partial (upload, send, guest); upload and send were reworded after.

## Next round starts here
1. PR from branch `ptr`: what moves under the pointer in about one walk run in six (seen on demo-3, demo-4, demo-6), a walk record that names the moved element, the 401 console error, U3 as one command. Review, merge.
2. Owner review of the redesign test branch `impeccable` ("Celadon desk", vendored Impeccable skill, guide text only): http://127.0.0.1:18870, worktree `../pragmati-wt-impeccable`. It is not on live and has no pull request; it goes no further until the owner says.
3. BACKLOG items 1 to 13. Stacks still up on the Mac: `real-ai` 18770, `theme` 18850 (same tree as main), `impeccable` 18870.
4. Course repo drafts for Session 8: `/Users/vad/projects/641labs/assignments/06-week4-validate-and-pitch/{change-log.md,numbers-card.md,pitch-tradeoff.md}`.

## Overrides log (date, what, why)
- 9 Dec, owner: human gates removed. Agents decide and log.
- 9 Dec, owner: real AI on live and the demo stack; automated tests keep the mock (orchestrator's reading of `docs/ai-model-budget.md` rule 4).
- 9 Dec, owner: every code change goes worktree, pull request, merge (`scripts/wt.mjs`, RULES Git).
- 9 Dec, orchestrator: the old check runner is retired; GATES.md rows replace it. `health.ts` stays.
- 9 Dec, orchestrator: `db/schema.sql` comments still cite old `.agents` paths on purpose (editing it rebuilds the live DB).
- 9 Dec, orchestrator: the `masked` link level also hides email and links; the name still shows there (bank flow); `anonymous` also blanks a role title that holds an employer or a town.
- 9 Dec, orchestrator: the years rule threshold is half the need (UX contract), not 80%.
- 9 Dec, orchestrator: the 1,000-CV result stays a local result; `step14-reviewer.mjs` is never run against live (it rewrites shortlists and links).
- 9 Dec, owner: a dedicated `designer` agent; theme work means a redesign with a point of view ("taste"), shown on a test server first. The light theme in #14 went live because the owner called it a good fix.
- 9 Dec, orchestrator: text budgets (heading 3 words, button 3 plus a number, hint 6, status 6, toast 8; Vietnamese 1.5 times); a privacy fact or a fact a cold reader misses beats the budget.

## Parked
- CV pages served from the server; the Week 3 User Validation Package.
- Bench and payroll simulators; events without `ui_trigger` and the collision-block event.
- Docker networks of the owner's other projects removed on 5 Dec by a prune: `docker compose up -d` in each project makes them again.
