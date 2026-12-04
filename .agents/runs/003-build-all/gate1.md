# Gate 1 on round 003 (c3a0507..ed2cf33)

Cold read: diff, case-brief, DONE.md, platform-core.md, docs/ (main tree, incl. uncommitted guide.md), decisions.md. Paths below are at ed2cf33. Result: P = pass, F = fail.

## Check 5: platform core (read first)

Share: `app/` python 10,933 lines; `app/modules/` 403 (3.7%); core 96.3%. `web/src` outside `fake/`: 0 module lines. Seed SQL 1,216 lines (client rows, allowed).

| Item | Where | Trace | |
|---|---|---|---|
| Client name, code or pilot rule in `db/schema.sql` | whole file (grep carbon, silico, bank, branch, pod, executive, pilot) | platform-core.md | P (0 hits) |
| Client branch in `app/` outside modules | whole tree; only comments and edge mocks hit | platform-core.md | P (0 branches) |
| Comment names a client module | app/core/module_api.py:36-37 ("hcm" as the example); app/core/ops/__init__.py:6 ("the bank module") | platform-core.md | P (comments) |
| Mock outside source keyed `linkedin`/`sample` | app/mocks/sources.py:10,30 | edge system, allowed | P |
| Module word in a core message | app/core/ops/imports.py:84 ("Sample CVs are not installed...") | platform-core.md | F (minor) |
| Core listener names one module | app/jobs/outbox.py:3,26 (`MODULE = "mock_notify"`); db/schema.sql:1830-1842 `outbox_module_on` | listeners are client-side by design | P (note: returns true on any error and when the table is missing, db/schema.sql:1835-1840) |
| Core measures named for pilot handout lines | app/core/ops/numbers.py:16-30, 119-128 (`redaction_seconds`, `packet_seconds`, `link_answer_seconds`); the lines themselves sit in app/modules/*/numbers.py | owner: "anything fancy is module build around it" | P (note) |
| Core reads one `ui` setting, no module | app/core/modules.py:178-196 | DONE 85 | P |
| Settings keys general (`connectors`, `job_ref`, `unit_kinds`, `reviewer_roles`, `ui`, `brand`, `next_stage_label`) | db/seed/030_settings.sql; app/core/ops/settings.py:22-37 | DONE 70 | P |
| `web/src` branches on `client.code` or a client name | none outside `web/src/fake/` (fake/modules.ts:36,109 is out of scope) | DONE 70 | P |
| Web core dictionary holds module names and descriptions by code (hcm, light_screen, linkedin, mock_import, mock_notify, pod_wall, client_review, placed_person) and `hcm.*` keys | web/src/i18n/modules.en.ts:17-32,37-40; modules.vi.ts:18-33,37-40 | modules should carry their own words (modules_ops.py serves TITLE and DESCRIPTION) | F |
| Modules page prefers the dictionary over the server's words and strips a `<client>_` prefix from the code | web/src/screens/modules/ModulesPage.tsx:10-16 | same | F |
| Import panel branches on module code `mock_import` | web/src/screens/upload/ImportPanel.tsx:45 | platform-core.md | F |
| Popup keyed `hcm.*` in core screens (text itself generic, question comes from the server) | web/src/screens/NewJob.tsx:391-413; web/src/screens/job/CriteriaReview.tsx:160-181 | DONE 86 | P (rename keys) |
| Comments naming a bank | web/src/api/types.ts:69,74; web/src/ui/brand.tsx:77 | none | P (comments) |
| Bell and "Recent" built only for a client with `mock_notify`; the plain client gets none | app/jobs/outbox.py:46-60; db/schema.sql:1830 | DONE 73 says a core listener; DONE 84 says core alone | F (minor, ui-b/server-b) |
| `silico_pod_wall` and `silico_client_review` run no code; wall and review are core for every client | app/modules/silico_pod_wall/__init__.py; app/modules/silico_client_review/__init__.py | DONE 83 | P for core purity; see check 1 |

## Check 1: every visible thing traces

| Item | Where | Trace | |
|---|---|---|---|
| Modules page, per-client list, "last did" | web/src/screens/modules/ModulesPage.tsx; app/core/ops/modules_ops.py | DONE 83; features.md "Each demo should have multiple module" | P |
| Carbon modules: hcm, light_screen, linkedin, mock_import, mock_notify | db/seed/075_modules.sql:8-13 | features.md Demo/technical lines; DONE 83 | P |
| Silico modules: pod_wall, client_review, placed_person | db/seed/075_modules.sql:14-16 | features.md "Silico: several module"; DONE 83 | P |
| Module "Bank figures" and "Hub figures" shown on the Modules page | db/seed/075_modules.sql:10,17; app/modules/carbon_numbers/__init__.py; silico_numbers/__init__.py | numbers panel is P3; no owner line makes the lines a module | F (low) |
| Two Silico modules with no behaviour, shown with "Last did" lines taken from core events | app/modules/silico_pod_wall/__init__.py; silico_client_review/__init__.py:13-16 | owner: modules "showcase their unique workflow" | F (low, server-m) |
| Each module's description | app/modules/*/__init__.py DESCRIPTION; modules.en.ts:17-32 | owner words for mock_notify, hcm, light screens, linkedin, sample import | P |
| Numbers page: lines, labels, source on each figure | app/modules/*_numbers/numbers.py; web/src/screens/admin/pages.tsx:156-229 | DONE P3, default 16; handout and deck lines cited per figure | P |
| Projection never reads as measured | app/core/ops/numbers.py:146-158; pages.tsx:158-161 (label by column) | DONE default 16 | P |
| Targets come from handout, deck, owner or DONE | numbers.py of both modules (each line carries `source`); CB-F3 target "Not stated in the handout" | DONE section 2 table | P |
| CB-F3 "today 3 days" is the middle of "2 to 4" | app/modules/carbon_numbers/numbers.py:58 | handout "2 to 4 days" (text kept) | P (note) |
| Plain third client on the sign-in page, no module | db/seed/070_third_client.sql; fixtures/seed/third_client.json; tests/api/plain-client.mjs | DONE 84; features.md "Demo" | P |
| LinkedIn module: waiting count, one-click import | app/modules/linkedin/__init__.py; app/core/ops/imports.py; ImportPanel.tsx | owner lines 29-30 (4 Dec evening); DONE 82, 88 | P |
| Sample CVs module: one click, about 1 in 10 repeat | app/modules/mock_import/__init__.py:19-22 | owner "10% repeat hit rate"; DONE 83 | P |
| Import panel beside the upload area | web/src/screens/Upload.tsx; upload/ImportPanel.tsx | DONE 88 | P |
| Upload page: no source picker, no consent field | web/src/screens/Upload.tsx (no source or consent input) | owner line 31, 33; DONE 88 | P |
| Per-source consent default in Settings | app/core/ops/settings.py:427-432; admin.en.ts `src.consent` | DONE 88 | P |
| Reviewer link page: password, shortlist at the level, yes/hold/no with comment | web/src/screens/guest/Guest.tsx; share.en.ts `g.*` | DONE steps 14, 15 | P |
| Wrong password, ended, taken back messages | app/api/guest.py:42-48; share.en.ts `g.refused.*` | DONE step 15 | P |
| Link page, Links list, Shortlists page, Needs you | web/src/screens/share/* | DONE steps 13, 16; default 91 | P |
| Before and after identity view | web/src/screens/share/BeforeAfter.tsx | DONE step 12 ("Must see") | P |
| Send dialog filled from the unit's route; steps and "together" | SendDialog.tsx; admin.en.ts `unit.route*` | DONE 67 | P |
| Messages sent: link, password | app/api/share.py | DONE step 13 | P |
| Messages sent: "opened" and "all answered" notices | app/jobs/outbox.py:84-104 | owner mock notification module; DONE 8 | P |
| Erase dialog, receipts page, "by {name}" | web/src/screens/admin/Erase.tsx; admin/pages.tsx; admin.en.ts `erase.*`, `rcp.*` | DONE step 17, 68 | P |
| Operations page: runs, files waiting, AI calls, cost, errors, memory, parts | pages.tsx; app/api/admin.py:229 | DONE P2, default 29 | P |
| Settings: units, managers, review route, people, reviewers, sources, tags, templates, words | web/src/screens/settings/*; admin.en.ts | DONE 62, 63, 67 | P |
| Settings: "Numbers and limits" edits idle minutes and wrong tries (link hours, hide-older are traced) | admin.en.ts `rules.idle`, `rules.linkWrong`; app/core/ops/settings.py:118-124 | DONE 63 names link settings only | F (low, ui-c) |
| Settings: colour picker with contrast readout | settings/Look.tsx; admin.en.ts `brand.*` | DONE 61 sets the accent; no line asks for editing it | F (low, ui-c) |
| Link level label "Full CV" | admin.en.ts:54,57; Look.tsx:11-12; Units.tsx:13 | levels are anonymous, masked, original (db/schema.sql:604) | F (low, dead label) |
| Home page numbers, 14-day chart, by source, bands | app/api/admin.py:46-110; Home.tsx | DONE step 18; features.md | P |
| Activity log opens the whole entry | web/src/screens/Activity.tsx:171; ui/Entry.tsx | DONE 87; owner line 28 | P |
| Runs and jobs open whole entries | Runs.tsx; Jobs.tsx; Entry.tsx | DONE 87 | P |
| Held CVs against a job, fits, age filter, recently viewed | library/HeldCheck.tsx; library/Fits.tsx; app/core/ops/library.py | DONE 42, 50, 75, 76 | P |
| Bell and Recent panel | web/src/ui/Bell.tsx | DONE 73 | P |
| Quick dates (3, 7, 14 days) and one-click job from a template | ui/QuickDate.tsx; NewJob.tsx | DONE 89 | P |
| HCM popup "Continue anyway" | NewJob.tsx:391-413; modules.en.ts:37-40 | owner line 22; DONE 86 | P |
| Seeded HR positions (9 rows, one frozen, one filled, one executive) | db/seed/060_hr_positions.sql:8-15 | DONE step 1 "mock HR system" | P (mock data) |
| Light-screen look | web/src/ui/lowhw.ts; styles.css `[data-motion='off']` | owner line 26; DONE 85 | P |

## Check 2: details a user does not see, unlogged in decisions.md

Round 003 rows in decisions.md: 5 (plan, usage, evening lines, PDFs out of git, restart, server fix, server-m). None logs a server-b, server-c, ui-b, ui-c or data detail. Logged and passing: HCM grade to band, link code 10 and password 12 (DONE 23), 5 tries, 72 h, bell 15 and 200 (row 143), title 80, 14-day chart, 20-char reason.

| Item | Where | |
|---|---|---|
| Guest-open throttle 60 a minute per address; row 72 logs a different rule (20 wrong codes in 10 minutes) | app/api/guest.py:39,54-61 | F |
| Guest cookie lasts 24 hours | app/api/guest.py:99 | F |
| Guest comment up to 2,000 characters | app/core/ops/share.py:29 | F |
| Sender's link end 1 to 60 days; send to 20 people at most | app/core/ops/share.py:365; app/api/share.py:318 | F |
| Link hours setting 1 to 720 on the screen, 1 to 1,440 in SQL | app/core/ops/settings.py:118; db/schema.sql:1635 | F |
| Wrong tries 1 to 20; idle 1 to 480; hide-older 0 to 600 | app/core/ops/settings.py:120-124 | F |
| Idle sign-out 15 min Carbon, 30 Silico and plain | db/seed/030_settings.sql:8 and the Silico and Northwind rows | F |
| Lowest pay band for a template with none | app/core/ops/settings.py:567-575 | F |
| Default hide age 24 months | app/core/ops/library.py:15; settings.py:37 (comment says agent default; no row) | F |
| Held-CV run cap 5,000 | app/core/ops/library.py:16 | F |
| LinkedIn 25 a click; sample 50 most, 10 by default | app/modules/linkedin/__init__.py:20; mock_import/__init__.py:19-21 | F |
| Outside calls: message box 8 s, imports 5 s, HR system 8 s | app/api/share.py:54; app/core/ops/imports.py:20; app/core/modules.py:36 | F |
| Outbox waits 3 s per event and polls every 2 s | db/schema.sql:1819; app/jobs/outbox.py:25 | F |
| Recently viewed keeps 50; top 12 sources on home | app/core/ops/admin.py:15; app/api/admin.py:81 | F |
| Name fields 80, word lists 40, template text 20,000 | app/core/ops/settings.py:48,85; app/core/ops/jobs.py | F |
| Upload page says 95 MB a file; seeded `file_mb` is 10 | web/src/screens/Upload.tsx:11; db/seed/030_settings.sql upload_limits | F |
| Unit name 80, move or drop refused when in use | db/schema.sql unit_make, unit_edit, unit_drop | F |
| Bell 15 lines and 200 events | web/src/ui/Bell.tsx:12-13 | P |
| Link code 10, password 12, 5 tries, 72 h | app/core/ops/share.py:27; DONE 23 | P |
| HCM grade to band | app/modules/hcm/__init__.py:41-57 | P |

## Check 3: contradictions

| Item | Where | Source line | |
|---|---|---|---|
| CV not downloadable: no button, no link; file route answers 403 unless `cv_download` is on (default off, each use an event) | app/api/screening.py:392-410; web/src/screens/job/CvReader.tsx:10 | _old_feedback "CV should not be downloaded because of bank law and data law"; DONE 90 | P |
| Upload by hand by default; no source; no "when the people agreed" on upload | Upload.tsx; api.md section 5 ("Uploaded by hand") | _old_feedback 4 Dec evening lines 3 and 6; DONE 88 | P |
| HCM asks, does not refuse: a job with no position is refused ("is missing. Pick one from the list.") because the bank's `job_ref.required` is true; the module's own `position_none` question never runs | app/core/ops/jobs.py:127; db/seed/030_settings.sql:16; web/src/screens/NewJob.tsx:41,75 | features.md "no budget position -> do you still want to continue anyway"; DONE 86 | F |
| HCM down blocks job making (503) | app/core/ops/jobs.py:27-29 | DONE 86 | P (note) |
| Activity log is the whole system's log and opens the full entry | Activity.tsx:171; ui/Entry.tsx; GET /api/events/{id} | _old_feedback line 1 of evening list; DONE 87 | P |
| Log columns: Time, What happened, Who, Fields are still fixed; CV and job moved into field chips | Activity.tsx:125-130 | DONE 87 "Columns are not fixed to when, what, CV, job, who" | P (partial, note) |
| Carbon screens have no animation: one rule on `data-motion=off`, count-up respects it | web/src/styles.css; ui/motion.tsx:7; ui/lowhw.ts | owner "turn off all fancy stuff like animation"; DONE 85 | P |
| Sign-in page of a first visit animates (no saved look yet) | web/src/ui/lowhw.ts:26-33 | DONE 85 | P (note) |
| Plain third client has no module | db/seed/070_third_client.sql; fixtures/seed/modules.json | features.md "plain, generic standalone"; DONE 84 | P |
| LinkedIn takes 25 a click, the old system's failure line; owner asks for >100 CVs in one import and no cap | app/modules/linkedin/__init__.py:20; app/core/ops/imports.py:97 | _old_feedback "import >100 CV at one ... topCV, linkedln"; DONE 81, 82 | F |
| Link level `original` never offered; guest original route 403 | db/schema.sql:1606-1609; api.md section 6 | DONE 24 | P |
| Bank manager sees masked (ID number, phone, pay hidden); Silico anonymous | db/seed/030_settings.sql level_hides | DONE 13, 24 | P |
| One user class; Settings and erase open to every user | app/core/ops/admin.py; settings routes | DONE 68 | P |
| No "demo" or "team" word on screens | web/src (non-fake) grep: 0 hits; sign-in mark "Pragmati pilot" | DONE 71, 62 | P |
| docs/guide.md Focus (uncommitted, ranks first): "SI F4+F5, CB F4+F3". Round built CB-F5 and SI-F7 (links, guest page, review, outbox, steps 12-16) as picked in DONE section 2; conflict not logged | docs/guide.md "Focus"; app/api/share.py, guest.py; web/src/screens/share/*, guest/* | GUIDE.md section 1 ranking: docs/ first | F (orchestrator: log the choice or realign) |

## Check 4: invented rules on silent areas

| Item | Where | |
|---|---|---|
| A person whose identity cannot be fully hidden is held back from the reviewer | app/core/ops/share.py (held); share.en.ts `sh.held`; ShareBar.tsx:89 | F (server-b; safe default, unlogged) |
| Modules with no behaviour presented as client modules | silico_pod_wall, silico_client_review | F (low, see check 1) |
| Editable colour; editable idle and wrong-tries numbers | settings/Look.tsx; settings.py:118-124 | F (low) |
| Consent time: case-brief section 8 says leave out; built as a per-source default | app/core/ops/settings.py:427 | P (DONE 88, 9 name it) |
| Bank pay bands: case-brief says two levels; module maps four, logged | app/modules/hcm/__init__.py | P |
| Who erases: any signed-in user | DONE 68; case-brief section 8 | P |

## Check 6: scope

| Item | Where | |
|---|---|---|
| Slices B and C and extras built in parallel while main is red and must steps pass 0 of 23 | STATUS.md; decisions.md:159 (owner's order) | P (owner override, logged) |
| Should steps built early | none found (no ccusage panel, no original-CV approval, no board export reader) | P |
| "Everyone who applied" tab for a manager (DONE 69) not built | web/src/screens/guest/Guest.tsx | missing, not drift (note) |
| Extras beyond the three flows: Settings "Colour", "Numbers and limits" | settings/Look.tsx, Units.tsx | F (low) |

## Counts

| Check | Items | Pass | Fail |
|---|---|---|---|
| 1 | 38 | 33 | 5 |
| 2 | 20 | 3 | 17 |
| 3 | 15 | 12 | 3 |
| 4 | 6 | 3 | 3 |
| 5 | 17 | 12 | 5 |
| 6 | 4 | 2 | 1 (1 note: missing, not drift) |

## Fails

Most serious first. Builder area in brackets.

1. [orchestrator] docs/guide.md Focus (SI F4+F5, CB F4+F3) vs the built sharing slice (CB-F5, SI-F7) with no logged choice. Ranking puts docs/ first.
2. [server-m, data] Carbon job with no HR position is refused, not asked: app/core/ops/jobs.py:127, db/seed/030_settings.sql:16, NewJob.tsx:41,75. Owner: HCM asks "continue anyway".
3. [server-m] LinkedIn import capped at 25 (app/modules/linkedin/__init__.py:20); owner: import >100 CVs, no cap (DONE 81, 82).
4. [ui-m, ui-b] Core web holds module words and a module-code branch: modules.en.ts:17-32,37-40 (and vi), ModulesPage.tsx:10-16, ImportPanel.tsx:45. Modules should carry their own words.
5. [server-b] Guest throttle 60 a minute (guest.py:39) replaces the logged 20 in 10 minutes; guest cookie 24 h (guest.py:99); sender end 1 to 60 days, 20 recipients (share.py:365, api/share.py:318). None logged.
6. [server-b] "Held back" rule for people whose identity cannot be hidden (share.py, sh.held): unlogged, user-visible.
7. [server-c] Unlogged limits: lowest pay band for a template (settings.py:567-575), hide age 24 months (library.py:15), held run cap 5,000 (library.py:16), link hours 1-720 screen vs 1-1,440 SQL, wrong tries, idle, call timeouts 5 s and 8 s.
8. [data] Idle sign-out 15 and 30 minutes (db/seed/030_settings.sql:8) and `file_mb` 10 vs UI 95 MB (Upload.tsx:11) unlogged and inconsistent.
9. [server-b, ui-b] Bell and Recent exist only for a client with `mock_notify` (outbox.py:46-60); core alone has none. `outbox_module_on` fails open (db/schema.sql:1835-1840).
10. [server-m] Core message names "Sample CVs" (app/core/ops/imports.py:84). Two Silico modules run no code (silico_pod_wall, silico_client_review) and show core events as their "last did".
11. [server-m, data] "Bank figures" and "Hub figures" listed as modules with no owner line (db/seed/075_modules.sql:10,17).
12. [ui-c] Untraced Settings extras: colour picker, idle and wrong-tries edit, "Full CV" level label (admin.en.ts:54,57; Look.tsx:11-12).
