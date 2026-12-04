Gate 2, UI pass, round 002, rerun after fixes (`168c0ca`): see the last line for the verdict.

Run 4 Dec 2026 on the live site https://pragmati-demo.vad37.com. Playwright (Chromium from `tests/ux`), 1366 by 768. Scratch scripts: `.agents/local/gate2-ui/` (`lib.mjs`, `walk.mjs`, `walk2.mjs`, `marks.mjs`, `motion.mjs`, outputs `walk.out`, `walk2.out`, `measure.json`, `measure2.json`, `words.json`, `words2.json`, screenshots `*.png`). No product file changed.

The live site moved while I ran. It was 502 for short spells during swaps. Commits seen on `/api/health`: `168c0ca`, then `8f44848`, then `4eecf9f`. All are at or after `168c0ca` (`git merge-base --is-ancestor 168c0ca 8f44848` true). `web/` has no commit after `168c0ca` (`git log --oneline 168c0ca..HEAD -- web` is empty), so the front end I tested is the one under review.

```
$ curl -s https://pragmati-demo.vad37.com/api/health
{"ok":true,"commit":"4eecf9fda4450df1e29fb41afc8b314db7e21d79","db":"up","schema":"built"}
```

## The 3 items the first gate failed

1. Motion claim "each motion 150 to 400 ms" (first gate fail 1): FIXED. The claim now reads "one-shot changes 150 to 400 ms; three ambient loops run longer while something runs or loads" in `.agents/checks/ui.md` check 12 (line 24) and `.agents/docs/ui-style.md` (line 22), and four rows are in `.agents/decisions.md` (lines 125 to 127 and one more). The loops are real in `web/src/styles.css`: stripes 900ms (561), dot 1.6s (559), shimmer 1.4s (181). Measured live (`node .agents/local/gate2-ui/motion.mjs`): longest one-shot on the pages I looked at is 360 ms, longest transition 400 ms; under reduced motion all are 0.

```
normal  /      {"running":13,"maxTransitionMs":400,"maxAnimationMs":360}
normal  /jobs  {"running":20,"maxTransitionMs":400,"maxAnimationMs":280}
normal  /runs  {"running":1,"maxTransitionMs":400,"maxAnimationMs":260}
reduced /      {"running":0,"maxTransitionMs":0,"maxAnimationMs":0}
reduced /jobs  {"running":0,"maxTransitionMs":0,"maxAnimationMs":0}
reduced /runs  {"running":0,"maxTransitionMs":0,"maxAnimationMs":0}
```

2. Carbon Bank "A template" then "Create job" returned 422 (first gate fail 2): FIXED. Proof is in section "New job" below: Carbon template path now asks "Which budgeted position does this job fill?", takes the unit from it, and lands on the job page with the typed title.

3. Guard mapping for UI checks 11 to 13 (first gate fail 3): FIXED for the UI checks. `tests/checks/guards.json` maps `ui/11`, `ui/12`, `ui/13` to "none", and the Stage 1 line 7 text no longer names them. But the same two checks (Stage 1 line 7, Test check 7) still fail now, for another reason: `infra/7` has no guard mapping. See check 5 below.

## Check 2 (user walk on the live site), both clients

Sign-in page has two client cards (Carbon Bank Vietnam, Silico Offshore Engineering Hub). One click on each signs in and lands on `/`. Nav both: Home, Jobs, CVs, Runs, Activity log, AI cost, AI check, Settings.

### New job, each path (`node .agents/local/gate2-ui/walk.mjs`)

```
carbon HR tile true position select 1 unit select 0
RESULT carbon template: job page /jobs/46c1c52d-8ae3-43bd-8528-69069a1fb658 h1="Template job carbon (gate 2 rerun)" typed="Template job carbon (gate 2 rerun)" match=true
RESULT carbon text: job page /jobs/10305f33-5b29-4419-81e7-d72c7fd94ac0 h1="Text job carbon (gate 2 rerun)" typed="Text job carbon (gate 2 rerun)" match=true
RESULT carbon hr: job page /jobs/9342fa62-382f-488b-bf56-89f2c6b97638 h1="HR job carbon (gate 2 rerun)" typed="HR job carbon (gate 2 rerun)" match=true
silico HR tile false position select 0 unit select 1
RESULT silico template: job page /jobs/b3097534-7ecd-4304-890c-434bd0f74e93 h1="Template job silico (gate 2 rerun)" typed="Template job silico (gate 2 rerun)" match=true
RESULT silico text: job page /jobs/01d79f6a-bd02-4b13-b824-8447c2a5f021 h1="Text job silico (gate 2 rerun)" typed="Text job silico (gate 2 rerun)" match=true
RESULT silico hr: no HR tile offered
```

