# app/api/ index

- `server.py`: the FastAPI app, the rules every route keeps (app header on changes, `no-store`, the error shape), `/api/health`, `/metrics`.
- `errors.py`: `ApiError` and the error shape.
- `session.py`: mock sign-in and sessions; `current` gives a route the caller's facts, `user_tx` a transaction as that user.
- `runs.py`: make a run, upload intake to the spool (`PUT /api/runs/{id}/files`), close, list, one run, its items.
- `skeleton.py`: every route of `api.md` not built yet, answering 501 `not_built`. Delete a line when its route is built.
