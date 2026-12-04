# fixtures/ index

Test data for the prototype. Everything is made up and made by one command. Written by the test data role (round 001).

**Make or remake it:** `cd fixtures/cvs && npm install && node generate.mjs` (about 75 seconds). Fixed seed, so the output is byte-equal on every run (`node check-determinism.mjs` proves it). `node generate.mjs --variants 1000` also makes the 1,000 variants for step P4 (not in git). `node verify.mjs` checks every file against the manifest.

- [scenarios.md](scenarios.md): per must step (1 to 18, P1 to P5), one normal and one failure scenario per client: data in, steps, expected result. Made by the generator from the manifest.
- [cvs/CLAUDE.md](cvs/CLAUDE.md): the generator, the 100 CVs, `manifest.json`, the variants switch.
- [jobs/CLAUDE.md](jobs/CLAUDE.md): 12 job texts (6 per client; txt, md, PDF, Word) and `jobs.json` with the criteria a careful recruiter confirms.
- [expected/CLAUDE.md](expected/CLAUDE.md): expected band for 60 CV-and-job pairs, with a verdict and quote per criterion. Written from the manifest and the rule in `DONE.md` default 36, never from a product.
- [seed/CLAUDE.md](seed/CLAUDE.md): clients, pods, pay bands, users per user type, budgeted positions, sources, tags, job templates, half-finished jobs. JSON, not tied to table names.

Rules: no real person in any file; the 25 real public CVs stay outside git (default 25); expected results are written before a product runs.
