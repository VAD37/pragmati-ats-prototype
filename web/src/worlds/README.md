# Worlds

A world is one visual theme chosen by `<html data-world="...">` (the "Look" control in the account menu and on sign-in, or `?world=<id>`).
`ink` is the default and lives unscoped in `../styles.css`; `ochre.css` and `seal.css` remap its tokens and the rail.

- Every selector starts with `html[data-world="<id>"]`; dark is `html[data-world="<id>"][data-theme="dark"]` (it layers on the default dark tokens).
- A world sets tokens (colour, type, radius, density, signature cells) and may restyle the rail. It never restyles a screen.
- Owned by the design lead (DESIGN.md, ownership map). Screen owners ask in their report.
