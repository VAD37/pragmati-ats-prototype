# fixtures/ index

Test data for the prototype. Everything is made up and made by one command. Written in round 001.

**Make or remake it:** `cd fixtures/cvs && npm install && node generate.mjs` (about 75 seconds). Fixed seed, so the output is byte-equal on every run (`node check-determinism.mjs` proves it). `node generate.mjs --only-variants --variants 1000` makes the volume sets in 100 s: 1,000 Silico variants for step P4, 250 more Silico and 300 Carbon Bank for the volume runs (not in git, like the pool). `node generate.mjs --only-pool` makes the pool of the mock import module (650 PDFs, 1 minute, not in git). `node verify.mjs` checks every file against the manifest.

- [scenarios.md](scenarios.md): per must step (1 to 18, P1 to P5), one normal and one failure scenario per client: data in, steps, expected result. Made by the generator from the manifest.
- [Screening integrity fixtures](screening-integrity/CLAUDE.md): 20 upload files covering published synthetic positives, matched English and Vietnamese CVs, and unreadable inputs.
- [CV screening regression suite](screening-integrity-100/CLAUDE.md): 100 uploads with a fixed backend engineer rubric, matched bilingual controls, image-only PDFs and file-handling checks.
- [cvs/CLAUDE.md](cvs/CLAUDE.md): the generator, the 100 CVs, `manifest.json`, the variants switch.
- [jobs/CLAUDE.md](jobs/CLAUDE.md): 12 job texts (6 per client; txt, md, PDF, Word) and `jobs.json` with the criteria a careful recruiter confirms.
- [expected/CLAUDE.md](expected/CLAUDE.md): expected band for 60 CV-and-job pairs, with a verdict and quote per criterion. Written from the manifest and the rule in `DONE@d995f05` default 36, never from a product.
- [pool](cvs/CLAUDE.md): `fixtures/pool/<carbon|silico|plain>/`, made by `--only-pool`, ignored by git; what the mock import module draws from. Shape and what the build needs: `d995f05:.agents/runs/003-build-all/pool.md`.
- [seed/CLAUDE.md](seed/CLAUDE.md): clients, pods, pay bands, users per user type, budgeted positions, sources, tags, job templates, half-finished jobs. JSON, not tied to table names.

Rules: no real person in any file; the 25 real public CVs stay outside git (default 25); expected results are written before a product runs.

## Volumes and the owner's real CVs

**Volume runs:** `node scripts/seed-volume.ts [base URL]` uploads 210 variants to Carbon Bank (120 on the junior teller job, 60 and 30 on two more) and 130 to Silico; `--set quarter` uploads Silico's 1,000 into one run and times the site meanwhile (step P4). The sets are made by `generate.mjs --only-variants --variants 1000`; per set a `manifest.json` says which files are byte copies, bad or the same person twice, so the run's skipped and failed numbers can be added up before it starts. Run it on a freshly reset stack.

**The 25 real CVs (never in git, never read by an agent):**
1. Put the folder outside the repo (for example `D:/real-cvs`), PDF, Word or text files, flat.
2. `node scripts/seed-volume.ts http://localhost:8080 --folder D:/real-cvs` sends them through the product's upload (add `--client carbon` or `--client silico` for one client; the default is both).
3. Nothing is copied into the repo: the script reads the files and sends them, and prints counts only, never a file name.
