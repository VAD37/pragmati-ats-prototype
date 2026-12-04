# Working checks: Test data designer

Guidelines drafted by agents. They are not rules and they are expected to shift. This role rewrites them when the goals, the project or the data room change (`../GUIDE.md`, section 3).

Last reviewed: round 0, at setup. Not yet tested against the real work.

## Checks

| # | Check | How it is measured | From |
|---|---|---|---|
| 1 | Every criterion has at least one normal scenario and one failure scenario, for each client it applies to | Count criteria missing either. Target 0 | general |
| 2 | Every scenario has a written expected result | Count scenarios with none. Target 0 | general |
| 3 | Any scenario loads into a clean database with one command and gives the same result twice | Load twice, compare | general |
| 4 | The CV set covers every format on the list below | Count formats with no file. Target 0 | data room 3.2, owner |
| 5 | Volume sets exist: 26 CVs, 125 CVs in three batches from three sources, and 1,000 CVs made as variants | Files present and loadable. The old limit was 25 | owner, 4 Dec. `DONE.md` steps 2 and P4 |
| 6 | Duplicate sets exist: the same file twice, the same person in a different file, the same person on two jobs. Each has an expected result | Files and expected results present | owner |
| 7 | The real CVs are only ones their authors posted in public. Each is listed with its link, and the files stay outside git. Generated CVs hold no real person | The list has a link per real CV. A scan of the repo finds none of the real files | owner, 4 Dec. `DONE.md` section 5, line 25 |
| 8 | All 30 data-room AI test cases are loaded as scenarios with their expected score ranges | Count loaded. Target 30 | data-room sandbox, AI kit |
| 9 | The seed database, test cases and seed workflows follow the shape of the data-room sandbox and read like a real person's work: real job titles, dated history, half-finished states, mixed quality | A cold reader picks 10 rows and counts the ones that look machine-made. Target 0 | owner, 4 Dec |

**CV formats for check 4:** one page in English, one page in Vietnamese, bilingual 4 to 9 pages, a 2 to 8 MB file, a two-column designer layout, a scanned image with no text layer, a Word file, a wrong file type, a corrupt file, an empty file.

## Watch for

- Only clean, easy data.
- Every CV built from one template, so the parser is never tested.
- Random data with no fixed seed, so results change between runs.
- Expected results written after seeing what the product did.
