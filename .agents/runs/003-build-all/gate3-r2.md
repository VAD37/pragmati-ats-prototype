# Gate 3: production review, second run, round 003

Reviewer: cold, 5 Dec. Commit reviewed: `20ba1ef` (`origin/main`). Diff from the first run's commit `ed2cf33` to `20ba1ef`, paths `app/ db/ deploy/ scripts/ web/src/ tests/api/ tests/unit/` (166 files, +4,877 / -674). Read in a clean worktree `../pats-g3r2` (removed at the end). No docker stack started, no live writes, no AI call. Builders' briefs and reports not read.

## 1. The five "fix now" items of the first run

| # | Item | Closed? | Where (file:line) | Test that fails without the fix | Break attempt |
|---|---|---|---|---|---|
| S1 | Guest opens take the api down (20 at once) | Closed | `app/api/guest.py:43-44` one `BoundedSemaphore(1)` per process; `:129-143` taken with `blocking=False`, 429 `slow_down` + `Retry-After: 5`; also `:41,:85-91` 20 wrong codes in 10 min per address; `app/api/server.py:54` thread pool 8 | `tests/unit/test_guest_gate.py:22-58` (second open while a hash runs must be 429 in under 0.5 s: without the gate it waits on the slow hash and answers 403, fails); `tests/api/step15-guest-burst.mjs` (40 at once, no dropped socket, signed-in call 200) | Read: every scrypt call reachable without sign-in is inside the gate (`guest.py:136-143`; the only other caller `share.py:455` is the signed-in send). 2 workers x 1 hash = 32 MiB at most. Left: during a burst every real reviewer also gets 429 for a few seconds (availability, not a crash): note |
| S2 | Any user can switch identity hiding off | Closed | Write: `app/core/ops/settings.py:139-154` refuses a list below `floors.LEVEL_FLOOR` (422 `level_below_floor`) and unknown kinds. Read: `app/core/ops/share.py:83-86` `hides()` adds the floor whatever the row says; `app/core/floors.py:11-14` | `tests/unit/test_held_and_floor.py:64-76` (`hides()` with `masked: []` must still hide id, phone, pay; set_value must refuse); `tests/api/step12-hide-floor.mjs` (PUT refused, guest view has no email or phone) | Every path: the only write route is `PUT /api/settings/level_hides` (`app/api/settings.py:97`); no SQL function writes the key. A made-up level name with `[]` (no floor) cannot be offered: `links.level` and the view table CHECK `level IN ('anonymous','masked','original')` (`db/schema.sql:607,642`) and `original` is never offered (`share.py:64-66`, `_level_offered`). Views built before the fix keep what they showed; `public` is rebuilt on each deploy (`db/CLAUDE.md`), so none survive |
| S3 | Invented consent time | Closed | `app/core/ops/runs.py:57-61` keeps a stated time (`stated`), else the source's own default (`source_default`), else NULL; `app/jobs/intake.py:91-102` copies time and basis to `cvs` and `person_sources`; `db/schema.sql:2768-2770` CHECK time and basis together; `app/api/runs.py:67-68`, `app/api/screening.py:330-332` send `not_stated` | `tests/api/step19-sources.mjs` (run with no time: `consent_at === null`, `consent_basis === 'not_stated'`; default and stated marked); `db/tests/86_fix3.sql` (time with no basis refused) | No other writer of `consent_at` in `app/` or `db/schema.sql` (grep). Import runs (`imports.py`) go through `make_run`: NULL unless a source default is set |
| W1 | Template edit moves it to another unit | Closed | `web/src/screens/settings/Templates.tsx:71,91` take `tp.unit`, else the settings read, never `me.units[0]`; `unit_id` left out when unknown. Server: `GET /api/job-templates` now sends `unit` (`app/api/jobs.py:181`); `put_template` refuses a missing or unseen unit (`app/core/ops/settings.py:662` via `_unit_of`, `:591-595`), so a missing unit can no longer move a template | Partial: `tests/api/step64-screens-needs.mjs:14-15` checks each template carries its unit. No test drives the screen's edit and checks the unit stayed (the bug was in the screen): fix soon |
| W2 | Module words hard-coded in the web | Closed | `web/src/i18n/modules.en.ts`, `modules.vi.ts`: all `mod.n.*` / `mod.d.*` keys gone; `web/src/screens/modules/ModulesPage.tsx:13-17` shows the server's `name`/`description` or its `translations[lang]` | Health row `core.pilot-words.web` (ceiling in `tests/checks/health-baseline.json:30`): counts, does not fail on one word. No test that a module's words equal the server's | `modules.en.ts` still holds `last.person.restricted` "Kept an accepted person to one client pod." and `last.link.made` "...to the end client": a pilot's word ("pod", "end client") keyed by event code: note |

