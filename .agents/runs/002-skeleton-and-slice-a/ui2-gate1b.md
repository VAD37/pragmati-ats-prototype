Gate 1 rerun (b), UI pass, round 002 wave 2

Work checked: commits 168c0ca (web/src, decisions.md, ui-style.md, checks/ui.md) and 7906c7b (report only), read as they stand in the working tree. Sources read: docs/feedbacks.md, docs/_old_feedback, .agents/DONE.md (defaults 60 to 66, 68, 71), .agents/decisions.md, .agents/platform-core.md, db/seed files, app/api/session.py.

Note on the owner's file: `docs/feedbacks.md` in the working tree now holds only the sign-in line ("Demo signin page: I dont remember name ... why would I care about 10 different people workflow, views"). The older lines moved to `docs/_old_feedback` (untracked). I read both. The newest owner line is the sign-in one.

## Part 1: the 4 items the first gate failed

1. Unit words from data (first gate fail 1): fixed on the UI side, open on the back end.
   - `web/src/ui/brand.tsx` lines 29 to 59: `unitWord` reads `u.kind_label` and `u.kind_label_plural`, else the kind as sent. The `UNIT_WORD` list is gone. `grep -rniE "branch|department|client pod" web/src --exclude-dir=fake` finds the words only in `types.ts` comments, in `brand.tsx` comments, and in one regex in `NewJob.tsx:30` (see Note 1).
   - `web/src/fake/server.ts:39` carries the labels for fake mode. `decisions.md` has the row "Unit words come from data".
   - Open: `grep -rn kind_label app db` finds nothing. The real back end does not send the labels. Live screens will show "head office" and "pod" (the kind as sent), not "department" and "client pod" (DONE 62). The report says this under "Still asked of the back end". Not a UI fail; the back end owner needs to send them.
2. Result marks under 14 px (first gate fail 2): fixed. `web/src/styles.css:229` (`.mark`, 22 px, font-size 14 px) and `:375` (`.marks .mark`, 20 px, font-size 14 px). Every font-size in styles.css is now 14 px or more (14, 17, 19, 28, 40).
3. "about a minute" (first gate fail 3): fixed. `web/src/screens/NewJob.tsx:315` now reads "the AI drafts the criteria from the text, and you check them." `web/src/screens/job/CriteriaReview.tsx:123` now reads "This page updates by itself." `grep -rniE "about a minute|minute" web/src` finds only the relative-time formatter in `ui/kit.tsx:41`, `idle_minutes` in `types.ts`, and a time format in `kit.tsx:45`. (One more: "Try again in a minute." in `api/client.ts:72`, the back end owner's file, an error line, not a number.)
4. Unlogged agent-set details (first gate fail 4): fixed. `decisions.md` rows added by the UI: 40-character minimum (`NewJob.tsx:20` MIN_TEXT), 3 must-haves per card (`NewJob.tsx:22` CARD_MUSTS), Settings caps 6 / 5 / 5 (`Settings.tsx:28, 37, 43`), 20-job "New" memory (`job/steps.tsx:25`), 400 ms flash and 600 ms change flag (`ui/motion.tsx:21, 74`), the three ambient loops, the tagline dropped (`shell.tsx`: the "Hiring, on Pragmati" line is gone), the position rule, the unit labels. Values in the code match the rows.

## Part 2: new changes of 168c0ca and 7906c7b

Check 1, traces
- 5. New job asks "Which budgeted position does this job fill?" on every path for a client with an HR system, required, unit from the position (NewJob.tsx:77 to 90, 168 to 190) | DONE 66 "or the HR position (bank)"; decisions.md row "New job: when the client has an HR system ... every path"; the rule is the bank module's (`app/modules/carbon`, per the row) | pass. The condition is data: `me.client.hr_system` or a non-empty positions list. No client name or code.
- 6. Editable "Job title" field on New job, pre-filled from position or template | docs/_old_feedback "Why I cant edit Job description? where is job title"; DONE 79 (editable title); decisions.md row | pass
- 7. Server refusal shown beside the field it names, input kept (NewJob.tsx fieldOf, errFor) | DONE 66 "one clear next action"; logged in the decisions.md row | pass (see Note 1)
- 8. Hint "Pay is never sent to the AI." (NewJob.tsx, unchanged text, moved) | decisions.md AI row "pay is removed from job text by clean_job_text" | pass
- 9. "The HR system is not answering ... Reload the page to try again." | error line, no source needed; adds no scope | pass
- 10. Sign-in fold "See it as another role", with each other person's "can" line (SignIn.tsx:85 to 117) | contradicts DONE 60 and docs/feedbacks.md (see Fails 1) | FAIL
- 11. Sign-in lede "Each one opens as its demo lead, who sees everything and can do every step." (SignIn.tsx:51) | DONE 60 now says "a recruiter with a real-sounding name", not a "demo lead" | FAIL (Fails 1)
- 12. "Settings" nav, read-only page | DONE 63, 68 | pass (unchanged apart from the unit title)

Check 2, untraced details a user does not see
- 13. Every constant the first gate named is now in decisions.md (Part 1, item 4). No new unlogged constant in 168c0ca: `maxLength={120}` on the job title input (NewJob.tsx, title field) | not in decisions.md | minor; the AI contract caps a stored title at 80 characters, the form allows 120. Logged as Note 2, not a fail (it adds no scope and the back end refuses an over-long title).

Check 3, contradictions
- 14. DONE 60 (revised in bba2cce, after the UI pass was written): "There are no sign-in personas and no list of other roles." The fold in SignIn.tsx is exactly a list of other roles, with a persona line each. decisions.md row 4 Dec "DONE.md defaults 60, 62 and 64 revised ..." says "The fold of other roles I set earlier today is withdrawn". The newest owner line says the same ("why would I care about 10 different people workflow, views"). | FAIL (Fails 1)
- 15. The "Switch client or role" button (shell.tsx:53) | "or role" refers to the withdrawn personas | part of Fails 1; the words "Switch client" would pass.
- 16. "team" on screens: `grep -rniE "team" web/src --exclude-dir=fake` shows one hit: "Platform Team" in `web/src/fake/data.json`, a job title from the fixtures. None in code. | DONE 62 | pass
- 17. "demo" on screens: the sign-in page only. `SignIn.tsx:49` "Pragmati demo", `:51` "demo lead", `:122` "Demo sign-in. The real product would use each client's own sign-in." DONE 71 lets the sign-in page say this is a pilot; "Pragmati demo" and "Demo sign-in" are on the sign-in page, so I count them as allowed by the letter of 71 but the better word is "pilot". "demo lead" is the persona name and is part of Fails 1. No "demo" on any other screen in `web/src` code.
- 18. Seed data the UI does not own that reaches screens: `db/seed/020_users.sql` still names two users "Carbon Bank demo lead" and "Silico demo lead" with titles "Demo lead: every team, every pod ..."; `app/api/session.py:104` writes "Sees every team". These break DONE 62 and 71 in real mode. Not the UI's fault; the general-core pass (core-brief.md) is said to replace the users and the back end owns `can_line`. The fake server (`web/src/fake/server.ts:49, 55`, UI's file) copies the same "demo lead" name and title into fake mode, which would go once the fold goes.
- 19. Body 16 px, nothing under 14 px, contrast: styles.css has no font-size under 14 px. The 5.0:1 low contrast in the report (Silico accent on white) meets the 4.5:1 line. Pass; I did not re-measure.

