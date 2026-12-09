# Worlds: the contract for a world file

A world is one complete visual theme, `ink.css`, `press.css` or `block.css`, chosen by `<html data-world="...">`.
`celadon` is the default look and lives unscoped in `styles.css`. Switch live with the "Look" select, or `?world=ink`.

Rules
- Every selector starts with `html[data-world="<id>"]` (use `html[data-world="<id>"][data-theme="dark"]` for dark).
- A world may override any token and restyle any class. It loads after `styles.css`, so equal specificity wins.
- At most two `@import "@fontsource/..."` families, and only ones that ship a Vietnamese subset.
- No `.tsx` changes. Keep every `data-testid` and class name. Do not move or hide controls.
- Never edit `styles.css` or another world's file.

Set these tokens first (names from the top of `styles.css`)
- Colour: `--brand --act --act-fill --act-ink --act-hover --act-soft --act-line --focus --side-bg --ink --ink-2 --ink-3 --canvas --surface --line --line-soft --line-strong --rail-ink --rail-ink-2 --rail-hover --rail-line --hover --head-bg --well`
- Fit bands: `--strong --strong-ink --strong-fill --strong-soft --good --partial --partial-ink --partial-soft --low --low-ink --low-soft --error --error-ink --error-soft`
- Type: `--font --font-head --font-fig --fs-xs --fs-s --fs-m --fs-l --fs-xl --fs-num`
- Shape and space: `--r-s --r-m --r-l --sp-1 ... --sp-6 --side --shadow-1 --shadow-2 --ease`

Dev server (use your own port; the API target is the running test stack)
`cd web && WEB_PORT=5201 API_TARGET=http://127.0.0.1:18870 npx vite --port 5201 --host 127.0.0.1`
Open `http://127.0.0.1:5201/?world=ink`, click the Silico card to sign in.