All five are closed in the code. Three have a test that fails without the fix (S1, S2, S3); W1 and W2 have none that drives the screen.

## 2. New "fix now" items

**N1. The mask hides a candidate's skills and languages from the AI as "employer", so the fit is scored without them.**
- Where: `app/core/patterns.py:112` (`_AFTER_AT`: any capitalised run after "at" is an employer) and `app/core/mask.py:164-173` (`_learn_employers` carries every name found that way to every other line of the CV). The AI reads only `cv_masked_lines` (`app/ai/work.py:225`), where every kind, employer included, is replaced (`app/core/ops/work.py:111-136`).
- Repro (mask only, `mask.v3`): lines `"Good at English and Excel."`, `"English: IELTS 7.0"` come out as `"Good at [EMPLOYER] and Excel."`, `"[EMPLOYER]: IELTS 7.0"`. `"Skilled at Python and React."` makes every later "Python" and "React" `[EMPLOYER]` ("[EMPLOYER] developer with [EMPLOYER] experience 2019 - 2021"). `scan_ok` stays true and `counts.employer` is the only trace. A must-have "English" or "Python" is then judged missing and the CV drops a band: a wrong result the recruiter acts on.
- Also: a dated line's first words are hidden as employer (`_DATED_HEAD`, `patterns.py:113-115`), so "Hanoi University, 2015 - 2019" loses the school name for the AI (over-hide). Vietnamese "tại VNG" is not caught (no "tại" in `_AFTER_AT`) (under-hide at the anonymous level).
- Smallest fix: learn names only from the dash form and the dated head (`_learn_employers`: skip `_AFTER_AT`). Keep the "at" form on its own line, and only when the run is not a tag of the skill list. Add a unit test: "Good at English. / English: IELTS 7.0" keeps "English" on line 2, and "Skilled at Python" keeps "Python" elsewhere.

**N2. Erasing one person rewrites other people's names in the client's notes, decisions and answers (data loss in add-only tables).**
- Where: `db/schema.sql:2246-2262` (`_erase_patterns`: every name word of 3 letters or more becomes a pattern) and `:2323-2333` (applied to `notes.body`, `decisions.reason`, `link_answers.comment`, `overrules.reason`, `tags.name` and `events.details` of the whole client).
- Repro (throwaway database `pragmati-m-test`, read-only query): `_erase_text('Nguyễn Thị Hoa was strong; Trần Văn Minh weak', _erase_patterns('Nguyễn Thị Lan', NULL, NULL))` gives `[erased] [erased] Hoa was strong; Trần Văn Minh weak`. Erasing "Trần Văn Bình" gives `Nguyễn Thị Hoa was strong; [erased] [erased] Minh weak`. Most Vietnamese names share a family name (Nguyễn, Trần, Lê, Phạm) and a middle name (Thị, Văn, Hữu). So one erase strips those words from every note and decision reason about everyone else in the client, and `decisions` and `overrules` cannot be written back.
- A multi-word whole-name pattern can also match across JSON punctuation in `events.details::text`. The `::jsonb` cast then fails, and the whole erase is refused (rare).
- Smallest fix: keep a single name word as a pattern only when no other person of the same client has that word in their name (`NOT EXISTS (SELECT 1 FROM persons WHERE client_id = c AND id <> pr.id AND _erase_fold(name) ~ <word pattern>)`). The whole name, the email and the phone stay as they are. Add a db test: two persons "Nguyễn Thị Lan" and "Nguyễn Thị Hoa"; erasing Lan leaves "Nguyễn Thị Hoa" whole in a note.

