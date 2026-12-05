# web/src/api/ index

- `types.ts`: the shapes in `.agents/docs/architecture/api.md`, section 3. Fields api.md does not have yet are marked `gap` in a comment.
- `calls.ts`: UI-side calls `client.ts` does not have yet (job refs, CV text, tags, job patch) and errors that keep the server's `field` (`FieldError`).
- `signout.ts`: a 401 from any call (but `/api/session` itself) ends the session once: the session provider clears it, the shell unmounts so timers stop, caches registered with `onForget` are emptied; also on sign-in and "Switch client".
- `share.ts`: shortlist, hide identity, send, links, Needs you, the reviewer's own calls (`guest`). `admin.ts`: Settings that edit, erase and receipts, operations, numbers, held CVs, import modules. `aicalls.ts`: the AI calls list and the AI's mode and model, read without trusting the shape. `modules.ts`: the Modules page and the question a module asks (`confirm_needed`).
- `client.ts`: `api.*`, one function per route. Changes send `X-Requested-With: app`; timed refreshes send `X-Background: 1` (via `inBackground`). In fake mode it loads `../fake/server` by dynamic import, so the fake data never reaches the production build.
- `pageimg.ts`: round 004. The address of a CV page image (the recruiter's and the reviewer's) and `pageSrc`, the one helper both modes use: the path itself in real mode (a plain `<img>`), a data URL from the fake server in fake mode.
