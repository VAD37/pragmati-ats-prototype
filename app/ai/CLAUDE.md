# app/ai/ index

The AI owner's folder: the only code that calls the AI. Contract: [.agents/docs/ai/ai-contract.md](../../.agents/docs/ai/ai-contract.md) (section 4.6: how the backend calls this).

- `service.py`: the `ai` part (`python -m app ai`): worker threads claim `ai_read`, `ai_draft`, `ai_judge`, `ai_eval` as `r_ai`; `/health`, `/metrics` on 9102. `step()` runs one item (used by tests).
- `work.py`: the work kinds `ai_read`, `ai_draft`, `ai_judge`, and `ai_eval` (one round of the AI check over the client's golden pairs: no AI call, stores `keep.eval_runs` and `keep.eval_results`); `ai_call` (reuse by call key, identity scan, budget hold, send, store reply then usage).
- `calls.py`: model constant, prompts, schemas and checker, request builders, call key, prices, cost.
- `client.py`: sends a request by `AI_MODE` (mock over HTTP, inproc, real).
- `budget.py`: hold, settle, warn, spend file. The limit is the lowest of the client's own, the site's and `AI_BUDGET_USD`.
- `scoring.py`: the scoring rule in code; `apply()` for the backend's `score` kind.
- `tags.py`: the client's tag list (find spellings, implies, map a raw tag).
- `patterns.py`: the instruction and identity patterns, imported from `app/core/patterns.py` (one list, not a copy), plus job text cleaning. `dates.py`: date ranges and months.
- `mock.py`, `rules.py`: the AI mock route (mounted by `mocks`) and its keyword rules.
