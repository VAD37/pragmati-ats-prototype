# tests/ux/fixture/ index

Pages for `../selftest.mjs`. Not part of the product.

- `one.html`, `two.html`: built to fail: a late banner that pushes content down, a button that does nothing, a browser pop-up, a far-away button, a main action below the fold. `?move=1` moves "Add job" 40 px.
- `clean.html`: built to pass every check.
- `screen-bad.html`, `screen-clean.html`: for the screen-check part of the self-test. Bad: two primary buttons, the word "run", 11 px light text, a CV download link. Clean: one primary (plus a disabled one and one in an `inert` panel that must not count).
- `screen-layout-bad.html`, `screen-leak.html`, `screen-error.html`: must FAIL U1/U4/U7, the guest no-leak line, and the error-page guard.
- `screen-progress-start.html`, `screen-progress-late.html` (`?none=1`: never shows a line): for `watchProgress`; the starting line, the numbered line that arrives late, and no line (must throw).
- `ptr.html` (+ `paths/selftest-pointer.json`): a banner appears 1.2 s after load above the Pay button, which moves just before the click. Check 4 must FAIL, name the Pay button with both rectangles, and `walk.mjs` must exit 1.
