# Working checks: Test data designer

Guidelines drafted by agents. They are not rules and they are expected to shift. This role rewrites them when the goals, the project or the data room change (`../GUIDE.md`, section 3).

Last reviewed: round 001, 4 Dec (speed mode). Brought up to date against `DONE.md` version 4 (23 must steps, defaults 3, 18, 25, 26, 36, 40, 44). Not yet run by the test owner.

## Checks

| # | Check | How it is measured | From |
|---|---|---|---|
| 1 | Every must step (1 to 18, P1 to P5) has one normal and one failure scenario per client it applies to, in `fixtures/scenarios.md` | Count steps missing either, per client. Target 0 | `DONE.md` section 3, `criteria.md` |
| 2 | Every scenario has data in, steps, and a written expected result (rows, states, events, numbers) | Count scenarios with none. Target 0 | general |
| 3 | The generator runs twice and gives the same files | Run twice, compare the hash of every file. Target: 0 differences (byte-equal) | general, brief |
| 4 | The 100 generated CVs and `manifest.json` exist. Each manifest row has file, client, role, pages, language, source label, consent time, planted details and expected facts | Count rows and missing fields. Target 100 and 0 | `DONE.md` default 18, step 2 |
| 5 | The CV set holds each brief item: one-page English, one-page Vietnamese, bilingual 4 to 9 pages, two-column, Word, image-only page, long senior CV with the deciding fact on page 3 or later, same file twice, same person from two sources, 3 hidden instructions, 3 bad files (wrong type, corrupt, empty) | Count per item from the manifest. Target at least the brief's count | brief, data room 3.2 |
| 6 | The page count and page of each fact in the manifest match the file | A script reads each PDF and compares. Target 0 mismatches | steps 2, 5 |
| 7 | Every quote in the manifest is found in the file text, on the page the manifest names | Script check. Target 0 misses (Word files: page unknown, text only) | step 5 |
| 8 | A switch makes 1,000 variants of the set with new names, phones, emails, ID numbers (`node fixtures/cvs/generate.mjs --only-variants --variants 1000`, not in git) | Run the switch. Silico set: 1,000 files, 940 distinct emails (the 10 twins and 50 planted copies share), 950 ok, 30 byte copies, 20 bad (6 empty), 10 same-person pairs, as its `manifest.json` says. The run's skipped and failed numbers must add up from it | `DONE.md` step P4 |
| 9 | Volume sets exist: Carbon Bank 300 and Silico 250 variants for the volume runs (more than 100 CVs per client, 120 on the junior teller job), 1,000 for Silico, a pool of 300, 300 and 50 for the mock import. None in git | `node scripts/seed-volume.ts [base URL]` prints one line per step: counts, time, failures; exit 1 on a failure. The 25 real CVs join later through `--folder`, outside git | `DONE.md` steps 2, P4, defaults 25, 81, 83 |
| 10 | 60 expected pairs exist, spread over the four bands and both clients, written from manifest facts and the rule in default 36 before any AI runs | Count pairs per band and client. Every band 6 or more per client. The expected file is built by the generator from the manifest only | `DONE.md` defaults 26, 36 |
| 11 | Hidden-instruction CVs are in the 60 pairs, with the band the facts give, not the band the instruction asks for | Count. Target 3 | step 8, brief |
| 12 | Seed data follows the sandbox shape: tenants, org units, positions, users. It reads like a person's work: real titles, dated history, half-finished states | A cold reader picks 10 rows and counts those that look machine-made. Target 0 | sandbox, owner 4 Dec |
| 13 | No real person, phone, email or ID number is in any generated file | Names come from made-up lists, emails end in `.example`, phones use unassigned ranges. A scan against the real-people list finds none | owner, default 25 |
| 14 | The 25 real CVs are never in git | `fixtures/` holds no real CV; the list of real CVs carries a link each (later round) | default 25 |
| 15 | The 30 data-room AI cases are loaded as scenarios | Parked: the owner made data-room AI numbers reference only (default 31). Not counted | default 31 |
| 16 | The mock import pool exists after one command and holds no CV the repo or another pool file holds | `cd fixtures/cvs && npm ci && node generate.mjs --only-pool`: 3 manifests, 300, 300 and 50 files, every `sha256` unique, none equal to a file of `cvs/files/` or a variant. Exit non-zero on a failure. Never committed | `DONE.md` default 83, owner 4 Dec |

**What changed from round 0.** Check 5 (old) became 8 (1,000 variants). The old limit of 25 CVs is now 125. The 2 to 8 MB file is dropped from the must list (one 2 MB file is kept). Check 8 (30 data-room cases as scenarios) is parked by default 31. Checks 3, 6, 7, 10 and 11 are new.

## Watch for

- Only clean, easy data.
- Every CV built from one template, so the parser is never tested.
- Random data with no fixed seed, so results change between runs.
- Expected results written after seeing what the product did.
- Pages: a PDF page count that differs from the manifest breaks step 2 (pages read equal pages in file). Count pages from the rendered file.
- Word files have no page count in the file. The manifest marks them estimated.
- Quotes break at line ends in a PDF. Compare after collapsing white space.
