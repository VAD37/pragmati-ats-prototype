# fixtures/cvs/lib/ index

- `util.mjs`: seeded random generator (one stream per id, so adding a CV does not move the others), helpers.
- `data.mjs`: made-up names, employers, schools; the phrase for every skill tag in Vietnamese and English; role profiles; the 12 jobs and their criteria; hidden instructions.
- `model.mjs`: builds a person: identity, dated history, the facts the CV will state.
- `plan.mjs`: which CV gets which pages, language, layout, special role (twin, duplicate, scan, injection, fenced).
- `render.mjs`: draws PDF (6 layouts, bilingual, two-column, image-only page, photo) and Word. Records the page of every fact.
- `cvs.mjs`: fits each file to its page target, writes files, builds `manifest.json` rows.
- `jobs.mjs`, `expected.mjs`, `seed.mjs`, `scenarios.mjs`: the other outputs. `seed.mjs` reads `pods.json` and `users.json` from `fixtures/seed/` (hand-kept, never written) and checks every unit and user reference. `variants.mjs`: the variant sets and the pool (`generateVariants`, `generatePool`); the rules for what varies and the planted copies, bad files and twins are in its header.

Fonts come from npm packages (`dejavu-fonts-ttf`, `@expo-google-fonts/*`), so the output does not depend on the machine.
