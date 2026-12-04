# app/api/ index

- `server.py`: the FastAPI app, the rules every route keeps (app header on changes, `no-store`, the error shape), `/api/health`, `/metrics`.
- `errors.py`: `ApiError` and the error shape.
- `session.py`: mock sign-in and sessions; `current` gives a route the caller's facts, `user_tx` a transaction as that user.
- `runs.py`: make a run, upload intake to the spool (`PUT /api/runs/{id}/files`), close, list, one run, its items.
- `share.py`: slice B for the signed-in user: shortlist, hide identity, who checks (the unit's review route), links, `GET /api/shortlists`, Needs you, confirm, status by hand, the notification feed.
- `guest.py`: the reviewer with no account: open with code and password, the shortlist at the link's level, answer, refusals. Runs as the database role `r_guest`.
- `skeleton.py`: every route of `api.md` not built yet, answering 501 `not_built`. Delete a line when its route is built.
