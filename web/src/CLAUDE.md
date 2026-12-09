# web/src/ index

- `main.tsx`: fonts and routes.
- `shell.tsx`: rail (client, five pages, bell and account menu with theme, language, look and sign out); icon rail at 768-1023 px, top bar plus bottom tabs under 768 px. Sets the client's accent (`--brand`). System: `/DESIGN.md`.
- [i18n/](i18n/index.tsx): screen words in English (`en.ts`) and Vietnamese (`vi.ts`) by key; `t`, `tn` (counts), `LangProvider`. Each dictionary loads as its own chunk.
- `session.tsx`: who is signed in; `RequireSession`. No page or action is hidden by user type (`DONE@d995f05` 68).
- `styles.css`: the base tokens (Ink's values, top) and the shared system (end); every world, Celadon (the default) included, remaps them in `worlds/`. Band colours are the data room's. Motion and the dark theme at the end; style note: `.agents/docs/ui-style.md`.
- [api/CLAUDE.md](api/CLAUDE.md): the typed API client.
- [fake/CLAUDE.md](fake/CLAUDE.md): the fake back end for `dev:fake`.
- [ui/CLAUDE.md](ui/CLAUDE.md): shared labels, formatters, hooks and small components.
- [screens/CLAUDE.md](screens/CLAUDE.md): one file per page.