Check 4, silent areas
- 20. The title field, the budgeted-position question and per-field errors fill a silent area (the form's shape) but each traces to DONE 66, 79 or a logged decision. No theme switch, language switch, bell, tag search, import or other later-slice feature was added. | pass

Check 5, platform core
- 21. `grep -rniE "carbon|silico|ten_" web/src --exclude-dir=fake`: 0 hits in code. `web/src/screens/Activity.tsx:16` has a label map with the role codes `bank_manager` and `client_manager`. It is a label lookup, not a condition on a client, and the codes come from the seed. | note, pass
- 22. Conditions on a client in `web/src` outside fake/: none. `NewJob.tsx` branches on `client.hr_system` or the positions list, which is data. | pass
- 23. Inside fake/: `BRAND` keyed by `ten_carbon_bank` and `ten_silico_vn`, `unitKind` branching on `ten_silico_vn`, `KIND_LABEL`, and the new `hr_system` rule at `server.ts:171` mirror what the real back end and bank module do. Allowed by the scan rule; must not move into the core. | note, pass

Check 6, slice order
- 24. Nothing from a later slice was added in these two commits. | pass

## Notes

1. `NewJob.tsx:27 to 33` `fieldOf` matches server messages with words like "position", "template", "branch|department|pod". It couples the screen to the back end's wording and holds a short word list. Not a source drift. If the back end sends a field name with the error, use that.
2. Title form limit of 120 versus 80 in the AI contract: pick one, log it.
3. The report says the live sign-in cards show logos once the back end sends them (`268d570`). Not re-run here.
4. The first Gate 1 passed the fold because DONE 60 then asked for it. Section 5 of DONE.md and decisions.md changed in bba2cce, so this is a new fail from a newer source, not a missed one.

## Fails

1. `web/src/screens/SignIn.tsx` lines 51, 85 to 117 (and `web/src/shell.tsx:53`, `web/src/fake/server.ts:49, 55`): the fold "See it as another role" lists the other users with a persona line each, the lede says each client opens "as its demo lead", and the shell button says "Switch client or role". DONE 60 (revised) says one click signs in as the client's one recruiter, "no sign-in personas and no list of other roles", and `decisions.md` says the fold is withdrawn; the owner's newest line in `docs/feedbacks.md` asks why anyone should care about many people and views. Fix: remove the fold and the `others` list; the card text says what the one user can do ("can do and see everything in this client"), not "demo lead"; button reads "Switch client"; fake server names the user like a person ("a recruiter with a real-sounding name") and drops the "Demo lead" title. Sign-in page may say pilot (DONE 71).

GATE 1: FAIL (1 items)
