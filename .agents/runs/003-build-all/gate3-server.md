# Gate 3: production review, server side, round 003

Reviewer: cold, 4 Dec. Range `2bb2985..ed2cf33`. Read in a scratch worktree at `ed2cf33`. Probed on my own stack: `docker compose -p gate3s`, `AI_MODE=mock`, seeded by `scripts/seed-demo.mjs` (`ok in 78 s`), probes run from a Node container on the stack's internal network. I tore it down afterwards. Builders' briefs and reports were not read.

Classes: **fix now** (blocks), **next** (goes on `issues.md`), **keep**.

## (a) FIX NOW

### 1. Anyone, with no sign-in, can crash the api with a burst of guest opens

- **Where:** `app/api/guest.py:77-92` (sync route, so it runs on the threadpool) and `app/core/ops/share.py:28` (`SCRYPT n=2**14, r=8`: 16 MiB per call).
  - An unknown code still pays one hash (`guest.py:91`).
  - `hashlib.scrypt` releases the GIL, so the calls run side by side.
  - The api runs with `mem_limit: 320m` and `API_WORKERS: "2"` (`compose.yml`). At rest it uses 204 MiB.
  - The throttle (`guest.py:39`, 60 a minute) counts each request when it arrives, so a burst of 60 from one address gets through it.
- **Repro:** `POST /api/guest/open` with a random code, all from one address (`cf-connecting-ip` the same), sent at once:
  - 60 requests: `{"err:UND_ERR_SOCKET":57,"err:ECONNRESET":3}`. A signed-in user's `GET /api/jobs` sent during the burst got `fetch failed`. Afterwards `docker inspect gate3s-api-1` showed `oom true`.
  - 20 requests: `{"403":3,"err:UND_ERR_SOCKET":17}`. The worker was killed again.
  - On the Pi, one script from one address takes the site down for everyone, as often as it is run.
- **Smallest fix:** a module-level `threading.BoundedSemaphore(2)` around `pw_hash` in `open_link`, taken without waiting. When it is full, answer `429 slow_down`. Add a unit test that 10 opens at once give 8 refusals and no crash.

### 2. Any signed-in user can switch identity hiding off for every reviewer of the client

- **Where:** `app/core/ops/settings.py:133-140`. `level_hides` is checked for shape only: a dict of lists, and the offered levels kept. Then `app/core/ops/share.py:82-84` (`hides`) hides exactly what the setting lists.
  - The checks in `build_views` and `left_over` only look for the kinds the setting names.
  - DONE default 24 fixes what each level hides: masked hides the ID number, phone and pay; anonymous is "the short CV with quotes" and must not show the person's identity.
  - Nothing in code enforces that floor.
- **Repro (as `u_cb_recruiter`):**
  - `PUT /api/settings/level_hides {"value":{"masked":[],"anonymous":[]}}` answered `200`.
  - Hide identity, then send a link, then the reviewer opens it.
  - `GET /api/guest/people/{token}` answered `"Lương Hữu Hải" … "Điện thoại: +84 77 771 3229" … "Email: luonghai95@mailbox.example" … "Địa chỉ: 274 Láng Hạ, Hà Nội"`.
  - The same works on Silico's "anonymous only" level, which a client manager is allowed to see.
  - The change is logged (`settings.changed`, `actor_user_id` set, `details.key` only). The leak itself is not prevented.
- **Smallest fix:**
  - In code, a floor per level: `FLOOR = {"masked": {"id_number","phone","pay"}, "anonymous": set(M.KINDS)}`.
  - `hides()` returns the setting together with the floor, and `set_value("level_hides")` refuses a list below the floor (`422 level_below_floor`).
  - One API test that the PUT is refused and the guest text has no `@` and no phone.

### 3. The system records a consent time nobody gave (wrong legal claim)

- **Where:** `app/core/ops/runs.py:56-57`: `consent_at = source["consent_default"] or datetime.now(timezone.utc)`.
  - Before this range a run with no `consent_at` was refused (the diff removes `A run needs a job, a source and the consent time.`).
  - Every import run takes this path: `app/core/ops/imports.py:126` calls `make_run` with no `consent_at`.
  - The value is shown as "when the person agreed" (api.md:245; DONE step 2, default 9). So the upload time is presented as a consent the person never gave.
  - `api.md:419` writes the default into the contract.
