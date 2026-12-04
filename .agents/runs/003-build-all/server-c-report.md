# server-c report, round 003

Takeover of the predecessor's files; nothing restarted. Commits: ffe6bfc (schema block), the file commit before 813975f, 813975f (routes wired), 33b7fe4, fd064af, 657c38c (api.md). CI green on fd064af, `live` moved.

## What works (test that proves it; all run in `tests/api/run-all.mjs`)

| Item | Both clients | Test |
|---|---|---|
| 10 tag filter on every list | `GET /api/jobs?tag`, `/api/cvs?tag` (comma list), `/api/jobs/{id}/applications?tag` | step10-notes-tags |
| 17 erase, receipt with numbers only | `POST /api/persons/{id}/erase`, `GET /api/erasure-receipts`, 429 after 10 an hour | step17-erase, db 40_erase |
| 18 home numbers | `GET /api/home`, each equals a count | step18-home (skips shortlist/link part while that route is 501) |
| P1 activity | `GET /api/activity?by=run|stage`, `GET /api/events/{id}` (text + raw), events carry every stored field incl. `subject_key`, `unit_id`; `GET /api/runs/{id}` and `/api/jobs/{id}` carry `stored` | step87-whole-entries, step18-ops-numbers |
| P2 | `GET /api/ops` | step18-ops-numbers |
| P3 | `GET /api/numbers` (today, target, measured; projection labelled) from modules `carbon_numbers`, `silico_numbers` | step18-ops-numbers |
| recent | `GET/POST /api/recent` | step18-ops-numbers |
| Settings that edit (63) | units + managers, reviewers, review routes, templates, sources + `consent_default`, tags, 14 value keys (unit words, link levels, brand, cv_download, cv_max_age_months ...), one `settings.changed` event each | step63-settings, db 80_server_c |
| Upload by hand | no source: "Uploaded by hand"; consent from source default else upload time | step19-sources |
| CV age (75) | `age_days`, `hidden_old`, `older=hide|show`, `max_age_months`; also on `/api/jobs/{id}/applications` | step75-library |
| Held CVs (76) | `GET/POST /api/jobs/{id}/apply-held` (run kind `reapply`, price first), `GET /api/cvs/{id}/fits` | step75-library |
| Import modules (82, 83, 88) | `linkedin` (all waiting, max 25, no repeats), `mock_import` (N files, ~1 in 10 repeat, safe to click many times; folder `POOL_DIR`, default `/srv/fixtures/pool/<client>/`; plain 409 `source_not_installed` when missing) | step19-sources |
| CV file route (90) | 403 `download_off` unless setting `cv_download` is true (false for all); each use one `cv.original_opened` | step05-list, step87 |
| P5 | reset is `docker compose run --rm init reset`; `/api/reset` is 404 | step18-ops-numbers; system-map.md section 8 |
| Parallel uploads bug (coordinator) | `accept_upload` locks the run row | step02-parallel-uploads (10 at once, 10 stored) |

Module names for server-m (all seeded): `linkedin`, `mock_import`, `carbon_numbers`, `silico_numbers`.

## Proof on a clean checkout of 33b7fe4 (own compose project, port 8092)
- `sh db/tests/run.sh`: 336 pass, 0 fail.
- `node tests/checks/health.ts`: all rows PASS except row 2 `types.tests/ux 105 > 101` (not mine).
- `seed-demo` exit 0; `run-all` 22 of 23 pass, step 18 failed only on the 501 shortlist route (fixed in fd064af, server-b's route since live).

## Decisions
- `body: dict` replaced by `Obj` in `app/api/bodies.py` (free JSON object, each operation checks its keys). Not a model per route.
- Tags suggestion folds accents in Python (no f-string SQL).
- Pool folder is read from env `POOL_DIR` by the mocks service (the one setting), default `/srv/fixtures/pool`.
- Template with no pay band takes the client's lowest band.
- Schema commit ffe6bfc carried server-b's slice B lines (SQL suite passed with them).

## Left
- Users and what each may see are not editable in Settings (rows listed in the plan did not name them).
- Hidden-old on lists other than CVs and a job's applications (runs, jobs) not built.
- CV age in `GET /api/cvs` counts only CVs the caller may see.
- No live check after the last push (`node scripts/deploy-check.ts --path /api/health`).

## curl, one per live route (`B=https://pragmati-demo.vad37.com`; cookie jar `-b c -c c`; changes need `-H 'X-Requested-With: app'`)
```
curl -s $B/api/settings -b c
curl -s -X PUT $B/api/settings/link_hours -b c -H 'X-Requested-With: app' -H 'content-type: application/json' -d '{"value":48}'
curl -s -X POST $B/api/units -b c -H 'X-Requested-With: app' -H 'content-type: application/json' -d '{"name":"X","kind":"branch","parent_id":null}'
curl -s -X PATCH $B/api/units/ID -b c -H 'X-Requested-With: app' -H 'content-type: application/json' -d '{"name":"Y"}'
curl -s -X DELETE $B/api/units/ID -b c -H 'X-Requested-With: app'
curl -s -X PUT $B/api/units/ID/manager -b c -H 'X-Requested-With: app' -H 'content-type: application/json' -d '{"label":"A B","mock_address":"a@mock.example"}'
curl -s -X PUT $B/api/units/ID/review-route -b c -H 'X-Requested-With: app' -H 'content-type: application/json' -d '{"items":[{"step":1,"reviewer_id":"RID","level":"masked"}]}'
curl -s $B/api/settings/reviewers -b c        # POST same path, PATCH/DELETE /ID
curl -s $B/api/sources -b c                   # POST, PATCH/DELETE /api/sources/ID (consent_default ISO)
curl -s -X PATCH $B/api/tags/ID -b c -H 'X-Requested-With: app' -H 'content-type: application/json' -d '{"name":"N"}'   # DELETE same path
curl -s -X POST $B/api/job-templates -b c -H 'X-Requested-With: app' -H 'content-type: application/json' -d '{"title":"T","unit_id":"UID","criteria":[]}'   # PUT/DELETE /ID
curl -s -X POST $B/api/persons/ID/erase -b c -H 'X-Requested-With: app'
curl -s $B/api/erasure-receipts -b c
curl -s $B/api/home -b c
curl -s "$B/api/activity?by=run" -b c         # by=stage
curl -s $B/api/events/ID -b c
curl -s $B/api/ops -b c
curl -s $B/api/numbers -b c
curl -s $B/api/recent -b c                    # POST {"kind":"cv","id":"ID"} -> 204
curl -s "$B/api/cvs?older=hide&tag=TID" -b c
curl -s $B/api/cvs/ID/fits -b c
curl -s $B/api/jobs/ID/apply-held -b c        # price; POST {"accept_price":true} -> 202 run
curl -s $B/api/sources/waiting -b c
curl -s -X POST $B/api/sources/mock_import/import -b c -H 'X-Requested-With: app' -H 'content-type: application/json' -d '{"job_id":"JID","count":10}'   # also linkedin
curl -s -o /dev/null -w '%{http_code}' $B/api/cvs/ID/file -b c      # 403 download_off
```
