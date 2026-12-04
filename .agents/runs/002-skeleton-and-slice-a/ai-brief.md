# Brief: AI evaluation, round 002

**Goal:** the `ai` part works end to end on the mock: it reads a CV into a profile, drafts criteria from a job text, judges open criteria, and code works out the band. Every call is stored, paid for once, and held by the budget guard.

**Read first:** `.agents/GUIDE.md` (sections 1, 3, 7, 8), `.agents/roles/ai.md`, `.agents/checks/ai.md`, `.agents/runs/002-skeleton-and-slice-a/plan.md`, then:
- `.agents/docs/ai/ai-contract.md` (your contract) and `evals/` (prompts, spike, recorded replies)
- `.agents/docs/architecture/system-map.md` sections 4 and 7, `tables.md` (the AI tables, the `keep` schema, the `r_ai` role), `mocks.md` (the AI mock), `security-design.md` questions 3, 4 and 7, and the "for AI" list in `.agents/runs/002-skeleton-and-slice-a/architecture-report.md`
- `db/schema.sql`, `db/keep.sql`, `db/CLAUDE.md` (what is really built: role `ai_login`, `SET LOCAL ROLE r_ai`)
- `app/core/` and `app/ai/` as the platform builder left them (the queue: add, claim, finish; the contracts; the stub you fill), `.agents/runs/002-skeleton-and-slice-a/platform-report.md` if it exists
- `docs/ai-model-budget.md` and `.agents/DONE.md` lines 5, 26, 36, 37, 41 to 44, 47, 57
- `fixtures/cvs/manifest.json`, `fixtures/jobs/`, `fixtures/expected/pairs.json`, `fixtures/seed/tags.json`

**Your files:** `app/ai/**`, the AI mock inside `app/mocks/` (only the AI mock's own files), `evals/**`, `.agents/docs/ai/ai-contract.md`, `db/seed/040_skill_tags.sql` only if the tag ids must change (say so), `.agents/checks/ai.md`, `.agents/runs/002-skeleton-and-slice-a/ai-report.md`, and scripts for your own checks under `tests/checks/scripts/ai/` (how: `tests/checks/CLAUDE.md`).

**Do not touch:** the rest of `app/`, `web/`, `db/schema.sql`, `compose.yml`, `.agents/docs/architecture/`, git.

**Build:**
1. The work kinds `ai_read`, `ai_draft`, `ai_judge`: claim from the queue as `r_ai`, build the request from masked text only, call the provider or the mock by `AI_MODE`, check the reply against the schema, store the reply under its call key before anything else so a retry never pays twice, write usage to `keep.ai_usage`, then the facts, the card (with the short line of `DONE.md` line 47) and the criteria.
2. The budget guard: hold the money before the call, refuse at the limit, warn at the warn line, and count `evals/ledger.jsonl` as spent.
3. The scoring rule in code: per-criterion result from stored facts, the fourth result "not checked", the band of `DONE.md` line 36, years worked out from dates. The same results always give the same band.
4. The AI mock: answers the three calls in the provider's shape from recorded replies where the text matches, else by a keyword rule over the masked text and the criteria, so mock results are different for different CVs and roughly right. Fail and slow switches as `mocks.md` says.
5. One tag list: map the test data's tag ids (`fixtures/seed/tags.json`) and your own to a single list per client, and seed it.
6. `evals/`: a runner that scores the 60 expected pairs on the mock and prints same-band and within-one-band rates, so the AI check page has a first stored run. A flag for a real run that prints its estimated cost first and refuses without `--yes`. Real replies are saved as files under `evals/replies/` with no personal data, for replay at $0 (`DONE.md` line 57). **Do not make a real run this round.**
7. Contract fixes from the architecture's "for AI" list: `short_line` in the read reply, job text cleaned before the draft call, the two tables for calls and usage, facts store line ids.

**How to run it:** `docker compose -p pragmati-dev up --build -d` at the repo root (see `system-map.md` section 8). The platform builder may still be finishing in the rest of `app/`: pull its changes in by reading the files again before each run, and never edit them. If the stack is busy or broken, test your module with a throwaway database container named `pragmati-ai-test` from `pgvector/pgvector:pg15`, loaded with `db/schema.sql`, `db/keep.sql` and `db/seed/*.sql`.

**Done when:**
- With `AI_MODE=mock`, one CV text put on the queue as `ai_read`, then a job text as `ai_draft`, then `ai_judge`, ends with stored facts, criteria, per-criterion results and a band. Paste the rows.
- The same work run twice makes 0 new calls and $0 new usage.
- At a budget of $0 the call is refused and the work item says so plainly.
- The mock evaluation run over the 60 pairs prints its rates. Paste them.
- AI checks: count which now pass by script, which wait for the backend.

**Report to:** `.agents/runs/002-skeleton-and-slice-a/ai-report.md`, in the shape of `runs/_report-template.md`. Say exactly how the backend's `score` work kind and routes call your code.
