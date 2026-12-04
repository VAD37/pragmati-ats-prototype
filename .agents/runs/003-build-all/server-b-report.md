# server-b report, round 003

Slice B: must steps 12 to 16, defaults 67, 73, 91. Shapes: `api.md` section 6 (written first; `GET /api/links/{id}` and `POST /api/applications/{id}/status` added there).

## Commits

- `a43faec` slice B: routes (`app/api/share.py`, `app/api/guest.py`), operations (`app/core/ops/share.py`), outbox (`app/core/outbox.py`, `app/jobs/outbox.py`, started by `app/jobs/worker.py`), SQL tests `db/tests/70_share.sql`, API tests `tests/api/step12` to `step16*`, helper `tests/api/lib/share.mjs`, the slice B part of `scripts/seed-demo.mjs`, docs.
- The schema lines (`sender_box`, `link_make` with box and hours, `guest_info`, notifications, outbox functions) went into main inside server-c's commit `ffe6bfc` (it committed the whole `db/schema.sql`; its message says so).
- A mocks line (message kind `notice`) went inside server-c's commit `33b7fe4`.

## Per step, both clients (and the plain client)

| Step | Works | Proof |
|---|---|---|
| 12 | Shortlist on/off per CV, count on the job; hide identity makes a view per offered level (bank: masked, Silico: anonymous), 0 AI calls, one event per CV and level, held people when a hidden detail is left; scan of the view finds 0 planted details; original stays stored | `tests/api/step12-shortlist.mjs` |
| 13 | Recipients filled in from the unit's review route; link with 10-char code after `#`, 12-char password, shown once; two separate mock messages; ends at 72 h or the sender's `expires_in_days` (1 to 60); only hashes stored; Waiting list; `GET /api/shortlists` | `step13-links.mjs`, `step16-confirm.mjs` (shortlists page) |
| 14 | Guest opens with code + password, no sign-in; shortlist at the link's level; yes/hold/no with comment (stored on a row tied to the person, events hold the length); second answer refused; original refused; first-open and all-answered notices (mail listener); feed items | `step14-reviewer.mjs` |
| 15 | 5 wrong passwords lock (count never resets), 72 h end, taken back: each refused with a plain message and one `link.refused` event; 0 rows after take back | `step15-refused.mjs` |
| 16 | "Needs you", `GET /api/links/{id}` with the reviewer's comments, confirm moves the yes people to the client's next stage (label from settings), held and declined stay, 2nd confirm 409, status by hand with a reason; Silico's placed-person module fires on `review.confirmed` (3 `person.restricted` events), the bank's adds none | `step16-confirm.mjs`, `step16-plain-core-alone.mjs` |
| 73 | Outbox with cursors; listeners `feed` and `mail` of module `mock_notify`; the bell: `GET /api/notifications`, `POST /api/notifications/seen`; the plain client (no module) gets neither | `step14-reviewer.mjs`, `step16-plain-core-alone.mjs`, `db/tests/70_share.sql` |

Seed: `scripts/seed-demo.mjs` ends each client (Carbon Bank, Silico, Northwind) with a shortlist of 5, a sent link, the reviewer's answers and a confirmed review.

## Checks run on a clean tree (HEAD plus my files only, own stack `pragmati-b`, port 8097)

- SQL: `sh db/tests/run.sh` on that tree: 365 pass, 0 fail.
- Seed on the fresh stack: ok for the three clients.
- `step12` to `step16` and the plain-client test: PASS.
- Hook (health --fast --staged) on the commit: 12 rows pass, 5 skip. Pyright: my files 0 findings. Ruff format and check: clean. Request models instead of `body: dict`; fixed SQL text.

## Decisions

- One link per reviewer; `POST /api/jobs/{id}/send` with no body sends to the unit's route (lowest step with nobody sent yet; `more` says a later step waits).
- The guest cookie is `gid`, never readable by scripts; the guest open throttle is 60 a minute per address per process (20 broke back-to-back tests).
- `expires_in_days` whole days 1 to 60; stored as hours in `link_make(p_hours)`.
- An event is handed to a listener only when 3 seconds old, so an uncommitted transaction never hides behind the cursor.
- Status by hand: `status` default `moved_on`, reason 20+ characters, stored on `decisions`, event `via: by_hand`.

## Left

- Nothing of steps 12 to 16 is stubbed. Original-CV request from a link is should step 1 (refused always).
- The full `run-all` takes over 10 minutes against one stack; the last full pass I have is steps 1 to 16 passing, with other builders' steps (10, 17 to 19, 63, 75, 87) failing before their code was in my tree.

## Routes for ui-b (cookie jar `j`, header on every change)

```
S="curl -s -b j -c j -H 'X-Requested-With: app' -H 'Content-Type: application/json'"
$S -d '{"user_code":"u_cb_recruiter"}' localhost:8080/api/session
$S -X PUT localhost:8080/api/applications/$APP/shortlist -d '{"on":true}'
$S -X POST localhost:8080/api/jobs/$JOB/shortlist/hide-identity -d '{}'
$S "localhost:8080/api/jobs/$JOB/shortlist?level=masked"
$S "localhost:8080/api/applications/$APP/shared-view?level=masked"
$S "localhost:8080/api/reviewers?unit_id=$UNIT"
$S localhost:8080/api/jobs/$JOB/recipients
$S -X POST localhost:8080/api/jobs/$JOB/send -d '{}'
$S -X POST localhost:8080/api/jobs/$JOB/links -d '{"reviewer_id":"'$RV'","expires_in_days":7}'
$S "localhost:8080/api/links?job_id=$JOB"
$S localhost:8080/api/links/$LINK
$S -X POST localhost:8080/api/links/$LINK/take-back
$S localhost:8080/api/shortlists
$S localhost:8080/api/needs-you
$S -X POST localhost:8080/api/links/$LINK/confirm
$S -X POST localhost:8080/api/applications/$APP/status -d '{"status":"moved_on","reason":"Spoke to the manager, ready."}'
$S localhost:8080/api/notifications
$S -X POST localhost:8080/api/notifications/seen
curl -s -c g -H 'X-Requested-With: app' -H 'Content-Type: application/json' -d '{"code":"CODE","password":"PW"}' localhost:8080/api/guest/open
curl -s -b g -H 'X-Requested-With: app' localhost:8080/api/guest/shortlist
curl -s -b g -H 'X-Requested-With: app' localhost:8080/api/guest/people/$TOKEN
curl -s -b g -H 'X-Requested-With: app' -H 'Content-Type: application/json' -d '{"value":"yes","comment":"Good fit."}' localhost:8080/api/guest/people/$TOKEN/answer
```

## Needs from others

- Nothing open. `mock_notify` stays a descriptor package of server-m; its listeners are in `app/jobs/outbox.py` and run only for a client with that module row.
