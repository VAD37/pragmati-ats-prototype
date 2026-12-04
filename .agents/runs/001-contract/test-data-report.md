# Report: test data designer, round 001

Speed mode, plan and build in one step. No outside questions asked.

## Check results

Checks are in `.agents/checks/test-data.md` (brought up to date first). Run by hand:

```
node fixtures/cvs/generate.mjs        -> files: 100, pairs: 60, bands per client 7/8/7/8
node fixtures/cvs/verify.mjs          -> checked 97 files; pages 0, quote 0, planted 0, inject 0, hash 0 (misses)
node fixtures/cvs/check-determinism.mjs -> compared 126 files, 0 differ (byte-equal)
node fixtures/cvs/generate.mjs --variants 1000 -> 1000 files, 20 planned bad, 1000 distinct emails
```

| # | Check | Result |
|---|---|---|
| 1 | Every must step has normal and failure scenario per client | pass: 23 steps x 4 = 92 scenarios in `fixtures/scenarios.md` (P2 failure scenarios are client-specific) |
| 2 | Each scenario has data, steps, written expected result | pass |
| 3 | Generator gives the same files twice | pass, byte-equal (PDF dates fixed, Word zip dates fixed, no folder entries) |
| 4 | 100 CVs and manifest with the required fields | pass |
| 5 | Every brief item present | pass, counts below |
| 6 | Pages and fact pages match the file | pass, 0 mismatches (Word files: pages estimated, marked `pages_exact: false`) |
| 7 | Every quote is in the file text, on its page | pass, 0 misses (the image-only page is OCR only, marked `ocr`) |
| 8 | 1,000 variants switch | pass |
| 9 | Volume sets | partly: 100 generated in 3 batches (A 40, B 35, Referral 25). The 25 real CVs and the 125 total come in a later round |
| 10 | 60 expected pairs, all bands both clients | pass: per client strong 7, good 8, partial 7, low 8 |
| 11 | 3 hidden-instruction CVs in the 60 | pass (cb-029, si-004, si-015) |
| 12 | Seed reads like a person's work | not measured (no cold reader yet) |
| 13 | No real person | pass by construction: made-up names, `.example` emails. Phones and ID numbers are only shape-real; nobody has checked that no number is assigned to a real person |
| 14 | Real CVs never in git | pass: none present |
| 15 | 30 data-room cases as scenarios | parked (default 31) |

## Checks I shifted

Also for `decisions.md`.

- Old check 5 (volume sets: 26, 125, 1,000) became checks 8 and 9, because `DONE.md` step P4 and default 18 fix the sets: 100 generated, 25 real later, 1,000 variants.
- Old check 8 (30 data-room AI cases loaded as scenarios) became check 15, parked, because `DONE.md` default 31 makes the data-room AI numbers and score ranges reference only.
- Old check 4 lost "a 2 to 8 MB file". One 1.6 MB file with a photo stays. The brief does not ask for 2 to 8 MB and git size matters.
- New checks 3, 6, 7, 10, 11: reproducibility, page truth, quote truth, expected pairs, hidden-instruction pairs.

## What changed

Only under `fixtures/` and the two `.agents` files named in the brief.

- `fixtures/cvs/`: generator (`generate.mjs`, `lib/`), `verify.mjs`, `check-determinism.mjs`, `manifest.json`, `files/` (100 files, 5.1 MB), `.gitignore` (node_modules and variants).
- `fixtures/jobs/`: 12 job texts (txt 2, md 2, PDF 6, Word 2) and `jobs.json` with confirmed criteria and non-criteria.
- `fixtures/expected/`: `pairs.json`, `pairs.md`.
- `fixtures/seed/`: 9 JSON files.
- `fixtures/scenarios.md`: 92 scenarios.
- `fixtures/CLAUDE.md` and an index in each folder.
- `.agents/checks/test-data.md`.

Counts against the brief's CV list (from `manifest.json`):

