# tests/checks/scripts/test/ index

Scripts for test checks 1, 2 and 7 to 12, all TypeScript (`.ts`). Checks 3 to 6 have none yet. Format: see [../CLAUDE.md](../../CLAUDE.md).

- `9.ts`: runs `tests/checks/health.ts`.
- `10.ts`, `12.ts`: SQL tests and the third-client test, through `sql.ts` (one `db/tests/run.sh` run shared for 2 minutes). Parked when no `pragmati-data-test` container runs (name it with `SQL_TEST_CONTAINER`).
- `11.ts`: API tests against `API_BASE`; parked when unset or not answering (CI has an API job, `api` in `.github/workflows/ci.yml`: the full stack, `scripts/seed-demo.mjs`, then `tests/api/run-all.mjs`; `live` waits for it).
