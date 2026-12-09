# Worlds

A world is one visual theme chosen by `<html data-world="...">` (the "Look" control in the account menu and on sign-in, or `?world=<id>`).
`celadon` is the default (owner, 9 Dec). `../styles.css` holds the base tokens (Ink's values); `celadon.css`, `ochre.css` and `seal.css` remap them and the rail. `index.html` always sets `data-world`.

- Every selector starts with `html[data-world="<id>"]`; dark is `html[data-world="<id>"][data-theme="dark"]` (it layers on the default dark tokens).
- A world sets tokens (colour, type, radius, density, signature cells) and may restyle the rail. It never restyles a screen.
- Owned by the design lead (DESIGN.md, ownership map). Screen owners ask in their report.
