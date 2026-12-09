# fixtures/cvs/ index

The CV generator and its output.

- `generate.mjs`: one command makes everything in `fixtures/` (CVs, manifest, jobs, expected, seed, scenarios). Options: `--root <dir>`, `--only-variants --variants <n> [--variants-bank <n>]`, `--only-pool`. It reads `seed/pods.json` and `seed/users.json` (kept by hand) and never writes them.
- `verify.mjs`: opens every file and checks page count, each quote on its page, each planted detail and each hidden instruction against the manifest.
- `check-determinism.mjs`: runs the generator into a scratch folder and compares every file with the output in git.
- `manifest.json`: one row per file. Fields: `id`, `file`, `client`, `role`, `role_title`, `person_id`, `format` (pdf, docx, bad), `layout`, `pages`, `pages_exact` (false for Word), `language` (vi, en, bilingual), `quality`, `source`, `batch` (1 = Job board A, 2 = Job board B, 3 = Referral), `consent_time`, `domain_years`, `pay_band`, `fenced_pod`, `flags`, `planted` (kind, value, pages), `hidden_instruction`, `facts` (what the CV states, with quote and page), `duplicate_of`, `same_person_as`, `bad_kind`, `sha256`.
- `files/bank/`, `files/silico/`: the 100 generated files (bad files included). Made by the generator; do not edit by hand.
- `variants/`: ignored by git, made on demand (`node generate.mjs --only-variants --variants 1000`, about 100 s). Four folders, each with its own `manifest.json`: `silico` (1,000: step P4), `silicovol` (250) and `bank` (300) for the volume runs of `scripts/seed-volume.ts`. Every variant is another person (name, email, phones, address, ID number, links, employers drawn again, earlier jobs moved 0 to 8 months, 0 to 2 skills dropped); one page, about 31 KB. Planted in known counts (rule: every 50th is a bad file, every 50th and 100th a byte copy of an earlier file of the same role, every 100th a second file of the same person): of 1,000, 950 ok, 30 `skipped_duplicate`, 20 `failed` (6 of them empty files, which the product turns away at upload with 422), 10 pairs of one person. Bank 300: 285, 9, 6, 3 pairs. Silico volume 250: 237, 8, 5, 3 pairs. Followed the same way as the pool: not committed, because the 100 files in `files/` are the only CVs the tests need in git.
- `../pool/<carbon|silico|plain>/`: ignored by git, made by `node generate.mjs --only-pool` (300, 300 and 50 clean PDFs with plausible file names and a `manifest.json` of id, file, sha256, role). What the mock import module draws from. See `d995f05:.agents/runs/003-build-all/pool.md`.
- `lib/`: generator code (see `lib/CLAUDE.md`). `node_modules/`: ignored by git; `npm install` first.

**Fact kinds in the manifest.** skill, certificate (status full or partial), years (value = whole years, exact = years as the AI contract counts them), language (value 1 basic, 2 working, 3 fluent), field. A fact with `late: true` sits on page 3 or later. A fact with `ocr: true` sits on the image-only page and has no text layer.

**Ids.** `cb-NNN` are Carbon Bank files, `si-NNN` Silico files. `cb-047` and `si-049` are the same person as `cb-005` and `si-009` in another file. `cb-048` is a byte copy of `cb-012`. `cb-049`, `cb-050`, `si-050` are bad files.

Fixed seed: 20261204 (`lib/util.mjs`). Output is byte-equal on a second run (PDF dates are fixed, Word files use fixed zip dates).
