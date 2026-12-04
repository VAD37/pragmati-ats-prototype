# Report: product, round 002

Round fixes a listed issue (conflict ticket 1) and makes no new choice, so no plan step.

## Check results

```
Stage | stage 1 | 2 | pass | guards - | 23 of 23 steps have a proof and a real pass line
Stage | stage 1 | 3 | pass | guards - | 4 of 4 sheets exist, start with Agent draft and are not stubs
```

Exit lines 2 and 3 pass. Lines 1, 4, 5, 6, 8, 9 still fail (not mine: scenarios file, scripts, attack note).

## Checks I shifted

None.

## What changed

- `.agents/docs/product/criteria.md`: steps 9 and 14 Proof and Events say events hold role, old and new value (step 9) or value (step 14) and a length, no free text; reason and comment live on rows tied to the person. Added proof items (d) and (e) with pass lines to both.
- `.agents/docs/product/criteria.md`: step 2 accept time measured at the server from last byte in to answer out; pages read plus pages flagged "image, not read" equal pages in the file.
- `.agents/docs/product/criteria.md`: every Events line uses the names in `events.md`. 23 `## Step` headings and the eight field names are unchanged. The intro line about "final names in round 002" now points to `events.md`.
- `.agents/docs/product/messages.md` (new): 18 rows, one per error code in `api.md` section 4 (`link_refused` split into four), English and Vietnamese, under 20 words each.
- `.agents/docs/product/CLAUDE.md`: index line for `messages.md`.

## Decisions I made

- Step 2 events line also lists `run.finished` and `upload.refused`, which `events.md` ties to step 2. Undo: delete the two names.
- Step 6: AI usage is a usage-table row, not an event, per `events.md` section 4. The line says so.

## Pushback

None.

## Things in `events.md` and `api.md` that look wrong

- `cv.read` has `pages_unreadable` besides `pages_image`. Step 2's sum (read + image = pages in file) leaves unreadable-font pages out. Either fold them into "image" or the sum needs a third term.
- `cv.failed` is written only at P4, but step 2 run items also fail (`fail_code`). Step 2 may need it.
- `file_too_large` says "over 95 MB", but the job file route has a 10 MB limit. The message avoids the number.
- No error code for a second answer on the same person (`api.md`: "once per person") or for a guest asking for an original (404). They fall under `not_found` or `link_refused`.
- `bad_request` and `outside_system_down` need a filled-in field or system name in the message.

## Needs from other roles

- Architecture: answer the `pages_unreadable` and `cv.failed` points above.

## For the owner's inbox

None.