- **Repro:** read from code. Every run made by `seed-demo.mjs` with no `consent_at` carries its upload second as the consent time.
- **Smallest fix:** store `consent_at = NULL` when the time is not stated, and show "consent not stated" (allow NULL in `runs.consent_at`). Correct `api.md:419`. A source's own `consent_default` stays allowed, because a user stated it.

## (b) The ten to fix next, in order

1. **Erase changes other people's records and leaves the first name behind.** `db/schema.sql:2195-2205`.
   - The pattern has no word edges. This was item 6 of the last review and it is unchanged. A person stored as "Lan" turns "plan" into "p[erased]" in `decisions` and `overrules`. Those tables are add-only, so the damage is permanent.
   - Only the full name, the exact email and the exact phone are matched. "Lan was strong" and `0901234567` written for `0901 234 567` stay behind after a receipt that says the person was erased.
   - Fix: `(?<![[:alnum:]_])…(?![[:alnum:]_])`; also each name token of 3 or more letters, and phones matched on digits only. S.
2. **Settings any user can change for the whole client, or for another unit.**
   - `cv_download`, `link_max_wrong`, `session_idle_minutes`, `unit_kinds` and `brand` are client-wide and open to every user (`settings.py:84-151`).
   - `patch_reviewer` and `drop_reviewer` (`settings.py:344-375`) never check that the reviewer is in one of the caller's units. A recruiter of one unit can rename another unit's manager, change their address or move them out of the unit. `set_manager` and `put_route` do check (`:268`, `:389`).
   - Fix: a unit check on reviewers, and a `settings_roles` row naming who may change client-wide keys. S.
3. **The outbox can skip committed events.**
   - `outbox_take` (`db/schema.sql:1818-1821`) moves the cursor to the highest id older than 3 s. An event from a transaction that ran longer than 3 s (an unpack) has an older `at` and a higher id, and the cursor jumps past a younger, lower id that is not yet visible.
   - A failing `feed_put` retakes the same batch for ever, and `mail` never runs after it (`app/core/outbox.py:60-65`, `app/jobs/outbox.py:126`).
   - `loop` catches only `psycopg.Error`; any other error ends the outbox thread for good (`app/jobs/outbox.py:124-134`).
   - Fix: take events below `pg_snapshot_xmin`, give each listener its own try, and catch `Exception` with a log line. M.
4. **`outbox_module_on` fails open.** `db/schema.sql:1830-1840`: `EXCEPTION WHEN OTHERS THEN RETURN true` also swallows its own role guard; `enabled` is never read; the `to_regclass` branch is dead. A fault gives the plain client the pilot module's mail. Fix: guard outside the handler, `AND enabled`, return false on error. S.
5. **Tests that cannot fail or skip quietly** (gate row 3):
   - `tests/api/step18-home.mjs:28` returns PASS when the shortlist route answers 501.
   - `tests/api/step16-confirm.mjs:18` reads `check(needs0 === 0 || true, …)`.
   - `tests/api/modules.mjs:24` (`OTHERS`) excuses 5 of 6 modules from the "installed" check.
   - `step15-refused.mjs:48` and `step16-plain-core-alone.mjs:26` use `>= 1` where the count is exactly 1.
   - `tests/api/run-all.mjs` asserts neither a file count nor a check count per file.
   - `step05-list.mjs:47-49` turns `cv_download` on with no `finally`.
   - S.
6. **A queue lease can run out under a live AI call: two paid calls.**
   - `httpx.post(..., timeout=120)` (`app/ai/client.py:74`) limits each phase of the call, not the whole call, so a slow reply passes the 180 s lease (`app/core/queue.py:21`).
   - `work_done` and `work_fail` do not check `locked_by` (`db/schema.sql:1950-1966`).
   - Health row 18 reads 60 s of margin, which is wrong for this reason.
   - Fix: one overall deadline (`httpx.Timeout(120, connect=10)` plus a wall-clock check); pass the worker to done and fail. S.
7. **A module that crashes or fails to load is skipped, and the write goes on.**
   - `app/core/modules.py:211-216` and `:227`: a failed import gives `None`, so the check is skipped with one log line and no event. If the HCM module (`app/modules/hcm`) breaks, positions with no budget get no question.
   - `app/core/ops/jobs.py:42-44` shows only the first module question (`asks[0]`), yet `confirmed: true` logs `module.confirmed` for every question.
   - `modules.py:205` restores `r_user` by name instead of the caller's role.
   - Fix: `REQUIRED = True` on a module, which refuses with 503 when it is broken; return every question. S.
