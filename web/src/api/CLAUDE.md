# web/src/api/ index

- `types.ts`: the shapes in `.agents/docs/architecture/api.md`, section 3. Fields api.md does not have yet are marked `gap` in a comment.
- `calls.ts`: UI-side calls `client.ts` does not have yet (job refs with the old-route fallback, CV text, tags, job patch) and errors that keep the server's `field` (`FieldError`).
- `client.ts`: `api.*`, one function per route. Changes send `X-Requested-With: app`; timed refreshes send `X-Background: 1` (via `inBackground`). In fake mode it loads `../fake/server` by dynamic import, so the fake data never reaches the production build.
