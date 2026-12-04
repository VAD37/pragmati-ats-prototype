# server-fix-6 report

Schema changed: yes (`db/schema.sql`: `_erase_patterns`, `erase_person`; `db/keep.sql`: eval_runs mode). A gate run must reset and seed live.

| Item | State | Test | Commit |
|---|---|---|---|
| 1 N1 row 45 | fixed | `tests/unit/test_mask.py`: `test_a_language_after_at_is_not_hidden_elsewhere`, `test_a_skill_after_at_stays_for_the_ai`, `test_the_ai_text_keeps_employers_and_hides_the_person`, `test_the_anonymous_shared_view_has_no_employer` (13 of the new and changed fail on the old code) | 11aded2 |
| 2 N2 row 46 | fixed | `db/tests/88_erase_shared.sql` (4 end-to-end checks fail on the old schema); `tests/api/step17-erase-words.mjs` rewritten to the new rule | 1d64160, 58015d2 |
| 3 row 50 | fixed | `tests/unit/test_held_and_floor.py` (floor, `left_over`, `judge` holds) | 17da2e0 |
| 4 row 51 | fixed | `tests/api/step01-jobs.mjs` (Carbon: maker's band; Silico no ladder: band null), `plain-client.mjs` (Northwind: management) | 19f3cc4, 84de132 |
| 5 row 52 | fixed (route + caller) | `tests/api/step65-ai-telemetry.mjs` (`/api/ai/state`, 30 polls). Left: the health row for polled routes | ae48e06 |
| 6 row 49 | fixed | `tests/unit/test_aicheck_read.py`; `keep.sql` migration run by hand on a throwaway db, both old states | 093307a, 1f73a81 |
| 7 row 48 tests | step12 fixed; W1 screen test left (web, not mine) | `tests/api/step12-hide-floor.mjs` fails when an offered level has no list | edae856 |

## Choices
- `mask_cv(..., kinds=AI_KINDS)`: spans and counts hold every kind (shared views read `mask_spans`); only the AI text `lines` is limited to `mask.AI_KINDS` (everything but employer). One place. Masking version `mask.v4` (tests renamed).
- A non-employer span wins over an employer span on the same characters.
- `left_over(..., employers=)`: names from `mask.learned_employers` (dash form, dated head), read from `cv_text` in `share.employer_names`; the bare "at" form is never learned.
- Erase: a one-word full name is always erased; a word of 3+ letters is skipped when another person of the client carries it (`_erase_patterns` 4th argument, default none). The db test is `88_...` (last), because it leaves one `person.erased` event that `60_fix_now` counts.
- Row 51: band = highest band at or under the maker's rank (as the session). A maker with no rank under a laddered client still gets `pay_band_required` (422).
- Row 52: `GET /api/ai/state?run_id=` returns `{up, failed}`; `up` is one probe of the AI health URL per 5 s per api process; `failed` from `ai_calls_totals`. No "waiting" count (not stored per run).
- Row 49: a site round (client null) is sent with `what_changed: ""`, `cost_usd: 0`, `site: true`; the web still prints "$0.00" for it (web is not mine). Its mode follows its model. `evals/run.py --store` still inserts no mode.
- The prompts `evals/prompts/read-cv.v*.md` still say employers arrive as `[EMPLOYER]`: not mine, now untrue (AI owner).

## Proof (clean clone at 1f73a81, own stack `sfix6` on 8096, clean reset and seed)
- `sh db/tests/run.sh sfix6-dbtest`: `== 432 pass, 0 fail`
- `uv run pytest`: `230 passed`
- `node tests/checks/health.ts`: `PASS 17 rows`
- `cd web && npx tsc --noEmit && npm run build`: pass
- `node tests/api/run-all.mjs http://localhost:8096`: `2 of 37 failed`: step08 (server-fix-5's, "hidden instruction ... golden fit 0 of 1") and step17-erase-words (the old test; the rewritten test then passed alone: `PASS step 17 erase by whole words`). plain-client passed.
