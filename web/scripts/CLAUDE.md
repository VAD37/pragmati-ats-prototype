# web/scripts/ index

- `make-fake.mjs`: `node scripts/make-fake.mjs` rebuilds `src/fake/data.json` from `fixtures/` (read only). Run it after the fixtures change.
- `shots.mjs`: with `npm run dev:fake` running, `node scripts/shots.mjs [name filter]` saves one screenshot per screen at 1366 by 768 to `.agents/local/ui/`. It reports sideways scroll and console errors. It borrows Playwright from `tests/ux/`.
- `wire-share.mjs`: `node web/scripts/wire-share.mjs <base URL> [--only 0|1|2] [--combos light-en,dark-vi] [--sql]`: steps 12 to 16 through the real screens on a real server, three clients, light and dark, English and Vietnamese; shots in `.agents/local/wire/`; exit 1 on a failed step. `--sql` (local stack only) ends a link by SQL to see the ended page.
