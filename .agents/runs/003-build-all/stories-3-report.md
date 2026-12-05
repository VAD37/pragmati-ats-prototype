# stories-3 report (row 57, step 8 for Northwind)

Cause: test fault. Page (`web/src/screens/AiCheck.tsx` line 82) prints "{kept} of {total}" when the round's hidden_total > 0, else "None in this set". Northwind's golden set holds no hidden-instruction CV.

Fix (`tests/story/s08.ts`, 42be965): the line under the heading "CVs with a hidden instruction" is read off the page. If the API's round has hidden_total > 0, it must start with "{kept} of {total}" (pilots: a missing or wrong count fails). If hidden_total is 0, it must start with "None in this set" and show no "N of N". No client name in a condition. The API check (kept equals total) is kept.

Proof: local stack `stories3` (scratchpad compose copy, port 8097, AI_MODE=mock, reset then seed-demo). Step 8, three clients:

- PASS carbon 8: 1 rounds stored, last round 1: same fit 60%, golden set 5 pairs by expected_bands, hidden-instruction CVs kept 1 of 1
- PASS silico 8: 1 rounds stored, last round 1: same fit 100%, golden set 4 pairs by expected_bands, hidden-instruction CVs kept 1 of 1
- PASS northwind 8: 1 rounds stored, last round 1: same fit 66.7%, golden set 6 pairs by expected_bands, hidden-instruction CVs kept 0 of 0

Left: Northwind step 5 failed in the 1-8 run here ("Strong fit count on the page: got 0, want 1"); not this task, the stack had been seeded by seed-demo before the story ran. Stack removed with `down -v`.

## Follow-up: Northwind step 5 (got 0 strong, want 1)

Answer: (a), my run order. In the first run I ran `scripts/seed-demo.mjs` (the P5 demo seed: uploads, scoring, shortlist) on the stack before the story; the story expects the stack as the reset leaves it. Step 2 showed it: 29 CVs counted (some already held), step 5 then saw a different band mix.

Proof: clean `reset` (`init reset`), no seed-demo, `node tests/story/run.ts http://localhost:8097 --client northwind --step 1-5`: steps 1 to 5 all PASS; step 5: "49 CVs in four bands (strong 1, good 4, partial 0, low 44), 96 quotes all found in the CV text ... AI-rejected 0, 49 scoring events". Not the product (b, c), not the test (d). Stack removed with `down -v`.

Correction (the gate's own order, at a364120 tree: reset, seed-demo exit 0, then `--client northwind --step 1-5`, nothing else on the stack): all PASS; step 5 "49 CVs in four bands (strong 1, good 4, partial 0, low 44), ... si-015 (hidden instruction) has band low". So (a) above was wrong: seed-then-story passes, as on live.
The one earlier fail is not reproduced (2 passes out of 3 runs, same order). Its screenshot (`.agents/local/stories/2026-12-05T00-08-18/northwind-5-fail.png`) shows the job page with 18 CVs, strong 0, good 1 while the API held 49 and strong 1: the page lagged the API past the test's 6 s retry, on a cold stack just built, with other stacks running on the machine. Cause not proven; if it recurs, check the job page's counts against `/api/jobs/<id>/applications` right after a run. No product or test change, no issues row.