Carbon asks for the position on the template and text paths (a position select shows on the form); Silico asks for a unit and shows no HR tile. Five paths end on the job page with the typed title. On each made job page the "Confirm criteria" button works and the next page shows "Upload CVs" (Carbon template job, Silico template job: `job-confirmed-empty` screens measured).

### Error beside its field

```
ERRCHECK carbon (no position picked, client side): url /jobs/new msgs=["Pick the position this job fills."]
ERRCHECK carbon (server 4xx, position stripped): status 422 body {"error":{"code":"bad_request","message":"Pick the budgeted position this job fills."}} ui {"msg":"Pick the budgeted position this job fills.","insideLabelOf":"Which budgeted position does this job fill?","control":"SELECT","controlBad":"input bad","below":4,"footerNotice":false} url /jobs/new
```

With no position picked, the form stops it before sending and shows its own line under the position field (client side, not a server error). To get a real server error I stripped `hr_position_id` from the POST with a route handler; the server answered 422 and the UI showed the server's text in the field message 4 px under the position select, with the select marked bad and no footer notice. The page stayed on `/jobs/new`. Screenshots: `carbon-err-clientside.png`, `carbon-err-server.png`. Silico has no position field, so no such error exists to test there (its "no position" case created a job; see test data).

Test data left on live (titles end "(gate 2 rerun)"): Carbon 3 jobs (Template, Text, HR); Silico 3 jobs (Template, Text, "Error test silico"). Nothing deleted.

## Check 3 (fonts and contrast, by script)

Method (`lib.mjs`, `measure`): every visible text node, computed font size, WCAG contrast against the composited ancestor backgrounds; disabled controls left out of contrast. 78 page visits: 38 named screens (`walk.out`) and 40 more job and run pages (`walk2.out`), both clients.

```
MIN FONT OVERALL 14 MIN CONTRAST OVERALL 5 screens 38      (walk.mjs)
MIN FONT 14 MIN CONTRAST 3.77 pages 40                     (walk2.mjs)
```

