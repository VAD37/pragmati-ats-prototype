# app/ai/ index

The AI owner's folder: the only code that calls the AI. Contract: [.agents/docs/ai/ai-contract.md](../../.agents/docs/ai/ai-contract.md) (section 4.6: how the backend calls this).

- `service.py`: the `ai` part (`python -m app ai`): worker threads claim `ai_read`, `ai_draft`, `ai_judge` as `r_ai`; `/health`, `/metrics` on 9102. `step()` runs one item (used by tests).
- `work.py`: the three work kinds; `ai_call` (reuse by call key, identity scan, budget hold, send, store reply then usage).
- `calls.py`: model constant, prompts, schemas and checker, request builders, call key, prices, cost.
- `client.py`: sends a request by `AI_MODE` (mock over HTTP, inproc, real).
- `budget.py`: hold, settle, warn, spend file.
- `scoring.py`: the scoring rule in code; `apply()` for the backend's `score` kind.
- `tags.py`: the client's tag list (find spellings, implies, map a raw tag).
- `patterns.py`: instruction and identity patterns, job text cleaning. `dates.py`: date ranges and months.
- `mock.py`, `rules.py`: the AI mock route (mounted by `mocks`) and its keyword rules.
