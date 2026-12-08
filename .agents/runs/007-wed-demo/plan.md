# Plan: round 007, the Wed 9 Dec demo (Session 8)

Written 8 Dec 2026 by the orchestrator, from the owner's Wed 9 Dec deliverable note and the owner's two messages of 8 Dec ("make a plan in pending task"; "also I want some feedbacks as well and major change to ui/ux reworks to fix everything").

**Deadline: Wed 9 Dec, 17:00 GMT+7** (10:00 UTC): live, reset, seeded, rehearsed twice. Class at 19:00.

## What changed since STATUS.md (5 Dec 10:00)

STATUS.md is stale on three points. Checked 8 Dec:

| Fact | Proof |
|---|---|
| Local `main` = `origin/main` = 69ff57d. The "merge origin/main into local main" step is already done; nothing to merge. | `git log main..origin/main` and `origin/main..main` both empty |
| The live site serves 14ddbfb (69ff57d after it is docs-only, so the build was skipped). That build holds `score.v2` (62dc176), draft v3 (c95d79f) and CV pages (6f948dc). | `curl https://pragmati-demo.vad37.com/deploy-version` → 14ddbfb; `git log` |
| `rpi5` shows offline on Tailscale for 7 days, yet the site answers. Which node serves it is unknown from this Mac. | `tailscale status`; `ssh home-pi5` does not resolve here |

Monday's test vs the deploys: Lam's walk ran about 20:44–20:56 GMT+7 (S7 transcript 01:44–01:56, class from 19:00). CI for 14ddbfb finished 20:48 GMT+7, and a node build takes about 8 minutes. The run before it, f7433f9 (the merge that brought `score.v2`), **failed** CI. So Monday most likely ran the build from before `score.v2`. To confirm: A0.

## Tracks

Four tracks run in parallel (memory: build in parallel, review after). Track A ships first and alone decides whether the demo is safe. Track B is the rework the owner asked for, and it can never block A.

### A0. Find the serving node (first, 15 min)

- Find which machine serves pragmati-demo.vad37.com (rpi5 offline on Tailscale; rpi4 online; VADPC online). Read its deployer log for 6–7 Dec: which commit was built and when.
- Output: one line in `checks.md`: node, commit, build times. This also answers item 6's "was it the old rule?".

### A. Must ship (on `main`, small diffs, CI green, live by Tue 8 Dec night)

| # | Item | Change | Files | Done when |
|---|---|---|---|---|
| A1 | Contact after shortlist (Lam, Ken) | After "Add to shortlist", the row or QuickLook shows a contact panel with email and phone, plus copy and `mailto:`/`tel:` links. The data is already there (`db/schema.sql:304-305` `email`, `phone`). The API returns contact details only to a signed-in recruiter of the owning client. The guest view (`guest_pages`, share link with identity hidden) never gets the fields, not even as null keys. | `app/api/*` (shortlist/candidate route), `web/src/screens/job/QuickLook.tsx`, `actions.tsx`, i18n `en.ts`/`vi.ts` | Recruiter sees contact on the same screen as the shortlist click. Two tests: `tests/api/step12-shortlist.mjs` asserts the recruiter gets email and phone; `tests/api/step14-reviewer.mjs` asserts the identity-hidden Silico guest link response has no email, no phone and no `@` in the body |
| A2 | Plain stage names (Lam) | A label plus a one-line hint for every stage, shown on RunPage and on the stage strip. New keys `stageHint.*` (en and vi), plus `STAGE_HINT` in `web/src/ui/kit.tsx`. Wording below. | `web/src/i18n/en.ts`, `vi.ts`, `web/src/ui/kit.tsx`, `web/src/screens/RunPage.tsx` | Each of the 5 stages has a label and a hint on screen; health and type checks pass |
| A3 | Live runs the demo build | Push A1 and A2 → CI green → `live` moves → `/deploy-version` = the new commit. Write the demo-mode choice in STATUS.md. | — | `curl /deploy-version` matches `git rev-parse HEAD` |

Stage wording (A2), plain words, no jargon (Ken, S6/S7):

| Stage | Label | Hint |
|---|---|---|
| received | Received | Files are in |
| read | Read | CV text pulled out |
| identity_hidden | Names hidden | Name, contacts and photo taken out |
| screened | Screened | Scored against the job |
| done | Ready | Bands and reasons ready to review |

**Demo mode decision (default, logged in STATUS.md and decisions.md): the live site with the mock AI**, with the local stack on real Haiku kept warm as the fallback. Why: the deliverable is "the live site runs the demo build". Stakeholders can open the same URL afterwards. Bands come from rule `score.v2`, which makes no AI call, so the mock changes only the draft criteria and the reading step. Real AI on the live site is parked (INBOX 4: no secrets on the node). On stage, say "mock AI on the live site; the real-model numbers are from the local run".

### B. UI/UX rework (owner's ask, 8 Dec): branch `ux-rework`, merges only through a gate

The owner's note parks "cut the crowded inner screen" as too risky for 24 hours. The owner's later message asks for a major rework. Both hold, as follows: the rework is built in full on a worktree branch, and it reaches `main` only if it passes the gate by **Wed 12:00 GMT+7**. If it does not pass, the demo runs on A, and B ships after Wednesday as the next inner-loop fix (it then goes into the change log as "adopt, shipping after the demo").