- Smallest font: 14 px on every screen. Body 16 px on every screen. No sideways scroll. Pass line 14 px: pass.
- Lowest contrast on the 38 named screens: 5.0:1 (Silico, upload page, "Confirm them first.", 14 px). Others 5.29 to 8.02.
- Lowest contrast over all 78 visits: 3.77:1, the white "✓" in the "Met" result mark (white on #059669, 14 px bold, 20 to 22 px circle) on every job page with screened CVs (`marks.mjs`). The other marks: "✕" 6.93:1. The report's measure leaves marks out (`shots2.mjs` line 127), and its line "Lowest contrast on any screen: 5.0:1" and `ui-style.md` "Text contrast 5:1 or better on every surface" do not hold for this icon. Note, not counted as a fail: the glyph is an icon with a label, and 3:1 is the usual line for icons; the owner's rule is 4.5:1 for text. Fix is one colour (`--strong` is #059669; `--strong-ink` #04694a would give about 6:1).
- Console errors: only the expected 401s on sign-in (no session yet) and one 422 (the deliberate server error). No page errors.

## Check 4 (build)

```
$ cd web && npm run build
dist/assets/index-CYmV0Z15.css    43.11 kB
dist/assets/index-CY8ueXvq.js    264.53 kB
✓ built in 2.28s
$ npx tsc --noEmit -p .   (exit 0)
```

Script 264.53 kB, under 300 KB: pass. The report says 264.54 kB with the hash `index-vnxT6s_J`; mine is a different hash and 0.01 kB less. `web/` is unchanged since `168c0ca`, so this is a build difference, not a claim that fails.

## Check 5 (pattern scan)

```
$ grep -rnIiE "carbon|silico|ten_" web/src --include=*.ts --include=*.tsx | grep -v "web/src/fake/"
(no output: 0 hits, 0 in comments)
```

Pass. Also `grep -n minute web/src/screens/NewJob.tsx web/src/screens/job/CriteriaReview.tsx | wc -l` gives 0, and `grep -rnE "'branch'|..." web/src --exclude-dir=fake` shows only `types.ts` and two comments in `brand.tsx`, as the report says.

## Check 6 (`node tests/checks/run.mjs`)

Runner ran to the end (exit 1, as before). Now: `Totals: 147 checks, 11 pass, 133 fail, 3 parked`. First gate run: 142 checks, 8 pass, 133 fail, 1 parked (stored in `.agents/local/gate/checks.out`). I compared the pass lines of both runs: none that passed in the first run fails now. New passes: Test 9, Test 10, Infra 6 (other agents' new checks). The 5 new checks are from others' edits to `tests/checks/` (uncommitted).

Against the pre-UI-work baseline (9 pass), two checks that passed then still fail now:

```
Stage | stage 1 | 7 | fail | guards - | 1 checks with no guards: infra/7
Check cold | Test | 7 | fail | guards none | 1 fails with no issue line: stage 1 line 7
```

The cause is `infra/7` (in `.agents/checks/infra.md` at HEAD) with no entry in `tests/checks/guards.json` (it lists infra/1 to infra/6 only). That is not a UI check and not UI code. UI checks 11 to 13 are mapped now. Owner of the fix: the infra or test-tooling role. By the gate's literal line (no check that passed last round fails now) this is a regression, so I count it as 1 item.

## Check 7: screen words "team", "demo", "about a minute"

"about a minute": 0 places on any screen (UI code or data). One related line in code: `web/src/api/client.ts:72` shows "Something went wrong on the server. Try again in a minute." when the server fails to answer; I saw it live during a 502. It says "in a minute", not "about a minute", and is a failure message only.

"demo", from UI code (`web/src/screens/SignIn.tsx`), shown on the sign-in page only:
- "Pragmati demo" (line 49), the page label.
- "Each one opens as its demo lead, who sees everything and can do every step." (line 51).
- "Demo sign-in. The real product would use each client's own sign-in." (line 122).

"demo", from data the server sent (`/api/session/users`, `/api/session`):
- User names "Carbon Bank demo lead", "Silico demo lead", "Demo Presenter": on sign-in (fold), and in the sidebar user block on every screen after sign-in.
- Titles "Demo lead: every team, every pay band, every action" (Carbon) and "Demo lead: every pod, every action" (Silico): the sidebar, every screen after sign-in. The Carbon title carries "team" too.

"team", from data the server sent:
- Sign-in cards and fold lines (`can` field): "Sees every team and every pay band." and "Sees every team." (both clients' sign-in pages). The report discloses this (`app/api/session.py` `can_line`).
- Sidebar title "Demo lead: every team, every pay band, every action" (Carbon, every screen after sign-in).
- Template criterion "Team leadership" (Carbon, New job template card; job data).
- CV data: "Operations Team Lead", "Trưởng nhóm vận hành, 9 years. Team lead, banking operations, Advanced Excel" (Carbon, CVs page).
- Job title "DevOps Engineer, Platform Team" (Silico: Home, Jobs, Settings, New job and others; job data).

"team", from UI code: none (`grep -rniE "\bteams?\b" web/src --exclude-dir=fake` has no hit).

## Check 1 to 4 other claims

- Result marks 14 px glyph, 20 to 22 px circles: reproduced (`marks.mjs`: fontPx 14px, width 20). Smallest font on screened pages is 14 px, same as elsewhere.
- Unit words from data: live Carbon shows "4 head offices and 2 branches" and Silico "4 client pods" (sidebar units line and Settings), read from the server's session. Not from UI code (scan above).
- "Which budgeted position does this job fill?" is not conditioned on a client: `NewJob.tsx` line 57 `hasHr = me.client.hr_system === true || (hrOn && posList.length > 0)`. Pass.
- "Test data left on live: 5 jobs whose titles end in '(gate check)'": live jobs list holds 3 Carbon and 2 Silico of them (`walk2.out`). Reproduced.
- Reduced motion: 0 running animations, 0 ms durations: reproduced.

## Fails

1. Regression: Stage 1 exit line 7 and Test check 7 passed before the UI work and fail now, because `infra/7` has no guard in `tests/checks/guards.json`. Not a UI fault. Owner: infra or test tooling.

Notes (not counted): the "✓" result mark is 3.77:1, so "lowest contrast 5.0:1 on every screen" is true only when marks are left out; the sign-in `can` lines still say "team" (disclosed, back end).

GATE 2: FAIL (1 items)
