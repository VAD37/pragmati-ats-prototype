# Now

Updated 14 Dec 2026: submission due Tue 15 Dec 23:59 GMT+7. The 12 Dec clinic files (Clean Data Room v2.0, Pragmati DS v2.0, Silico DS) override all old case context: `sources/sessions/clinic-2026-12-12/`. Live served `6834e35` (branch `live`) until main `a3080c9` was pushed 14 Dec with all 24 local commits. [Prototype readiness and open decisions](docs/validation/prototype-readiness.md).

Carbon reached 160 ranked candidates across three sources. Silico screened 49 and completed an anonymous reviewer handoff that persisted after reload. Both used mock AI.

The owner approved local ATS advisory fallback, human-controlled review and retry, Docker OpenTelemetry, and public read-only telemetry. Start with the [Saturday steering transcript and verified handoff](docs/validation/saturday-handoff.md). The public reviewer site last served adf4d59. The planning round below is historical.

## Live
- URL: https://pragmati-demo.vad37.com serves `adf4d59` (before #23). **main `62e8fc7` is red** (CI health row 6 `ts.as-casts 55 > 54`, from #23), so `live` did not move. Fix first (handoff P0a).
- Real AI (`claude-haiku-5-5`); spend at `/api/cost`. Faults OFF on live; AI off switch ends by itself (≤60 min); tenant budget floor $5. Mock IdP.
- Demo data on live: from 9 Dec 16:30 (Silico only). After #23 deploys, the schema rebuild wipes it: `demo-reset --live --expect-real --tenant both` (handoff P0b).
- Node (rpi5) through the PC: `ssh vadpc 'ssh home-pi5 bash -s' < script`. PC reachable again 10 Dec 13:00.
- No Mac fallback stack now (`pragmati-real-ai` on 18770 removed 10 Dec, stale): rebuild in WP K.

## Round 010 (10 Dec): cleanup and plan, no build
- Merged #23 (telemetry contract, UI event intake, Inspector drawer v0) without a dump (owner).
- All worktrees, `../pragmati-ctx-*` copies, local stacks and merged remote branches removed. `~/projects/` holds only this repo, `pragmati-heldout` (reviewers only) and `pragmati-talentflow-lab` (other repo).
- #28 cross-CLI workflow (draft): Opus review FAIL (PR comment); another session is pushing fixes.
- Branch `wt-inside` (unverified WIP): worktrees at `.worktrees/<name>`, SC3 without a dump, CI filter for shared-core.
- UX contracts drafted, unreviewed: `ux/inspector.md`, `ux/job.md` (rules-only, export), `ux/candidate.md`, `ux/build-list.md` 13–15, G7–G9.

## Next round starts here (detail and briefs: handoff)
1. P0: fix main CI row 6 → deploy-check → demo-reset both tenants → finish `wt-inside` (PR + reviewer).
2. Wave 1 in parallel: A overhaul-main finish (Opus); B PII allowlist + 3 code checks (held-out scored by the orchestrator); C AI controls backend (per-tenant budget hold, dotted keys, worst-case state); D CSV export API + telemetry fixes; E demo-check, morning script, README, Mac fallback.
3. Wave 2 after A: G7 rules-only visible (`screened_by` already in the API), G8 export button, G9 Inspector Controls + "What the AI saw".
4. Wave 3, 12–14 Dec: Clean Data Room re-sync, Pragmati design system tokens, freeze Mon 14 Dec 12:00, snapshot, 10 green walks, video.
5. BACKLOG 1–13, 35–42. Owner and course work (deck, memo, unit economics): course repo plan.md §4, §9, §10.

## Overrides log (date, what, why)
- 9 Dec, owner: human gates removed; agents decide and log. Real AI on live and the demo stack; tests keep the mock.
- 10 Dec, owner: work directly on the default branch (`main` in the prototype, `master` in the course repo). This supersedes the 9 Dec PR workflow.
- 9 Dec, orchestrator: `db/schema.sql` comments cite old paths on purpose (editing it rebuilds the live DB).
- 9 Dec, orchestrator: `masked` level hides email and links; name and home address still show (owner to confirm for Carbon).
- 9 Dec, orchestrator: years rule threshold is half the need; text budgets per UX contract.
- 9 Dec, owner: Celadon is the default look; no new themes.
- 10 Dec, owner: the live DB is pilot data, a full wipe is normal: no dump before a schema change (GATES SC3 dump clause void; keep the `Reseed:` note).
- 10 Dec, owner: finish and merge overhaul-main (overrides "no UX polish until 12 Dec"); finish every half-done item and merge.
- 10 Dec, owner: no worktree bloat: all cleaned; worktrees go inside the repo (`.worktrees/`, branch `wt-inside`).
- 10 Dec, owner: building is done by a dedicated build orchestrator; this run only cleaned up and planned.

## Parked
- Bench and payroll simulators; events without `ui_trigger`.
