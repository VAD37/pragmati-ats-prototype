# Now

Updated: 9 Dec 2026. Written by the orchestrator at round end (GATES W3).

## Live
- URL: https://pragmati-demo.vad37.com. Serves commit d995f05 (`curl -s https://pragmati-demo.vad37.com/deploy-version`, 9 Dec). Mock AI (the node's `.env` has no real-mode passwords).
- Local stacks that matter: none running on the Mac at 9 Dec. Fallback for the demo: a local stack on real Haiku (`claude-haiku-5-5`), started by compose per `deploy/CLAUDE.md`; rebuild it when needed.
- Worktrees open: `../pragmati-wt-contact` (contact-after-shortlist), `-years` (years-must-rule), `-demoreset` (demo-reset), `-g1` (ux-g1), `-g2` (ux-g2), `-g5` (ux-g5), `-g6` (ux-g6), `-maclock` (mac-lock).
- Old setup, if a brief names it: git d995f05.

## Round 008: workflow reset + UX contracts + demo path rework
Tasks (state):
1. Workflow reset (this setup): executor done, Opus review done (3 blockers, 12 fixes), fixes applied.
2. Contact after shortlist: builder running in `pragmati-wt-contact`. Done when GATES S1 and C5 pass and the contact panel shows only to the owning client's signed-in recruiter.
3. UX contracts for the demo path: done: 10 contracts + flow + build-list in `.agents/ux`.
4. Years must-have counted from the CV's dates (rule: met >= need, short >= half, else not met -> Low; `score.v3`): builder running in `pragmati-wt-years`. The 9 Dec live check found a 3.2-year junior in the middle band for a 16-years job.
5. Demo-path rework, builders running: G1 progress and hand-offs, G2 job page, G5 shell/home/new job, G6 share and guest; G3 candidate panel after task 2. Gates U1 to U10.
6. Demo reset script (`scripts/demo-reset.*`): reset live DB, seed, one Silico job, upload the CV set, walk to the guest link. Builder running in `pragmati-wt-demoreset`.
7. Change log of Monday's test (S7, 7 Dec): one row per friction, columns feedback word for word, who, adopt/park/reject, what shipped, commit. Existing draft: `.agents/docs/validation/change-log.md`. Drafts (course repo, untracked): `/Users/vad/projects/641labs/assignments/06-week4-validate-and-pitch/{change-log.md,numbers-card.md,pitch-tradeoff.md}`.
8. Outer-loop pitch page: Silico shared candidate pool vs private pools (options, cost of each, the one decision asked). Default pick from the 5 Dec clinic. Drafts (course repo, untracked): `/Users/vad/projects/641labs/assignments/06-week4-validate-and-pitch/{change-log.md,numbers-card.md,pitch-tradeoff.md}`.

## Overrides log (date, what, why)
- 9 Dec, owner: human gates removed. Agents decide and log. Old STAGES/DONE/INBOX rules that wait for the owner are void.
- 9 Dec, orchestrator: the old check runner (`tests/checks/run.ts`, guards, stages, steps) is retired; GATES.md rows replace it. `health.ts` stays.
- 9 Dec, orchestrator: `db/schema.sql` comments still cite old `.agents` paths on purpose; editing the file changes its hash and rebuilds the live DB (`app/init/run.py`).
- 9 Dec, orchestrator: the `masked` link level now also hides email and links (was ID number, phone, pay only), so contact reaches a guest at no level; the name still shows at `masked` (bank flow). Found by the Opus review of PR #2; needs a reseed.
- 9 Dec, owner: "my approval to turn on all AI screening works. on live and demo ... We do not mock AI system anymore." Live and the demo stack go to the real AI (`claude-haiku-5-5`); automated tests keep the mock (orchestrator's reading, `docs/ai-model-budget.md` rule 4). This replaces the INBOX default "live stays on mock AI" below.
- 9 Dec, owner: every code change goes worktree, pull request, merge (`scripts/wt.mjs`, RULES Git).
- 9 Dec, orchestrator: INBOX defaults taken as decisions (see BACKLOG.md): live stays on mock AI; the 1,000-CV result stays a local result; real-mode secrets are never written by agents.

## Parked
- Real AI on the live site (needs the owner to set `DB_PASS_APP`, `DB_PASS_JOBS`, `DB_PASS_AI`, `AI_MODE=real` in the node's `.env` and a spend cap at Anthropic).
- CV pages served from the server; the Week 3 User Validation Package.
- Bench and payroll simulators; events without `ui_trigger` and the collision-block event (shown as missing on the delivery page).
- Docker networks of the owner's other projects removed on 5 Dec by a prune: not recreated; `docker compose up -d` in each project makes them again.