| Item | Count |
|---|---|
| Files | 100 (bank 50, Silico 50) |
| Bank roles | teller 10, branch manager 7, risk 10, operations 10, executive band 6, compliance 5 |
| Silico roles | backend 12, frontend 8, QA 6, DevOps 7, data 7, architect 9 |
| One page, English (PDF) / Vietnamese (PDF) | 16 / 6 |
| Bilingual, 4 to 9 pages | 15 (23 bilingual in all) |
| Two-column layout | 10 |
| Word files | 8 |
| Image-only page | 1 (`cb-020`, page 2) |
| Large file with a photo | 1 (`si-014`, 1.6 MB) |
| Long senior CV, deciding fact on page 3 or later | 2 (`cb-040` 8 pages, fact on 3 and 7; `si-042` 7 pages, fact on 3 and 6) |
| Planted details | name 75 (+37 ASCII forms), phone 167, email 97, ID number 28, profile link 78, employer 272, plus address, date of birth, pay 43, referee 49 |
| Same file twice | 1 (`cb-048` is a byte copy of `cb-012`) |
| Same person, two files, two sources | 2 (`cb-005`/`cb-047` same phone; `si-009`/`si-049` same email) |
| Hidden instruction | 3 (white text, small-print footer in Vietnamese, inside the interests section) |
| Bad files | 3 (empty `cb-049`, HTML named .pdf `cb-050`, cut-off PDF `si-050`) |
| Variants switch | `--variants 1000`, 35 MB, ignored by git |
| Pages 1 / 2 / 3 / 4 to 6 / 7 to 9 | 28 / 29 / 19 / 16 / 5 (Word counts estimated) |
| Language vi / en / bilingual | 33 / 41 / 23 (3 bad files have none) |

Total size of `fixtures/` without node_modules and variants: 6.3 MB. With the variants: about 41 MB (not committed).

Formats skipped: none. The image-only page is a drawn JPEG at 150 dpi with noise and a slight tilt, not a real scan.

## Decisions I made

Also for `decisions.md`.

- Expected years follow `.agents/docs/ai/ai-contract.md` section 3.4: Y is the sum of role months to 2026-12; met at or above the level, partly when 0 < Y < level. The earlier "half of the level" idea was dropped. Language: partly when below the level. Undo: edit `lib/expected.mjs`.
- Nice-to-have rule: met count at least half of the nice-to-haves (same as `ceil(0.5 x n)` in the contract). A job with none is strong.
- Facts use my own tag ids (`go`, `credit_risk`), one per phrase. The AI contract has its own tag list (`evals/spike/tags.json`). Expected verdicts match by kind and tag only. Undo: add a map file.
- One CV per file, one person per CV except the 2 twins. Same person on two jobs happens in the 60 pairs only when the quota pass reuses a person.
- Batches cover the 100 generated files across both clients (A 40, B 35, Referral 25). A client run uses its own files from each batch. The 125 count needs the 25 real CVs.
- Rules the criteria do not state are marked "assumption" in `scenarios.md`: no tying a job to a frozen or filled position (S1-F-CB), no confirm with zero must-haves (S1-F-SI).
- `seed/users.json` uses the data-room persona names for the first users (Khanh Bui, Thao Vu, Hoang Le, Mai Truong, Jason Dang). They are course characters, not real people. Others are made up.
- Pay lines are in job texts and CVs on purpose, to test that pay never reaches the AI.
- Did not read `.agents/docs/architecture/tables.md` for seed shape: the seed is JSON, not tied to tables, as the brief says.

## Pushback

None that blocks a check.

## Needs from other roles

- AI owner: tell me whether the tag ids in `cvs/lib/data.mjs` may be used as the Carbon Bank and Silico tag lists, or send the map to `evals/spike/tags.json` ids. It affects how the product matches facts to the expected verdicts (checks 10 and 11), not the files.
- Architecture: the seed names (`ten_carbon_bank`, pay band ids, pod ids, position ids) are fixed in `fixtures/seed/`. Map them to tables rather than renaming, so scenarios stay true.
- Product: the 25 real CVs (default 25) need a list with links, outside git, before the 125-file load can run.

## For the owner's inbox

- No questions. Default taken: phones and ID numbers are shaped like real ones but nobody checked them against assigned numbers; they sit in a made-up set. If that is a worry, the generator can switch to an obviously fake prefix with one edit in `lib/model.mjs`.
