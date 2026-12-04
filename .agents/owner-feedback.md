# Owner feedback: where each item stands

One row per item of the owner's `docs/feedbacks.md`. Any agent adds or updates a row (guide, section 3, "Owner feedback"). States: open, picked up, fixed, parked. Fixed needs a proof: a passing check or a screenshot path.

| # | Item, in a few words | Added | State | Role | Commit | Proof | What was done |
|---|---|---|---|---|---|---|---|
| 1 | Sign-in page: ten names nobody remembers, roles and pods unexplained. The owner knows two clients and wants one user per client who can do everything on the happy path | 4 Dec | picked up | Backend (seed, sign-in list), UI (the page) | | | `DONE.md` default 60. Sent to the running backend agent |
| 2 | Text is hard to read. No sign of which client the demo is in; no made-up logo | 4 Dec | picked up | UI | | | `DONE.md` default 61. In the UI brief of wave 2 (`ui2-brief.md`) |
| 3 | Mock data does not follow the data room: the bank has 42 branches, main branches and departments; Silico has more than 10 clients; "team" means nothing; who manages and signs for each unit | 4 Dec | open | Test data, data | | | `DONE.md` default 62. Next agent after the backend reports (it is editing the seed now) |
| 4 | Who can edit the loaded data live? An admin should, with no support and no code change. Anything that costs support time is a fault | 4 Dec | open | Backend, UI | | | `DONE.md` default 63: one Settings page. After slice A |
| 5 | Why several sign-ins for several pods? One user handles many clients' data | 4 Dec | open | Test data, data, backend | | | `DONE.md` default 64. With item 3 |
| 6 | Wants a Hyperplexed-style role for UI and UX: animation and fun. Can his skills be used? | 4 Dec | picked up | UI | | | `DONE.md` default 65. In `ui2-brief.md` |
| 7 | Could not make a job and see where it went. Where are the templates? | 4 Dec | picked up | Backend (templates route, create returns the job), UI (the flow) | | | `DONE.md` default 66. Sent to the backend agent; in `ui2-brief.md` |
| 8 | A shortlist must know who it goes to, by itself: units name their approvers and reviewers in settings | 4 Dec, in session | open | Data, backend, UI (slice B, step 13) | | | `DONE.md` default 67 |
| 9 | A normal recruiter uses Settings too. Do not split normal against admin: treat everyone as admin | 4 Dec, in session | picked up | Backend, UI | | | `DONE.md` default 68. Sent to the backend and UI agents: no action or page gated by user type |
| 10 | A manager may see every CV that applied, and the shortlist, if they want | 4 Dec, in session | open | Backend, UI (slice B, steps 13 and 14) | | | `DONE.md` default 69 |
| 11 | Stack blunder: plain JavaScript where TypeScript belongs, Python without the uv stack, no production tooling. What else is wrong, and how to keep checking | 4 Dec, in session | picked up | Reviewer (Fable), then a tooling pass | | | Review running: `runs/002-skeleton-and-slice-a/stack-review.md`. Apply its plan after it reports |
| 12 | Same blunder in the schema and architecture: built to fit two pilots, not a general core with modules; includes the security rules and pods | 4 Dec, in session | picked up | Reviewer (Fable), then architecture and data | | | `DONE.md` default 70. Review running: `core-schema-review.md` |
