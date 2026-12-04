# fixtures/cvs/ index

The CV generator and its output.

- `generate.mjs`: one command makes everything in `fixtures/` (CVs, manifest, jobs, expected, seed, scenarios). Options: `--root <dir>`, `--variants <n>`.
- `verify.mjs`: opens every file and checks page count, each quote on its page, each planted detail and each hidden instruction against the manifest.
- `check-determinism.mjs`: runs the generator into a scratch folder and compares every file with the output in git.
- `manifest.json`: one row per file. Fields: `id`, `file`, `client`, `role`, `role_title`, `person_id`, `format` (pdf, docx, bad), `layout`, `pages`, `pages_exact` (false for Word), `language` (vi, en, bilingual), `quality`, `source`, `batch` (1 = Job board A, 2 = Job board B, 3 = Referral), `consent_time`, `domain_years`, `pay_band`, `fenced_pod`, `flags`, `planted` (kind, value, pages), `hidden_instruction`, `facts` (what the CV states, with quote and page), `duplicate_of`, `same_person_as`, `bad_kind`, `sha256`.
- `files/bank/`, `files/silico/`: the 100 generated files (bad files included). Made by the generator; do not edit by hand.
- `variants/`: the 1,000 variants for step P4. Ignored by git. Made with `--variants 1000`. Holds its own `manifest.json`.
- `lib/`: generator code (see `lib/CLAUDE.md`). `node_modules/`: ignored by git; `npm install` first.

**Fact kinds in the manifest.** skill, certificate (status full or partial), years (value = whole years, exact = years as the AI contract counts them), language (value 1 basic, 2 working, 3 fluent), field. A fact with `late: true` sits on page 3 or later. A fact with `ocr: true` sits on the image-only page and has no text layer.

**Ids.** `cb-NNN` are Carbon Bank files, `si-NNN` Silico files. `cb-047` and `si-049` are the same person as `cb-005` and `si-009` in another file. `cb-048` is a byte copy of `cb-012`. `cb-049`, `cb-050`, `si-050` are bad files.

Fixed seed: 20261204 (`lib/util.mjs`). Output is byte-equal on a second run (PDF dates are fixed, Word files use fixed zip dates).
