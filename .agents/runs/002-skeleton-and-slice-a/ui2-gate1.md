Gate 1, UI pass, round 002: FAIL

Work checked: commit 42f58dd (web/src, web/public/brands, .agents/docs/ui-style.md). Sources read: docs/feedbacks.md, docs/features.md, docs/guide.md, DONE.md section 5 (defaults 47 to 70), decisions.md, platform-core.md, STATUS.md, db/schema.sql and db/seed/030_settings.sql (for the brand and unit-kind lookups).

Items (item | source line | result)

Check 1, traces
1. Sign-in: two large client cards, one click opens as that client's demo lead | docs/feedbacks.md "Silico, Carbon bank login should have single user"; DONE 60 | pass
2. Demo lead user "<Client> demo lead", title "Demo lead: sees everything, may do everything" | DONE 60 | pass
3. "See it as another role" fold with one "can" line per person | DONE 60, 68 | pass
4. Client logo and name in the shell header and on sign-in; accent colour on every screen | docs/feedbacks.md "where is fake logo"; DONE 61 | pass
5. Made-up logos web/public/brands/carbon_bank.svg and silico.svg, accent values #1F6F5C and #3B5BDB | DONE 61; copied from db/seed/030_settings.sql lines 15 and 27; decisions.md row "Client logos are made-up SVG files" | pass
6. Settings nav entry and Settings page (units, users, templates, sources, tags, link settings) | DONE 63, 68; feedbacks "who can edit original mock schema data live" | pass (read-only list, smaller than the source; see note A)
7. No page or action hidden by user type (canWrite removed in session.tsx); shell.tsx:47 only shows the role text as a fallback title | DONE 68 | pass
8. "Switch client or role" label | DONE 60 | pass
9. New job: template cards, pasted text, file, HR position when the client has one | DONE 66, 33, step 1 (line 131) | pass
10. Criteria source for an HR position (template or pasted text) | not in a source; logged in decisions.md "New job from an HR position" | pass
11. Lands on the job page with a four-step strip (Make the job, Confirm criteria, Upload CVs, See who fits) and one "Next:" line | DONE 66 "one clear next action"; steps follow DONE 131 to 135 | pass
12. "New" mark in the jobs list for jobs made in this tab | DONE 66 "first in the jobs list"; logged in decisions.md "Jobs made in the tab are marked New" | pass
13. "at most 8" must-have criteria | DONE 33 | pass
14. Motion: pointer glow, staggered lists, count-up, row flash, chip flip, live run stage, off under reduced motion (styles.css:568, motion.tsx:6) | DONE 65 | pass
15. Shell tagline "Hiring, on Pragmati" (shell.tsx:22) | untraced, wording only, adds no screen, user, setting or service | pass (logged as fail under check 2, see Fails 4)
16. Number on screen "about a minute" for the AI to draft criteria (NewJob.tsx:258, CriteriaReview.tsx:123) | untraced; no source or measurement in DONE.md, decisions.md or docs/ | fail (Fails 3)

Check 2, untraced details a user does not see
17. New job text minimum of 40 characters (NewJob.tsx:48) | not in decisions.md | fail (Fails 4)
18. Settings list caps 6 units and 5 templates and 5 sources (Settings.tsx:30, 39, 45), new-job memory of 20 (steps.tsx), 3 criteria shown on a template card (NewJob.tsx:182), flash of 600 ms (motion.tsx) | not in decisions.md | fail (Fails 4)
19. Demo lead is cloned from the widest admin, brand values and unit kinds patched in fake mode | decisions.md "Fake mode: a demo lead per client" | pass