8. **Memory in the jobs container and the mocks.**
   - `JOBS_THREADS 2` × a 256 MiB read child (`app/jobs/intake.py:25`) is the whole `jobs` limit of 512m before the parent's own use.
   - The mock message store can grow to about 200 MB (500 boxes × 200 messages × 2,000 characters) against `mocks` 96m.
   - The stack total still fits a 4 GB Pi: limits add up to 1,856 MB, about 2.3 GB with the tunnel and the deployer. The `compose.yml` header says 1,920.
   - Fix: one read child at a time, or a 160 MiB cap; cap the store in bytes. S.
9. **Edges of the sharing slice:**
   - Confirm works on a link that was taken back. Probe: take back, then `POST /api/links/{id}/confirm` answered `200 {"accepted":1}`.
   - `link_confirm` moves on a person who was taken off the shortlist after the answer (`db/schema.sql:1672-1690` reads no `shortlisted`).
   - `_recent` (`app/api/guest.py:49, 67-69`) is a dict changed from up to 40 threads with no lock.
   - Each unknown-code guess writes one `link.refused` event with no client (`schema.sql:1574`), which a wide guesser can use to grow the table.
   - Fix: decide and write down the confirm rule, add a lock, and count unknown-code refusals per minute instead of one row each. S.
10. **Maintainability:**
    - 5 files over 400 lines, up from 2: `app/core/ops/share.py` 716, `app/core/ops/settings.py` 653, `app/api/screening.py` 650, `app/api/share.py` 470, `app/ai/work.py` 441.
    - 16 route bodies are the catch-all `Obj` (see Part A).
    - Health rows 16, 17 and 19 to 22 from the last review are still not built.
    - `app/jobs/outbox.py:26` names a module (`MODULE = "mock_notify"`) in the core.
    - Fix: M.

Growth (gate row 11): the thing most likely to hurt at ten times the data is `outbox_take`'s 3-second window (next 3). With more and longer transactions, more events are skipped, and nothing notices. Check to add: a health row, or a SQL test that commits a slow transaction and a fast one around the window and asserts both reach `feed`.

## (c) Solid: keep as is

- **Sharing secrets.** A code of 10 characters from 31 and a password of 12 from 54 (`share.py:24-38`, `secrets.choice`). The database stores only the code's sha256 and the password's scrypt with a 16-byte salt. The check is `hmac.compare_digest`, and an unknown code pays the same hash. The code travels in the URL fragment (`/r/#code`), so it never reaches a server log.
- **Cookies and cross-site requests.**
  - `gid` and the session cookie are `httponly`, `samesite=strict`, and `secure` off localhost.
  - Every changing `/api/` request needs `X-Requested-With: app` (`app/api/server.py:29-35`), and there is no CORS middleware.
- **Guest walls, by probe:**
  - 5 wrong passwords lock the link, and the right one is then refused (`403,403,403,403,403 then right 403 … locked`).
  - Answering twice gives 409.
  - After take-back, a live session gets 403 on read and on answer.
  - A made-up token gives 404, and the original gives 403.
  - The guest cookie on user routes gives 401.
  - Every guest read goes through `SECURITY DEFINER` functions limited to `_guest_list` of that link, at that level, shortlisted only. `r_guest` has no table grant.
- **Client separation:** Silico on a Carbon link: `get 404, take-back 404, confirm 404`. Every new table is under row security by client, and by job, person or unit visibility for `r_user` (`db/schema.sql:1295-1310, 2538-2540`). Policies use `ctx_client()`, never a request field.
- **Events carry no free text.** `_event_write` lets through only typed keys (`num`, `bool`, `code`). Comment length goes in the event, the comment stays on `link_answers`. The mock email holds the reviewer label and the job title only.
- **Erase scope:**
  - Every table that holds a `person_id` in `public` and `keep` is cleared.
  - Queue rows go by `person_id` or `cv_id`.
  - The receipt holds counts and `by_user`, with no names or hashes.
  - Another client's person, or one the caller cannot see, gives 404.
