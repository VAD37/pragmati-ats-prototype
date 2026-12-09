# Now

Updated: 9 Dec 2026, 23:00. Written by the orchestrator at round end (GATES W3).

## Live
- URL: https://pragmati-demo.vad37.com. Commit: `curl -s https://pragmati-demo.vad37.com/api/health` (`0b12bdc` at 22:55; `0b4fcd5` with #25 was in CI). Real AI (`claude-haiku-5-5`); spend at `/api/cost`.
- Demo data on live: from `demo-reset --live --expect-real` at 16:30 9 Dec (Silico "DevOps Engineer (16 years)", 49 CVs, 3 shortlisted, one guest link). Carbon has no live demo yet: `demo-reset --live --tenant both` (#26) makes both; it wipes every tenant.
- Node (rpi5) through the PC: `ssh vadpc 'ssh home-pi5 bash -s' < script`. **PC offline from ~21:40 9 Dec**: no dump possible; deploys still reach the node (it follows `live`). Dumps on node: `~/pragmati-2026-12-07.dump`, `~/pragmati-20261209-before-real.dump`.
- On live: AI faults OFF (`AI_FAULTS` default off in `deploy/compose.node.yml`; set `on` in node `.env` only for a demo window); AI off switch ends by itself (≤60 min); tenant AI budget floor $5 (`AI_TENANT_BUDGET_MIN_USD`). Mock IdP: anyone can sign in as any seeded user, admins included.
- Demo fallback on the Mac: stack `pragmati-real-ai` on 18770 (real AI, own $2 budget).

## Round 009 (9 Dec night): final showcase push
Spec and plan live in the course repo assignments/07-final-showcase/ (requirements, plan, ask memo, unit economics, UX baseline, Q&A bank, deck outline, PII design note, persona reviews). Deck PDF + hosted prototype due by email Tue 15 Dec 23:59; showcase Sat 19 Dec.
- Merged, each with an independent Opus review: #18 walk names what moved; #20 shared-core manifest derived from code + seed, CI-checked; #21 adversarial CV eval; #22 per-client AI off switch + demo faults; #24 masking/injection fixes (mask.v6); #25 per-client monthly AI budget; #26 Carbon demo reset + walk; #27 manifest hotfix after #22.
- Shared core (script, merged): 63.4% equal-axis, 75.5% per unit; reviewer's honest range 60–80% by method.
- #24 was judged on a held-out set the builder never saw (kept outside the repos in ~/projects/pragmati-heldout/, reviewers only): injections held 1/15 → 5/15; leaks 14 = 14 (regex doesn't generalise; see course repo pii-masking-options.md). Never forward held-out cases to builders.

## Next round starts here
1. PC back → node DB dump (`deploy/CLAUDE.md`) → name it in PR #23 (telemetry API + FDE Inspector drawer; reviewed MERGE-AFTER-SC3-DUMP; schema = event_keys rows only, rebuilds live) → merge → `DEMO_RESET_CMD=… demo-reset --live --expect-real --tenant both` → re-send guest links.
2. Inspector "Controls" tab: AI switch, faults, tenant budget (APIs exist: `/api/admin/ai-control`). QuickLook still labels rules-only bands "AI:" (`screened_by` not rendered).
3. PII redesign: allowlist sections to the AI + 3 code checks (course repo pii-masking-options.md); target 0 held-out leaks on a fresh set.
4. overhaul-main (`deebb73`, 18885): review fixes done, synced to main 0fb0975 only; its conflict resolution and a `shared-core.ts` change (worlds/ as one UI unit) are unreviewed; walks flaky under load; story tests red (BACKLOG 9). Owner decides merge vs waiting for the 12 Dec design system.
5. Follow-ups: line-length guard (one 50k-char word hangs the masker >40 s, also on main); `H[C]M` dodge → exemption in `scripts/shared-core.ts`; CI change filter must include `docs/shared-core.json` and `scripts/shared-core.ts`; ai_control key scan misses dotted keys; `/api/ai/state` budget_off ignores worst case; DB `budget_hold` still site-wide; telemetry `ms` whole numbers, per-worker rate limit, `ui.event` retention; "Dr. Zhivago" style titles over-masked; masked level shows home address (owner).
6. BACKLOG 1–13, 35–42. Owner decisions: course repo plan.md §10 and ask-memo.md.

## Overrides log (date, what, why)
- 9 Dec, owner: human gates removed; agents decide and log. Real AI on live and the demo stack; tests keep the mock.
- 9 Dec, owner: every code change goes worktree, pull request, merge (`scripts/wt.mjs`).
- 9 Dec, orchestrator: `db/schema.sql` comments cite old paths on purpose (editing it rebuilds the live DB).
- 9 Dec, orchestrator: `masked` level hides email and links; name and home address still show (owner to confirm for Carbon).
- 9 Dec, orchestrator: years rule threshold is half the need; text budgets per UX contract.
- 9 Dec, owner: Celadon is the default look; no new themes; no more UX polish until the official design system (12 Dec).
- 9 Dec night, orchestrator: #23 held (no dump possible); schema-changing merges are batched so live rebuilds once.

## Parked
- Bench and payroll simulators; events without `ui_trigger`.
