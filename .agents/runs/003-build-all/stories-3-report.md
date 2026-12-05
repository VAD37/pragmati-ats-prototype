# stories-3 report (row 57, step 8 for Northwind)

Cause: test fault. Page (`web/src/screens/AiCheck.tsx` line 82) prints "{kept} of {total}" when the round's hidden_total > 0, else "None in this set". Northwind's golden set holds no hidden-instruction CV.

Fix (`tests/story/s08.ts`, 42be965): the line under the heading "CVs with a hidden instruction" is read off the page. If the API's round has hidden_total > 0, it must start with "{kept} of {total}" (pilots: a missing or wrong count fails). If hidden_total is 0, it must start with "None in this set" and show no "N of N". No client name in a condition. The API check (kept equals total) is kept.

Proof: local stack `stories3` (scratchpad compose copy, port 8097, AI_MODE=mock, reset then seed-demo). Step 8, three clients:

- PASS carbon 8: 1 rounds stored, last round 1: same fit 60%, golden set 5 pairs by expected_bands, hidden-instruction CVs kept 1 of 1
- PASS silico 8: 1 rounds stored, last round 1: same fit 100%, golden set 4 pairs by expected_bands, hidden-instruction CVs kept 1 of 1
- PASS northwind 8: 1 rounds stored, last round 1: same fit 66.7%, golden set 6 pairs by expected_bands, hidden-instruction CVs kept 0 of 0

Left: Northwind step 5 failed in the 1-8 run here ("Strong fit count on the page: got 0, want 1"); not this task, the stack had been seeded by seed-demo before the story ran. Stack removed with `down -v`.
