# Gate 4 run 3 (narrow)

## Verdicts

not run

## Runs

Step 1 (05:41 Vietnam time): `GET /api/health` -> commit 891388ea49fd4e37932566fb2613208246710d44 (pinned). Reset (last line "reset done: spool files removed 0, mocks cleared, stored AI replies kept 2296"), 45 s wait, seed exit 0 ("ok ... in 82 s"). Scratch `.agents/local/gate4-r3/`.

Step 2 (stories on live at 891388e, `.agents/local/gate4-r3/story-*.log`, UTF-16):
- Carbon Bank 05:43 to 05:53: PASS 1-3, 5-18, P1, P2, P3, P5; SKIP P4 (by rule); FAIL 4: "identity-hidden events equal CVs read in run 73587795: got 28, want 29". 502 answers in the log: 0.
- Silico (reset+seed first) to 06:05: PASS 1-18, P1, P2, P3, P5; SKIP P4; no FAIL. 502 answers in the log: 0.
- Must steps passing for both pilots: 21 of 23 (step 4 fails on Carbon; P4 skipped on live by rule). Run 2 was 22 of 23.
- Northwind: running at time of writing.

## Examples

not run

## Left

not run

## not run

not run
