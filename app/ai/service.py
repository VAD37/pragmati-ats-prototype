"""ai: the only part that calls the AI. STUB left by the platform builder for the AI owner to fill.

Contract with the rest of the image:
- `run(args) -> int` is started by `python -m app ai`. Claim work kinds ai_read, ai_judge, ai_draft with
  app.core.queue.claim([...], worker), as login ai_login (DB_LOGIN=ai_login is set in compose.yml), role r_ai.
- Env: AI_MODE (mock|real), ANTHROPIC_API_KEY, AI_BUDGET_USD, AI_BUDGET_WARN_USD, MOCKS_URL (the AI mock is
  POST {MOCKS_URL}/mock/ai/v1/messages once app/ai/mock.py exposes a FastAPI `router`), AI_LEDGER_DIR (/data/ai).
- Serve Prometheus metrics on PORT (9102); metrics/prometheus.yml scrapes it.
Until then this waits and answers /health and /metrics.
"""
from app.core.idle import run  # noqa: F401
