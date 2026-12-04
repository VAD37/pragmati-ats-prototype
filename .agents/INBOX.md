# Inbox

What needs you. Write under "Your answer". If you skip an item, the default stays and work continues. After answer, cleaning up the inbox.

## Open

### 1. May agents use the earlier lab's fake database?
- **Found:** `docs/sources.md` says the Session 5 lab is off limits here, and the course notes call it an invalid base.
- **Default now:** not used. Agents start from the data-room sandbox (6 tables, 6 seed inserts, 30 AI test cases) and generate the rest.
- **Your answer:** use data-room sandbox as template and guide how to build seed database, seed test case and seed workflow like real human would

### 2. Your rule on data and AI is in the checks, not in your docs
- **The rule as recorded:** every step hands the next step data that passes a schema check. Recruiters and admins can edit anything the AI writes. The AI only helps and automates.
- **Where:** in `checks/`: architecture 4 and 5, data 5, AI 5, backend 6. Checks can shift, so this is not a safe home for a rule of yours.
- **Default now:** agents follow it from the checks. Put it in `docs/` if you want it to outrank them.
- **Your answer:** AI imagine demo and dataset, all checks are AI generated now. When I feel agent doing wrong then there will be real direction under `docs/`. dont worry about it, just do the best you can for the demo

### 3. What "finished" means is an agent draft
- **Why it matters:** your `docs/` hold no plan yet, so agents had nothing to aim at. `DONE.md` now names the 3 flows, 15 demo steps that must pass, the written parts, and a default for 22 open choices. The flows follow your message of 4 Dec: cost and AI first, hours and outside tools second, security third. Approvals are out. `STAGES.md` sets the order and the stop rules.
- **Most worth your eye:** the weights and "what this pick gives up" (`DONE.md` section 2), and the defaults table (section 5).
- **Default now:** agents build to it and do not wait. Anything you write in `docs/` overrules it.
- **Your answer:** (edit a line in `DONE.md`, or write here)

### 4. When is the clinic on Saturday?
- **Why it matters:** agents push to `main` freely, and a push changes the live site. A push in the middle of your demo could break it.
- **Default now:** no push to `main` on Sat 5 Dec, 08:00 to 13:00. The site stays on the last version where the full story passed.
- **Your answer:** dont care about deadline. just push to latest and deploy during build phase

## Answered

- **Commit and push:** agents may push freely, including to `main`. In `GUIDE.md`, section 5.
- **Budget:** stop at 30% usage (not cap, this is gate check for manually review agents work before increasing budget). Orchestration and planning on Fable; other jobs on the cheapest model that passes. In `GUIDE.md`, sections 3 and 6.
- **Roles:** 13 roles plus the orchestrator, including a test data designer. In `roles/`.
- **Old gate wording:** you are fixing your own files. Agents do not edit them.
- **Role checks:** they are agent-drafted guidelines, not rules. Moved out of the role files into `checks/`. Each role shifts its own when the goals, the project or the data room change, and logs it.
