# web/scripts/ index

- `make-fake.mjs`: `node scripts/make-fake.mjs` rebuilds `src/fake/data.json` from `fixtures/` (read only). Run it after the fixtures change.
- `shots.mjs`: with `npm run dev:fake` running, `node scripts/shots.mjs [name filter]` saves one screenshot per screen at 1366 by 768 to `.agents/local/ui/`. It reports sideways scroll and console errors. It borrows Playwright from `tests/ux/`.
