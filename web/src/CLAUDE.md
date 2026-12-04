# web/src/ index

- `main.tsx`: fonts and routes.
- `shell.tsx`: sidebar with the client's logo and name, user block, sample-data bar. Sets the client's accent (`--brand`) from the session.
- `session.tsx`: who is signed in; `RequireSession`. No page or action is hidden by user type (`DONE.md` 68).
- `styles.css`: every token and component style. Band colours are the data room's. Motion at the end; style note: `.agents/docs/ui-style.md`.
- [api/CLAUDE.md](api/CLAUDE.md): the typed API client.
- [fake/CLAUDE.md](fake/CLAUDE.md): the fake back end for `dev:fake`.
- [ui/CLAUDE.md](ui/CLAUDE.md): shared labels, formatters, hooks and small components.
- [screens/CLAUDE.md](screens/CLAUDE.md): one file per page.
