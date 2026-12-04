# app/ index

The back end: one Python 3.11 image (root `Dockerfile`), started five ways: `python -m app api|jobs|ai|mocks|init`. Map: [.agents/docs/architecture/system-map.md](../.agents/docs/architecture/system-map.md).

- `__main__.py`: picks the part.
- `requirements.txt`: pinned packages, installed as ready-made wheels only (arm64 node).
- [core/CLAUDE.md](core/CLAUDE.md): settings, database sessions and roles, the queue, metrics.
- [api/CLAUDE.md](api/CLAUDE.md): the routes of `api.md`.
- [jobs/CLAUDE.md](jobs/CLAUDE.md): the background work kinds.
- [mocks/CLAUDE.md](mocks/CLAUDE.md): sign-in, HR positions, message box.
- [init/CLAUDE.md](init/CLAUDE.md): builds the tables, loads the seed, the reset command.
- [ai/CLAUDE.md](ai/CLAUDE.md): the AI owner's part. A stub for now.
