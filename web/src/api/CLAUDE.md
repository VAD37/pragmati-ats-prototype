# web/src/api/ index

- `types.ts`: the shapes in `.agents/docs/architecture/api.md`, section 3. Fields api.md does not have yet are marked `gap` in a comment.
- `client.ts`: `api.*`, one function per route. Changes send `X-Requested-With: app`; timed refreshes send `X-Background: 1` (via `inBackground`). In fake mode it loads `../fake/server` by dynamic import, so the fake data never reaches the production build.