## 3. Part A, by command (worktree at `20ba1ef`, `node_modules` linked from the shared tree)

`node tests/checks/health.ts`:
```
 1 web types (tsc strict over web/): web.types 0 PASS
 2 script types (root tsconfig.json): types.ts-files 21 > 0; types.tests/checks 0; types.tests/api 112 (ceiling 115, can go down); types.tests/ux 105 > 101; types.scripts 31; types.db/tools 89 (ceiling 95, can go down); types.fixtures 480 (ceiling 496, can go down); types.evals 18; types.web/scripts 166 FAIL
 3 ruff check app evals: py.ruff 8 (ceiling 10, can go down) PASS
 4 ruff format --check app evals: py.format-files 48 PASS
 5 pyright basic (app, evals): py.pyright.app 28 (ceiling 29, can go down); py.pyright.evals 25 PASS
 6 counts: ts.any 0; ts.as-casts 54; suppressions 22 (ceiling 24, can go down); py.body-dict 42; py.silent-except 5; js.empty-catch 0; py.sql-built 19 PASS
 7 test wiring: tests.unwired 0 PASS
 8 pins and locks: pins.problems 0 PASS
 9 doc truth: docs.missing-paths 4 (ceiling 5, can go down); docs.unbacked-claims 2 PASS
10 coverage map: coverage.unlisted 0; coverage.bad-entries 0 PASS
11 secrets: secrets.hits 0 PASS
12 general core: core.client-names 0; core.pilot-words.app 8 (ceiling 38); core.pilot-words.schema 0 (ceiling 36); core.pilot-words.web 14 (ceiling 30) PASS
13 shared core share of app/: core.shared-pct 95.9 (floor 80; 411 of 10085 lines in app/modules/) PASS
14 baseline only tightens: no ceiling raised since HEAD PASS
15 unit test files run by uv run pytest: py.unit-test-files 14 (floor 5) PASS
18 queue lease minus the longest outside wait: queue.lease-margin-s 60 (lease 180 s, longest outside wait 120 s) PASS
23 API test files run by no CI job: tests.api-not-in-ci 0 of 37 PASS
FAIL 1 of 17 rows: 2
```
- `sh db/tests/run.sh pragmati-m-test` (a throwaway container, idle for 8 hours; no session on it): **424 pass, 0 fail**.
- `uv run pytest`: **221 passed**.
- `cd web && npx tsc --noEmit`: **0 errors**.
- API tests (`tests/api/`): not run. They need a stack, and none was started.

## 4. Checks 1 to 11

