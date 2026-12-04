# app/ai/ index

The AI owner's folder. The platform builder left a stub only.

- `service.py`: the `ai` part's entry point (`python -m app ai`). Stub: waits and answers `/health` and `/metrics`. Its docstring lists the env names and hooks.
- `mock.py` (not yet): a FastAPI `router` with `POST /mock/ai/v1/messages`. The `mocks` part mounts it when it exists.
