# Inbox

What needs you. Write under "Your answer". If you skip an item, the default stays and work continues. After answer, cleaning up the inbox.

## Open

1. **The 1,000-CV run on the live site (4 Dec evening).** The run passed on the local stack (1,000 accepted in 42 s, finished in 531 s, slowest page 584 ms). On the live site the permission layer refused the builder's upload, so it was not run there. Default: it stays a local result, and the demo says so. To run it yourself: `node scripts/seed-volume.ts https://pragmati-demo.vad37.com --set quarter --client silico --count 300 --wait-min 40`.
   Your answer:
2. **A stray file, `D:	sc.out`.** A builder wrote it outside the repo by mistake and its delete was blocked. Default: it stays. Delete it when you like.
   Your answer:
3. **The story recording.** Stage 3 wants the recording in `docs/demo/`, and `docs/` is yours. Default: the test run saves it under `.agents/local/stories/` and you move it.
   Your answer:

4. **Real AI on the live site (4 Dec, 22:15).** The first real run passed on a local stack: 10 of 10 CVs in the expected band on `claude-haiku-5-5`, $0.0079 spent, total $0.0152 of $10 (`runs/003-build-all/ai-pilot-report.md`). The live site stays on the mock, because the node's `.env` has no `DB_PASS_APP`, `DB_PASS_JOBS`, `DB_PASS_AI` and no `AI_MODE` line, and agents do not write secrets there. Default: live stays on mock; the demo shows the real result from the stored replies. To turn real mode on: set the three passwords apart and add `AI_MODE=real` in the node's `.env`, and put a spend cap on the key at Anthropic.
   Your answer:

5. **The Week 3 page (5 Dec, 01:20).** A delivery owner is building Artifacts 10 to 12 as one page in the course site's v2 layout, at `.agents/docs/delivery/site/index.html`, with a ledger of what is still missing beside it. Default: no new layout gate, and nothing is published; it stays a local file until you have read it. Say "publish" and it goes up as an Artifact; the sources are shaped so you can add them to the course site.
   Your answer:

6. **Three judgements on the delivery (5 Dec, 01:41).** (a) Employer names reach the AI with the CV text; names, contacts and ids do not. Default: not a leak, the page states it as a fact. (b) Events have no screen-action field (the brief's `ui_trigger`) and there is no collision-block event. Default: shown as missing on the page, not built. (c) The bench and payroll simulators and bench data are left out with the flows that need them. Default: stay out.
   Your answer:

7. **My mistake: Docker networks of your other projects were removed (5 Dec, 02:10).** To free Docker's address pools I ran `docker network prune -f`. It removed every network with no running container, which included five that are not this project's: `r4-ver-media-net`, `clinic-dev_devnet`, `mtc_default`, `matomob-0-net`, `unified-document-viewer_default`. No container, image or volume was removed, so no data is lost. The stopped containers `mtc-web`, `mtc-seed`, `mtc-db`, `matomob-0-web`, `matomob-0-db` will not start with `docker start` until their network exists again. Default: I do not recreate them, because a network made by hand with the wrong labels makes `docker compose` refuse it; `docker compose up -d` in each of those projects makes its network again. If one of them was made by hand (`docker network create <name>`), make it again the same way.
   Your answer:

8. **Round 007, the Wed 9 Dec demo (8 Dec).** Plan: `runs/007-wed-demo/plan.md`. Four tracks: A, the must-ship fixes (contact after shortlist with the guest guard, plain stage names, live = demo build); B, the UI/UX rework you asked for, on branch `ux-rework`, merged only if it passes the gate by Wed 12:00; C, the check on the junior "best fit"; D, demo reset, two rehearsals, change log, pitch page. Defaults: the demo runs on the live site with the mock AI, the local real-Haiku stack is the fallback, and the pitch trade-off is Silico's shared pool vs private pools. Found: `main` is already level with `origin/main`. The live site serves 14ddbfb, which already has `score.v2`. Monday's test most likely ran on the build before it. rpi5 shows offline on Tailscale while the site is up, so which node serves the site is checked first.
   Your answer:

## Answered

- **What success is (4 Dec):** workflows run end to end, a user has no complaint, and screens read like a person wrote them. 10 to 40% wrong on mock data is acceptable. In `DONE.md`, section 1 and section 5, lines 44 to 46.
- **Public site (4 Dec):** the site is public with no passcode. AI spend inside the $10 guard is accepted. In `DONE.md`, section 5, line 28.
- **Real CVs (4 Dec):** real public CVs are used as they are, so the anonymizer is tested on real data. The files stay outside git and enter through the upload screen. In `DONE.md` section 5, line 25.
- **Memory (4 Dec):** the whole deployment may use 2 to 3 GB. 1 GB is a guide for the app alone. The heading in `docs/deploy.md` still says 1 GB for the whole stack; that file is yours.
- **Data-room AI rules (4 Dec):** reference only. The product is a new demo product. AI spend follows `docs/ai-model-budget.md`.
- **Jobs, criteria and scoring (4 Dec):** not designed yet. Starting defaults are lines 32 to 37 in `DONE.md` section 5, with LinkedIn's applicant sorting as the example. Agents settle them in stage 1.
- **Seed data (4 Dec):** the data-room sandbox is the template and the guide. Agents build the seed database, the test cases and the seed workflows the way a real person would have made them. The earlier lab's database is not used. In `checks/test-data.md`, check 9.
- **Your data and AI rule (4 Dec):** it stays in the checks. All checks are agent-written. When agents go wrong you will write the real direction in `docs/`, and that overrules them.
- **`DONE.md` (4 Dec):** agents build to it and do their best for the demo. Anything you write in `docs/` overrules it.
- **Deadlines and pushes (4 Dec):** no clock deadlines and no clinic freeze. Agents push to `main` and deploy at any time. In `STAGES.md`, section 2.
- **Commit and push:** agents may push freely, including to `main`. In `GUIDE.md`, section 5.
- **Budget:** stop at 30% usage (not cap, this is gate check for manually review agents work before increasing budget). Orchestration and planning on Fable; other jobs on the cheapest model that passes. In `GUIDE.md`, sections 3 and 6.
- **Roles:** 13 roles plus the orchestrator, including a test data designer. In `roles/`.
- **Old gate wording:** you are fixing your own files. Agents do not edit them.
- **Role checks:** they are agent-drafted guidelines, not rules. In `checks/`. Each role shifts its own when the goals, the project or the data room change, and logs it.
