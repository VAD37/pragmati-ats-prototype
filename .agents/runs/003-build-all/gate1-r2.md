# Gate 1 r2 (drift checker)

## Step 1, the old fails
Commit checked: d733017 (= origin/main). Checked by grep and file reads; no stack run.

| Old fail | Now | |
|---|---|---|
| HCM refused instead of asked | app/core/ops/jobs.py:125-132 runs the module check first; required reference refused only `not answered`. app/modules/hcm/__init__.py:72-73 returns the `position_none` question. | closed |
| LinkedIn capped at 25 | app/modules/linkedin/__init__.py:20 `"pick": "all_waiting"`, no cap; decisions.md:169 | closed |
| Module words and module-code branch in web core | grep hcm/linkedin/mock_import/pod_wall in web/src/i18n/modules.en.ts, ModulesPage.tsx, upload/ImportPanel.tsx: 0 hits (only generic `last.*` codes remain) | closed |
| Unlogged limits | decisions.md:167 (guest gate 60/min, 20 wrong, cookie 24 h), :168 (Settings ranges, idle 15/30), :169 (library defaults, import sizes), :170 (outside waits, outbox), :173 (held back at a level), :174 (upload sizes) | closed |
| Core message names "Sample CVs" (minor) | app/core/ops/imports.py:85 still reads "Sample CVs are not installed on this server." | open (minor) |

Core rule by command:
- `node tests/checks/health.ts` row 12: `general core (client names 0, pilot words not above today): core.client-names 0; core.pilot-words.app 8 (ceiling 38); core.pilot-words.schema 0 (ceiling 36); core.pilot-words.web 14 (ceiling 30) PASS`
- row 13: `shared core share of app/: core.shared-pct 95.9 (floor 80; 411 of 10139 lines in app/modules/) PASS`
- `grep -rniE "carbon|silico|northwind" app/core app/api app/jobs db/schema.sql`: 0 hits (pass).

## Step 2, 20 claims
12 claims checked (9 Impact Statement numbers, 3 measured). Read-only; page files at the working tree.

| # | claim, file:line | source file:line | what the source says | same / differs / no source |
|---|---|---|---|---|
| 1 | Carbon Bank manual CV scan today 6 days: 00-overview.md:25; 10-prototype.md:123, :128 (SR-02) | sources/session6/flows-handout-text.md:107, :247 | stage "3. Manual CV Scan" as-is 6 days; CB-F4 "6d As-Is" | same |
| 2 | Manual CV scan target 2 days: 10-prototype.md:123, :128 (SR-02) | sources/session6/flows-handout-text.md:107, :247 | target 2 days; "(Target: 2d)" | same |
| 3 | "4 of the 22 days" (6 minus 2): 10-prototype.md:123, :130 (SR-55) | arithmetic on handout :107 and :112 | 6 − 2 = 4; 46 − 24 = 22 | same (arithmetic, labelled projected) |
| 4 | 22 days to cut: 10-prototype.md:123, :129 (SR-01) | arithmetic on handout :112 | 46 − 24 = 22. Note: week3-delivery-brief.md:26 names "19d CB" offline wait-states, a different measure, not a conflict | same |
| 5 | Time to offer today 46 days: 00-overview.md:10; 10-prototype.md:123 (SR-01) | handout :9, :17, :101, :112; data room 0.1:107, 2.2 directory:31, 3.2:106, 4.2:74 | 46 days in every cited place | same |
| 6 | Time to offer target 24 days: 00-overview.md:10; 10-prototype.md:123 (SR-01) | handout :112; brief :26 "<= 24 days"; data room 0.1:107, 3.2:106 "<=24" | 24 (stated as target, some places "<= 24") | same |
| 7 | Carbon Bank screening "2 outside tools to 0": 10-prototype.md:127 (SR-09) | sources/session6/flows-handout-text.md:250 | CB-F4 context switches: "Pragmati AI Beta (Frozen/Bypassed) -> Local PDF Viewer + Excel Shortlist Tab": 2 tools outside the product; "to 0" is the design, not a source figure (SR-09 says so) | same |
| 8 | Silico bulk ingest and screening today 11.5 hours a batch: 10-prototype.md:132, :137 (SR-04) | sources/session6/flows-handout-text.md:120, :441, :454 | stage "3. Bulk Ingest & AI Scan" 11.5 h; SI-F4 "11.5h As-Is"; "11.5 working hrs consumed" (the handout says per stage of the 40-hour JD-to-shortlist, not literally "a batch") | same |
| 9 | Silico bulk ingest target 1.25 hours: 10-prototype.md:132, :137 (SR-04) | sources/session6/flows-handout-text.md:120, :441, :60 "11.5h -> 1.25h" | target 1.25 h | same |
| 10 | Cost per evaluation $0.000788: 00-overview.md:17 (SR-19, 90-source.md:42) | evals/ledger.jsonl, run "pilot-003" (10 of 21 rows) | 10 rows, 10 distinct calls (one CV-job pair each); sum cost_usd 0.0078750 / 10 = 0.0007875, rounds to 0.000788 | same |
| 11 | Shared core share 95.8% (411 of 9,844 lines in modules): 00-overview.md:25; 10-prototype.md:193 (SR-45, measured at efead90) | `node tests/checks/health.ts` row 13, today's tree | "core.shared-pct 95.9 (floor 80; 411 of 10139 lines in app/modules/) PASS". 411/9,844 = 95.8% was right at efead90; the app has grown since, so the page is one version behind | differs (95.9%, 411 of 10,139 now) |
| 12 | Story: 14 of 23 must steps pass for both clients (Carbon Bank 18, Silico 15): 00-overview.md:18; 10-prototype.md:215 (SR-44) | .agents/runs/003-build-all/gate4.md:19, :81, :83 | "14 of 23 pass for both"; failing union 9 steps, 23 − 9 = 14; Carbon Bank 18 of 23, Silico 15 of 23 (at efead90, own stack, live half not run) | same |

Result: 11 same, 1 differs (claim 11, shared core share now 95.9%, 411 of 10,139), 0 no source.

## Step 3, new and visible
not run
