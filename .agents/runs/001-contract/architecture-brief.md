# Brief: architecture, round 001

**Goal:** the stack is picked, the parts and tables are on paper, and the security design note answers all nine questions in `DONE.md` section 2, ready to be attacked.

**Read first:** `.agents/GUIDE.md`, `.agents/roles/architecture.md`, `.agents/checks/architecture.md`, `.agents/runs/001-contract/plan.md`, then:
- `.agents/DONE.md`: section 2 (product parts, architecture rules, security design, scoring and cost design), section 3 (the 23 must steps), section 5 (defaults 20, 23, 24, 27, 28, 29, 41 to 43)
- The owner's files in `docs/`: `working-agreements.md`, `guide.md`, `deploy.md`, `ai-model-budget.md`, `features.md`
- `deploy/` (the stack that runs today, its limits and hardening)
- `sources/week2-design/` (our Week 2 ADR and architecture), `sources/session6/` (what the course asks of Artifact 10)
- `sources/data-room/05_tech_sandbox/` and data room 5.1 and 5.4 (stack, security and performance rules; reference where the owner said so)

**Your files:**
- `.agents/docs/architecture/CLAUDE.md` (index of the folder)
- `.agents/docs/architecture/system-map.md`: every part, what it talks to, which parts are mocks, memory per part, the one start command
- `.agents/docs/architecture/tables.md`: the table layout
- `.agents/docs/architecture/mocks.md`: each mock, its contract and its fail switch
- `.agents/docs/architecture/security-design.md`
- `.agents/docs/decisions/CLAUDE.md` and one note per choice that differs from the data-room stack
- `.agents/checks/architecture.md`
- `.agents/runs/001-contract/architecture-plan.md` and `architecture-report.md`

Every file under `docs/` starts with the line `Agent draft.`

**Do not touch:** `docs/` files the owner wrote, `sources/`, `deploy/` (infra's, round 002 or later), `.agents/DONE.md`, `.agents/decisions.md`, `.agents/docs/ai/` (the AI owner's), other roles' files.

**What changed since your last round:** everything. Your checks date from round 0. Since then the owner set: the architecture rules and the nine security questions in `DONE.md` section 2; memory up to 3 GB for the whole stack; bulk upload of more than 1,000 CVs; a protected link with a password; three views of what is happening (activity log, run inbox, real operations metrics); the live database may be wiped at any time; build and run inside Docker. Bring the checks up to date first.

**Limits you design inside:**
- Real front end, back end and database. Only outside systems are mocked (`docs/working-agreements.md`).
- 3 GB for the whole stack on the node, with the hardening in `docs/deploy.md` kept.
- Default stack is the data-room one (`DONE.md` default 20). You may differ, with a decision note.
- This machine has Docker, Node and uv. No Python 3.11, Postgres or Redis outside Docker.
- A small local embedding model is an open option the AI owner measures in round 002. Leave room for it or rule it out with a reason.

**Not this round:** the API contract and the final event contract. They come in round 002, after the criteria and the AI contract exist. Name events here only where the security note needs them. Mark the AI-result tables as open (`plan.md`, hand-off 6).

**Done when:**
- `security-design.md` answers each of the nine questions with a mechanism and a way to test it. Questions with no answer: 0. Where a fact is missing, it says "unknown" and gives a range.
- A paper walk of step 17 (erase a person) names every table and store the erase touches.
- Each `DONE.md` architecture rule is met by the table layout, and the note says where.
- Each choice that differs from the data-room stack has a decision note: options, choice, cost, how to undo.
- Architecture checks, as you bring them up to date: paste which pass on paper and which wait for code.

**Step:** given in the message that starts you: plan, settle, or build (guide, section 3).

**If stuck:** use the stuck rule in the guide. Do not wait for a person.

**If this brief would break one of your checks:** push back in your report (guide, section 4). Do not quietly comply.

**Report to:** `.agents/runs/001-contract/architecture-report.md`. Put there, not in other files: decisions made, checks shifted, each `DONE.md` line that should change and why, and what you need from other roles.