| # | Number or finding, file:line | Rating |
|---|---|---|
| 1 | Types: web 0, pyright app 28 / evals 25 (under ceiling). Health row 2 fails on `origin/main`: `types.ts-files 21 > 0` and `types.tests/ux 105 > 101` (outside this diff's paths, but the command fails on the commit that is live) | fix soon |
| 2 | Lint: ruff 8 (ceiling 10), format clean. No ESLint row in the health command, so the "strict TypeScript rules" half of the check is not measured | note |
| 3 | Tests: 221 unit, 424 db pass. Untested: W1 through the screen. Weak: `tests/api/step12-hide-floor.mjs:18,20` pass without checking anything when the client has no `anonymous` / `masked` level. `step15-guest-burst.mjs:29` on live only asks for 403 or 429 (the gate is checked only on a local base). No test catches N1 or N2: `tests/unit/test_mask.py` adds only positives for the employer, and `db/tests/45_erase_words.sql:14-16` asserts the over-erase as right | fix soon |
| 4 | Pins and locks: 0 problems; `uv.lock` pins uvicorn 0.34.0 (restarts a recycled worker) | pass |
| 5 | Shapes: 12 new hand-typed `interface`/`type` in `web/src/api/` (`aicalls.ts` and others). Same item as the first web run's next 7 | note |
| 6 | General core: client names 0; pilot words app 8, schema 0, web 14 (was 16). Left: `last.person.restricted` "client pod", `last.link.made` "end client" in `web/src/i18n/modules.en.ts` | note |
| 7 | Boundaries: writes outside `app/core/ops/` 39 text lines (52 on 4 Dec; the raw grep says 42 with 3 `__pycache__` hits). New: `app/ai/work.py:463-472` writes `keep.eval_runs`/`eval_results` from the AI part. Modules import only `app.core.module_api` (grep: 0 others) | note |
| 8 | Errors: 4 new `.catch(() => null)` in `web/src/` (`ui/aiTrouble.ts:15` is by design: no answer means no line). `app/api/runs.py:140-146`: the spool file is moved (`os.replace`) inside the transaction, before the commit. If the commit fails after the move, `retry_once` runs `accept` again and `os.replace` raises (500), leaving an orphan spool file. Read committed makes this rare | note |
| 9 | Deploy: api `mem_limit 448m`, 2 workers, 8 threads, 2 malloc arenas (`app/api/server.py:27-54`), worker recycle at 20,000 (`:148`). Uvicorn 0.34 shuts down gracefully: requests and uploads in flight finish; the supervisor starts a new worker. No `timeout_graceful_shutdown`, so a stalled upload keeps the old process alive; the in-memory guest throttle resets on recycle. `db/keep.sql:129-130`: `eval_runs.mode NOT NULL DEFAULT 'mock'` marks every round stored before (by `evals/run.py --store`, which used the real model) as **mock** on the AI check page; existing rows get `client_id` NULL and are shown to every client (rates, model, prompt version, `cost_usd`, the free-text `what_changed`). `public` is rebuilt on each deploy (`db/CLAUDE.md`), so the CHECK constraints on consent meet no old rows | fix soon (mode label) |
| 10 | Files past 400 lines: `app/core/ops/share.py` 768, `settings.py` 684, `app/api/screening.py` 662, `app/ai/work.py` 484. Round numbers: `aicheck.py:54` counts the site's rounds (r_user sees `client_id` NULL rows), `app/ai/work.py:459` does not (r_ai sees only its client's), so the number returned and the number stored can differ, and two rounds can share a number | note |
| 11 | Growth: see section 6 | fix soon |

## 5. Part B, in order of risk