Check 3, contradictions
20. Screens never say "team" | DONE 62 | pass (grep of web/src .ts, .tsx, .css, .html: 0 hits; the old `'teams'` fallback was removed in shell.tsx)
21. Unit word comes from "a setting" | DONE 62 says "the word comes from a setting"; the work takes it from a lookup table keyed by unit kind in code (ui/brand.tsx UNIT_WORD, fake/server.ts WORD) | fail (Fails 1)
22. Body text 16 px or more; nothing a user must read under 14 px | DONE 61; ui-style.md; styles.css has 16 px body | fail (Fails 2)
23. Contrast: --ink-2 8.9:1, --ink-3 6.6:1 stated in styles.css | DONE 61 "strong contrast" | pass (stated, not re-measured by me)
24. Nothing hidden by user type | DONE 68 | pass

Check 4, silent areas
25. Anything the screens show that no source or decision asked for: the "Hiring, on Pragmati" tagline and the "Pay is never sent to the AI." hint (traced to DONE 92 and 140 area: pay is stripped before the AI), no new screens, users, roles or settings | pass

Check 5, platform core
26. `grep -rniE "carbon|silico|ten_" web/src --exclude-dir=fake`: 1 hit, web/src/screens/RunPage.tsx:149, a false match on the code `no_name_found` (no client name or id) | pass
27. Conditions on a client id, code or name outside fake/: 0. SignIn.tsx uses `u.client.code` only as a grouping key; brand.tsx reads accent and logo from session data | pass
28. Inside fake/ (excluded from the grep): fake/server.ts has `BRAND` keyed by `ten_carbon_bank` and `ten_silico_vn`, and `unitKind` branches on `ck === 'ten_silico_vn'`. This stands in for the back end and is allowed by the grep rule, but it is a client branch that must not move into the real core | note, pass
29. Unit kinds `branch`, `head_office` (a bank word) in web/src/ui/brand.tsx:UNIT_WORD, matching db/schema.sql:98 CHECK | DONE 59, 70 (words are filled by settings) | see Fails 1

Check 6, slice order
30. Settings page shipped while DONE 63 says it is built after slice A and STATUS.md still lists backend slice A as running | DONE 63; STATUS.md lines 15 and 56 | pass (slice A has not failed; the owner asked for the page in feedbacks; listed as note A)

Notes
A. Settings is read-only ("Editing opens here in the next version"). That is less than DONE 63 and does not add scope. STATUS.md row 4 should be updated by the orchestrator, not by this check.
B. I did not re-measure contrast or click through screens; item 23 is the file's own claim.

Fails
1. web/src/ui/brand.tsx (UNIT_WORD, unitWord, unitLabel, unitsLine) and web/src/fake/server.ts (WORD): the words "branch", "department", "client pod" are hard-coded in the UI by unit kind, while DONE 62 says the word comes from a setting. Fix: add a per-client unit-words setting (or a word column on the unit kind) sent in the session, use it in unitWord, keep only the neutral "unit" fallback in code; or log the lookup in decisions.md as an agent-set default with the reason and the undo.
2. web/src/styles.css:230 (`.mark` glyph 11 px) and :376 (`.marks .mark` glyph 9 px): the met / partly / not-found result marks shown on each CV row (Screened.tsx:290) and in the quick look (QuickLook.tsx:119) are under 14 px, and DONE 61 says nothing a user must read is smaller than 14 px. Fix: raise the glyphs to 14 px or more (the circle to match), or show them as 14 px text labels, or log why they are decoration only (the row-level one is aria-hidden; the quick-look one carries the result).
3. web/src/screens/NewJob.tsx:258 and web/src/screens/job/CriteriaReview.tsx:123: "about a minute" is a number no source or measurement gives. Fix: remove it ("The AI is drafting the criteria") or take it from a measured draft time with the source cited.
4. decisions.md is missing agent-set details from this pass: the 40-character minimum for pasted text (NewJob.tsx:48), the list caps in Settings.tsx:30, 39, 45 and NewJob.tsx:182, the 20-job "New" memory (steps.tsx), the 600 ms flash (motion.tsx), and the "Hiring, on Pragmati" tagline (shell.tsx:22). Fix: add one row each (or one row listing them) with the reason and how to undo, or remove the tagline.