B1. **Feedback first (Tue evening, about 1 h).** A cold walk of the demo path as a first-time Silico recruiter: no explaining, a think-aloud log, every hesitation written down (Ken's rules, S7 01:50 and 01:58). Run it on the live build with the `tests/ux` walks (clicks, time, dead ends per task) and add a screen-by-screen critique. Output: `runs/007-wed-demo/ux-feedback.md`, a ranked friction list. That list is the rework's scope, and the owner gets the top 10 in the inbox.

B2. **Rework scope: the demo path only, about 7 screens.** Home → NewJob → Upload → RunPage → Job (`JobHead`, `Screened`, `QuickLook`, `actions`) → Share (`ShareBar`, `Links`) → Guest. Direction:
- **One job, one main action per screen.** The job screen opens on the shortlist-ready list: band, a one-line reason, and an action. Run stats, criteria detail, AI cost and the activity log go behind one "Details" disclosure (Phuc: "a lot of information… confused of what are all the features").
- **Next step always visible:** a single primary button per screen (Upload CVs → See results → Shortlist → Share).
- **Progressive disclosure for reasons:** band and top reason in the row; QuickLook shows the matched lines, what is missing and contact (A1).
- **Stage strip** reworked around A2's hints, with a progress bar and "what's happening now".
- **Out of scope:** settings, admin, library, AI calls, cost screens (not on the demo path). No schema or API contract change (inner-loop rule, this-week.md §2).

B3. **Gate to merge (Wed 12:00):** the `tests/ux` walks on the demo path show fewer clicks and less time than the B1 baseline; API run-all green; health green; the guest no-contact test green; one reviewer read of the diff. Pass → merge, deploy, then rehearse on it. Fail → no merge.

### C. Check, don't fix: the junior marked "best fit" (item 6)

- C1. From A0: Monday's build commit. If it is before 62dc176, the verdict came from the old rule.
- C2. Rebuild Lam's case on the current live build: a DevOps job with a 16-years requirement, his 10-CV sample (or the closest fixture), and read the band the junior gets now.
- C3. Outcome:
  - If live now gives the junior Low/Partial with a "years not met" reason, the change log says "fixed by score.v2 (62dc176), shown live", and the demo may show it.
  - If live still says best fit, the job stays out of the demo and the log says "open, not fixed".
  - Never claim fixed without C2 on the live site.

### D. Demo path, change log, pitch page

- D1. **Reset and seed script for the demo** (`scripts/demo-reset.*`): reset the live DB, seed, create one Silico job, upload the CV set. Steps: one Silico job → upload CVs → names hidden → bands with reasons → shortlist → contact → share link (and open it as the guest: no contact visible).
- D2. **Two full end-to-end runs** on the build being presented, after the last merge. Each run is a headless walk plus one by hand. Log the times in `checks.md`.
- D3. **Change log** `runs/007-wed-demo/change-log.md`: one row per Monday friction. Columns: feedback word for word, who, adopt/park/reject, what shipped, commit.

| Friction | Word for word | Who | Default |
|---|---|---|---|
| Contact after shortlist | "I will probably add this person to the short list and then uh if if there's any like button that I can send an email or communicate with them then that will be good" (S7 01:54) / "after clicking on add to the short list the candidate contact information should appear on the screen or somewhere easy to see" (S7 01:57) | Lam Phan / Ken Tuan | Adopt (A1) |
| Stage names | "I'm not too clear about what's the difference between screen and red right here and the done I don't know about done" (S7 01:51) | Lam Phan | Adopt (A2) |
| Crowded inner screen | "my first impression on uh the application is a lot of information. Once I get into the inner screen, I was very confused of uh what are all the features." (S7 01:56) | Phuc Nguyen | Adopt if B passes the gate, else park as the next inner-loop fix |
| Junior "best fit" | "I can clearly see that um is a best fit for this like uh position but clearly she is a junior… 16 year of experience…" (S7 01:51) | Lam Phan | Check (C); the row states what C2 showed |
| Parked | Real AI on the live site; CV pages served from the server; the Week 3 User Validation Package (due Sun) | — | Park |

- D4. **Pitch page (one page, no code):** the outer-loop trade-off. Default pick: **Silico shared candidate pool vs private pools** (5 Dec clinic 00:44). It is backed by a real client conversation, it touches the data model (an outer-loop item), and only Silico's HR decision-maker can settle it. The page gives the options, the cost of each (build effort, privacy and consent risk, recruiter time saved, effect on the 65% gross-margin gate) and the one decision asked. Guest links vs HCM seats is the alternative if the owner prefers it.
- D5. **Numbers card for the talk.** Each number comes with its limit, or it is not said:
  - $0.000788 per CV evaluation.
  - 32 of 33 in the expected band. Limit: the labels were set by an agent, not by the owner.
  - 1,000 CVs in 42 s. Limit: measured on a local stack, not the live site.

## Timeline (GMT+7)

| When | What |
|---|---|
| Tue 8 Dec, evening | A0; A1 and A2 built (one builder each, Sonnet); B1 feedback walk; C2 on live |
| Tue night | A pushed, CI green, live; B2 build starts in a worktree |
| Wed 09:00 | D1 reset script; change log and pitch page drafted |
| Wed 12:00 | **B gate**: merge or not |
| Wed 13:00 | Last push; live = demo build |
| Wed 13:00–16:00 | D2: two end-to-end runs, fix only blockers |
| Wed 17:00 | Freeze. Reset and seed once more. Fallback stack warm |

## Risks

| Risk | Guard |
|---|---|
| The serving node is unclear (rpi5 offline) | A0 first; if no node can be reached, demo on the local stack and say so |
| B breaks the demo path | B lives on a branch; the gate is automated; A alone is a full demo |
| The contact fields leak to the guest | Fail-closed field allowlist on the guest route, plus the A1 guest test (no `@` in the body) |
| A schema change wipes the live DB | No schema change in A or B; D1 reseeds anyway |
