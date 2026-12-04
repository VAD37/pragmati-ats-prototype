Agent draft.

# .agents/docs/decisions/ index

One short note per choice that differs from the data-room design. Each has options, the choice, its cost, and how to undo it. Written by the architecture owner.

- [001-no-redis.md](001-no-redis.md): the queue, the reuse store and the budget are PostgreSQL tables.
- [002-cv-files-in-postgresql.md](002-cv-files-in-postgresql.md): CV files are rows, so one delete erases a person.
- [003-one-image-three-services.md](003-one-image-three-services.md): one codebase started as api, jobs and ai. No LangChain.
- [004-prometheus-only.md](004-prometheus-only.md): Prometheus and our own operations page. No Grafana, no tracing.
- [005-short-link-with-password.md](005-short-link-with-password.md): the owner's guest link, in place of a signed token.
- [006-facts-and-tags-not-vectors.md](006-facts-and-tags-not-vectors.md): stored facts and tags. No vector search at the start.
- [007-mock-sign-in.md](007-mock-sign-in.md): a mock sign-in with real sessions.
- [008-data-room-security-items-left-out.md](008-data-room-security-items-left-out.md): production controls of data room 5.4 that no must step needs.
- [009-differences-from-the-week-2-pictures.md](009-differences-from-the-week-2-pictures.md): three places where the build differs from the Week 2 pictures, and how to close each.

Not a note here, because the owner decided it in `docs/deploy.md`: one arm64 node behind a Cloudflare tunnel, in place of the data room's cloud services.