- **Uploads:**
  - ZIPs are read one member at a time: 10 MB per member, 100:1 ratio, 200 MB in all.
  - The run row is locked, with `UNIQUE (run_id, seq)`.
  - The CV pool is reached through the manifest only, so no path can be built from the request.
  - `GET /api/cvs/{id}/file` answers only when `cv_download` is true; it sends the file inline with `no-store` and logs `cv.original_opened`.
- **Outside calls:** none inside an open write transaction. All 11 `httpx` calls were traced. The share route posts both messages between two transactions.
- **Writes outside `app/core/ops/`:** 37, down from 52. The one left in `app/api` is `notification_seen` (`app/api/share.py:465`).

## (d) Part A numbers

| Tool | Result |
|---|---|
| `node tests/checks/health.ts` | **PASS, 17 rows** (after `npm ci` in `web/` and `tests/ux/`; without `tests/ux/node_modules` row 2 reads `types.tests/ux 105 > 101` and FAILs, a clean-clone trap) |
| `uv run pytest` | 179 passed, 0 failed, 6 unit files (floor 5) |
| `sh db/tests/run.sh` (own `pgvector:pg15`) | **365 pass, 0 fail**; build twice equal, seed twice equal |
| pyright | app **26** (ceiling 29), evals 25 (25) |
| ruff check / format | **9** (10) / **47** files (48) |
| Other rows | any 0; casts 50 (54); suppressions 23 (24); `body: dict` 27 (27); silent except 5 (5); built SQL 19 (19); pilot words app 8, schema 0, web 16; shared share 96.1% (floor 80); lease margin 60 s; API test files not in CI 0 of 29 |

Against zero (gate pass line): pyright 51, ruff 9, unformatted 47, built SQL 19, silent except 5. All are at or below their ceilings, and none is new in this range.

Ceilings and rules changed in this range:

- **Ceilings:** none. `git diff 2bb2985..ed2cf33 -- tests/checks/health-baseline.json` is empty.
- **Pre-commit rule (`8b969b5`): honest.**
  - With `--staged`, a count already over its ceiling no longer blocks a commit that does not raise it.
  - The tools read a checkout of the index, not other agents' files.
  - CI still runs the full command on every push, and `live` waits for it. So a count over its ceiling still stops deployment; it only stops blaming the wrong commit.
- **`Obj` in `app/api/bodies.py` (`1ad3617`): a way around the check.**
  - `class Obj(BaseModel): model_config = ConfigDict(extra="allow")` accepts any JSON object, which is exactly what `body: dict` accepts.
  - The row's regex (`\bbody:\s*dict\b`) does not see it. 16 new route bodies are untyped, and `py.body-dict` stayed at 27.
  - The check exists to get one source for shapes (gate row 5); this adds 16 shapes to type by hand.
  - Fix: count `: Obj` under the same key now (ceiling 43), and replace them with models route by route.

## (e) The previous review's 4 fix-now items, re-tested

| # | Item | Now | Proof |
|---|---|---|---|
| 1 | Phones through the mask | **Holds (closed)** | `mask_cv` on one CV: `+65 9123 4567`, `+44 20 7946 0958`, `(028) 3822 1234`, `(415) 555-0132`, `0901234567` all became `[PHONE]`, the email `[EMAIL]`, the name `[NAME]`, with `scan_ok` true. Stored values passed in (`app/core/ops/work.py:112`, `known_values`). 6 unit test files include `test_mask.py`. Left over: a non-Latin name not given (`Müller Schmidt`) passes as text, which is expected for the mask |
| 2 | One upload stops the worker | **Holds (closed)** | `work_claim` ends a row `worker_died` after `_work_claims_max` (3) claims (`db/schema.sql:1919-1937`). ZIP members are streamed with a 200 MB total. New risk in next 8 (two read children against 512m) |
| 3 | No acting user | **Holds (closed)** | `events.actor_user` comes from `ctx_user()` (`db/schema.sql:1418-1420`). Probe: `settings.changed` and `review.confirmed` carry `actor_user_id`; erase receipts carry `by_user` |
| 4 | One budget for all clients | **Holds for the crossing** | `budget_set_limit` writes the caller's own `keep.client_limits` row and a `budget.changed` event in the caller's client with the user, slowed to one a minute (`db/schema.sql:2050-2069`). Still open (next, not new): the site's $10 is one pool, so one client's spend still uses up the others' share |

GATE 3: FAIL (3 fix-now items)