- **(a) Mask:** N1. `scan_ok` still tells the truth for what it claims (no name, email, phone, ID or link left: `mask.py:156-161`, `patterns.py:86`), and it never covered the employer. Over-hide (N1: skills, languages, schools) and under-hide (Vietnamese "tại X"). One source: yes. The AI text (`cv_masked_lines`) and the guest views (`lines_at`, `share.py:143-163`, from `mask_spans`) both come from the one `mask_cv` pass. Floors: `employer` is not in the anonymous floor (`app/core/floors.py:13`), and `left_over` (`share.py:164-179`) never checks for an employer, so a client can set "anonymous" without hiding employers, and nothing holds a person whose employer is still shown. Issue 31 expects the employer hidden at anonymous: **fix soon**.
- **(b) Erase and seed:** the product is right about scope: `erase_person` works inside the caller's client (`ctx_client()`, `db/schema.sql:2298-2301`). A person of the same name in another client is a different record. So "rows left after an erase" was the check counting across clients, and the seed change (`scripts/seed-demo.mjs`, `apart_from`: Northwind takes other fixture people) removes the namesakes rather than fixing the count. The claim holds; the check should filter by client (note). The new erase words: N2.
- **(c) AI check round:** one client cannot read or start another's round. `start_round` queues with the caller's client (`aicheck.py:57-60`; db test "the round belongs to the caller's client" passes), and `keep.eval_runs` has FORCE RLS: r_ai sees only its own client, r_user sees its own plus `client_id` NULL (`db/keep.sql:189-197`). `eval_results` (with `person_id`) is not granted to r_user. A round with no client shows every client the site's rates, model, prompt version, `cost_usd` and the free-text `what_changed` (note). The mode label is wrong on old rows (check 9).
- **(d) Memory:** see check 9. No data loss at recycle.
- **(e) No pay band takes the lowest rank** (`app/core/ops/jobs.py:134-138`): yes, it opens a way round the pay-band filter. The job form has no pay band field (`web/src/screens/NewJob.tsx`: none). So any job not given a band by a module or a template, for the pilots too (Carbon's "continue anyway" on the HCM question, every Silico job from pasted text), is stored at the lowest band and is seen by every rank in the unit. Before this diff it was refused (`:156`). Smallest fix: default to the maker's own band (the band at `facts.pay_rank`, as `app/api/session.py:90` already reads it), never the lowest: **fix soon**.
- **(f) Run-row lock and 503 `busy`:** one strength (`for no key update`) for the run row everywhere (`app/core/ops/runs.py:12-16`, `:88`, `:110`). Close and upload both lock it first. `retry_once` (`app/api/common.py:13-22`) retries a deadlock once, then answers 503 `busy`. The upload screen keeps the busy files and offers to close (`web/src/screens/Upload.tsx:54-58,89,98`). `tests/api/step02-close-race.mjs` fails on any 503 or 500. Sound, apart from the spool-move note in check 8.
- **(g) Web:**
  - Both dictionaries agree key for key in `aicalls`, `admin`, `modules`, `names`, `notes`, `pages` and `share` (counted by import: 58/58, 321/321, 35/35, 195/195, 23/23, 361/361, 243/243).
  - No condition in `web/src/` (outside `fake/`) tests a client code or a pilot word.
  - "Start a check" handles `no_golden_set`, other errors and a double click (`AiCheck.tsx`, `starting`).
  - The AI-down line reads `/api/ops` (section 6).

## 6. Check 11: the one thing that hurts at 10 times

The run page's AI-down line polls `GET /api/ops` every 5 s for every open run page (`web/src/ui/aiTrouble.ts:15,25`). That route scrapes 4 parts' metrics on its own pool of 4 threads, with a 2 s timeout each (`app/api/admin.py:243,265-266`), inside an api that now has 8 threads per worker (`server.py:54`). At 10 times the users, 50 open run pages make about 10 heavy calls a second. Each holds a pool thread for up to 2 s when a part is slow, and a part is slow in exactly the situation the line is for (the AI is down). That starves the 8 threads, and every other page waits. No check catches it: health has no row for polling cost. Fix: a light `GET /api/ai/state` that reads a value the outbox or worker already writes (or a 5 s server cache of the scrape). Check to add: a health row that lists every `usePoll` and fails when its route does an outside call.

## 7. Fix soon and notes, counted

- Fix soon (6), each on `.agents/issues.md`:
  1. Health row 2 fails.
  2. Weak and missing tests (W1, step12, N1/N2 cases).
  3. Eval round `mode` mislabels old rounds.
  4. Employer not in the anonymous floor or `left_over`.
  5. Lowest pay band by default.
  6. The run page polls `/api/ops`.
- Notes (9):
  1. Guest gate 429 for real reviewers during a burst.
  2. Worker recycle with no shutdown timeout.
  3. Pilot words in `last.*` keys.
  4. Hand-typed shapes.
  5. Writes in `app/ai/work.py`.
  6. Spool move before commit.
  7. Files past 400 lines and round numbering.
  8. The erase check should filter by client.
  9. No ESLint row.

