# Decisions made by agents

Add at the bottom. Never rewrite a line. The owner can overrule any line by writing in `INBOX.md`.

| Date | Role | Decision | Why | How to undo |
|---|---|---|---|---|
| 4 Dec | Setup | Agent workspace lives in `.agents/`; the owner reads only `INBOX.md` | Owner's instruction | Delete `.agents/`; no product file depends on it |
| 4 Dec | Setup | No commits or pushes by agents until inbox item 1 is answered | A push to `main` goes live | Answer inbox item 1 |
| 4 Dec | Owner | Agents may commit and push freely, including to `main` | Owner's inbox answer. Replaces the line above | Owner writes a new answer |
| 4 Dec | Owner | Budget stop at 30% usage. Orchestration and planning on Fable; other jobs on the cheapest model that passes | Owner's inbox answer | Owner sets a new number |
| 4 Dec | Owner | 13 roles plus the orchestrator: added test data designer, test, security, AI evaluation, infra, demo and validation | Owner approved the set | Delete a role file and its scoreboard row |
| 4 Dec | Setup | Seed data moved from the data owner to the test data designer. Cost per evaluation moved from backend to AI evaluation. Check command moved from architecture to the test owner | One owner per check | Move the check rows back |
| 4 Dec | Setup | Earlier lab's database is not used; start from the data-room sandbox | `docs/sources.md` marks the lab off limits | Owner answers inbox item 2 |
| 4 Dec | Orchestration | `DONE.md` and `STAGES.md` added. They define the finished work (3 flows, 16 must steps, written parts, 16 defaults), 7 stages with exit checks, the loop numbers and the stop rules. They rank above the guide and role files, below the owner's `docs/` | The owner's `docs/` hold no plan, and the course files say "stop at each gate". Agents had no target and kept asking | Delete both files and the lines that point to them in `GUIDE.md`, `CLAUDE.md`, `STATUS.md`, `roles/orchestrator.md`, `roles/product.md` |
| 4 Dec | Orchestration | Two owner files that disagree: follow the one edited last, log it, add one inbox line. Removed from the owner-only list | The owner counts a waiting agent as a failure | Put it back on the owner-only list in `GUIDE.md` section 2 |
| 4 Dec | Orchestration | Agent-written files under `docs/` start with `Agent draft.` The owner removes the line to adopt a file | Keeps the owner's hand-written files apart from agent files | Drop the rule in `DONE.md` section 4 |
| 4 Dec | Orchestration | `DONE.md` second version, from the owner's message. Flows are now CV library, screen CVs, shortlist and review. Approving a hiring request is out. Erasing a person is in. 15 must steps, each run for both clients | Owner's order of criteria: AI cost and proof first, hours and outside tools second, security third, low effort | Edit `DONE.md` sections 2 and 3. The first version is the 10:01 file in the session history, not in git |
| 4 Dec | Orchestration | Criteria weights 35, 30, 20, 15 | The owner gave the order, not the weights | Change the weights in `DONE.md` section 2 and rescore |
| 4 Dec | Owner | Every role is a loop that owns its checks. Each plan is tested by outside questions answered by fresh agents that never see the plan | Owner's instruction: stop planning context from poisoning the work | Remove steps 1 to 3 in `GUIDE.md` section 3 |
| 4 Dec | Owner | Roles push back with conflict tickets. The orchestrator settles each in the next round and looks for a way that passes both checks first | Owner's instruction | Remove `GUIDE.md` section 4 and `conflicts.md` |
| 4 Dec | Owner | Role files hold direction only. Checks moved to `checks/`, marked as agent-drafted guidelines that each role shifts when the goals, the project or the data room change. "Never weaken a check" replaced by "shift in the open, never just to pass" | Owner's instruction: checks were imagined by agents and must be able to move | Move the check tables back into the role files |
| 4 Dec | Owner | Trust ranking now follows `docs/TechnicalGuide.md`: session notes and earlier assignments rank above the data room, and `.agents/` ranks last | Owner wrote the ranking. The guide had the data room on top | Owner edits `docs/TechnicalGuide.md` |
| 4 Dec | Setup | Stage 1 now includes comparing every data-room number in `DONE.md` and the checks with the session notes | None of them has been compared yet | Remove the line from `STAGES.md` stage 1 |
| 4 Dec | Setup | Added `START.md`, roles per stage, the clinic freeze, `story-ok` tags, the write-back of lessons, and a push notice to the owner | Gaps found in review | Delete the lines |
