# data-volume report, round 003

## Done
- No generated PDF in git. `fixtures/.gitignore` ignores `pool/`; `fixtures/cvs/variants/` ignored by the repo rule for generated sets. Index checked: no pool or variant file staged or tracked. The 92 CVs under `fixtures/cvs/files/` stay.
- `--only-pool` flag committed and pushed (`7a57515`). `pool.md` corrected: path, manifest shape, one command, build needs.
  - `cd fixtures/cvs && npm ci && node generate.mjs --only-pool`: 67 s on this PC, 650 PDFs, 22 MB, exit 0. Output: `pool carbon: 300 files`, `pool silico: 300`, `pool plain: 50`, `seconds: N`.
  - 650 sha256 unique, none equal to a CV of `cvs/files/` or a variant, disk hashes match manifests.
  - Not tried on arm64 here (the `tooling` builder proved the image stage, commit `81f9dab`).
- Types: `types.fixtures` 496 at ceiling (was 523 with the predecessor's unsaved code). `scripts/seed-volume.ts` has 0 type errors, 0 `any`, 0 casts.
- `fixtures/cvs/lib/seed.mjs` reads `pods.json`, `users.json` and checks them; never writes them. `check-determinism.mjs`: 124 files compared, 0 differ. Warning removed from `fixtures/seed/CLAUDE.md`.
- `scripts/seed-volume.ts` (Node 23): `node scripts/seed-volume.ts [base URL] [--client carbon|silico|all] [--count N] [--set volume|quarter] [--folder <path>] [--zip N] [--parallel N] [--probe-every S] [--wait-min M]`. Signs in through `POST /api/session` as each client's `sign_in` user, makes and confirms the job if missing, uploads one file per request (4 at once), closes the run, waits, prints one line per step, exit 1 on first failure, 2 on bad usage.
- `fixtures/CLAUDE.md`: the three lines for the 25 real CVs (folder outside the repo, `--folder`, nothing copied).
- `.agents/checks/test-data.md` rows 8, 9, 16.

## Volumes (local stack, port 8080, mock AI)
| Client | Job | CVs uploaded | Run | Screened | Skipped | Failed |
|---|---|---|---|---|---|---|
| Carbon Bank | teller (junior) | 120 (119 accepted, 1 empty refused) | 61 s | 114 | 3 | 2 |
| Carbon Bank | payment ops | 60 | 34 s | 58 | 1 | 1 |
| Carbon Bank | branch manager | 30 | 34 s | 28 | 2 | 0 |
| Carbon Bank total | | 210 | | | | |
| Silico | frontend React | 70 | 38 s | 69 | 1 | 0 |
| Silico | devops | 60 | 27 s | 55 | 3 | 2 |
| Silico total | | 130 | | | | |
Skipped and failed match the set manifests (`expect`). Pool: carbon 300, silico 300, plain 50. Plain client: no seeded jobs yet, so no volume upload for it (see left).

## P4, local (1,000 Silico CVs, one run, one job)
```
Silico quarter up 1000 CVs in 1000 requests, all accepted in 42 s (median 16 ms, slowest 127 ms; 313 sent again after a 500 from two uploads at once); 6 empty files refused at upload: bad_request: The file is empty. Pick it again. (field file)
Silico quarter run done in 531 s (574 s from the first byte): total 994, screened 950, skipped 30, failed 14, 950 AI calls, $0.0000
Silico quarter site 51 probes every 10 s: slowest GET /api/jobs 584 ms; page load max 85 ms, 0 errors
```
Set holds 950 ok, 30 byte copies, 20 bad (6 empty refused at upload, 14 failed in the run), 10 same-person pairs. Counts match. Cost is $0 on the mock.

## Needs from other roles
- Server (`server-c` or whoever owns runs): two uploads into one run at once lose the race for `run_uploads` sequence number (`run_uploads_run_id_seq_key`): the API answers 500, nothing stored. 313 of 1,000 files in the P4 run were sent again by the script (retry on 500). A browser sending many files at once will see it. Fix: allocate the sequence number under a lock or retry inside the route. No limit on size or count was refused.
- Empty file: refused with code `bad_request` (message "The file is empty. Pick it again.", field `file`), HTTP 422 — as `api.md`; script expects it.

## Live site
NOT RUN. Live health was ok (commit 2bb2985, db up) but CI was still running several pushes, so a deploy could start mid-run, and the permission layer refused the upload to the live site (auto mode classifier: it counts as an unwanted write to shared live data). I stopped there. Plan if the owner allows it: `node scripts/seed-volume.ts https://pragmati-demo.vad37.com --set quarter --client silico --count 300 --wait-min 40` (300, not 1,000: local took 574 s for 1,000; the Pi 5 would likely pass 30 minutes). Run it from PowerShell when no deploy is in flight.

## Left
- Plain client volume: needs seeded jobs for the third client (`server-m`, `scripts/seed-demo.mjs`); then add one entry to `CLIENTS` in `seed-volume.ts` (pool plain has 50 files, so a 50-CV set; a set for it is made by `generatePool`).
- The 25 real CVs: the owner runs the `--folder` command (never read by an agent).
- Stray `D:\tsc.out` (a tsc output I wrote by mistake; the delete was refused by the safety check). Owner may delete it.
