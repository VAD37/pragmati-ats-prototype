# web/ index

The front end: Vite, React 18, TypeScript, React Router. Plain CSS with one set of tokens. No UI kit.

- `npm ci`, then `npm run build`: production build into `dist/` (gitignored). No type check in the build; it fits a 512 MB heap.
- `npm run typecheck`: the type check, separate.
- `npm run dev`: port 5173, `/api` proxied to `localhost:8080`.
- `npm run dev:fake`: port 5173, no back end. Every call is answered from `src/fake/`. A yellow bar says it is sample data.
- `package-lock.json` is kept; install with `npm ci`.

Folders:

- [src/CLAUDE.md](src/CLAUDE.md): the app.
- [scripts/CLAUDE.md](scripts/CLAUDE.md): fake-data generator and the screenshot run.

The API it codes against: `.agents/docs/architecture/api.md`. Its gates: UX rows in `.agents/GATES.md`; screen contracts in `.agents/ux`.
