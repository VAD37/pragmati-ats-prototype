# Personas (who looks at our screens)

Sources: `DR` = data room (`sources/` → `case-study/pragmati-data-room/pragmati_data_room/`), `S7` = Session 7 transcript (7 Dec), `clinic` = 5 Dec check-in recruiter facts. Every screen contract names one of these three.

## P1 · Huy, Silico offshore recruiter (the demo persona)
- Who: Senior technical recruiter in one of Silico's 18 client pods; places engineers for US/EU/SG clients. Not technical about software or AI. (DR 4.2 persona 4; DR 3.2 table 1)
- Load: 50–150 CVs per role, filters changed 3–5 times per opening (DR 3.2 Flow B). Leadership wants JD-to-shortlist in under 4 hours; recruiters call that unrealistic, which is why they used ChatGPT (clinic 01:17; DR 4.2).
- Today: takes names out by hand, PDF → Word → PDF, about 30 minutes per candidate; a leak is a disciplinary matter (clinic 00:46–00:52). Ranks in Excel because the AI review is not trusted (clinic 01:07).
- Goal, in their words: "Give me the few people worth calling for this job, tell me why, let me contact them, and send the client a clean shortlist today."
- After picking the best one: "add this person to the shortlist and then … send an email or communicate with them, within this application" (Lam Phan, S7 01:55).
- Never needs to see: AI cost, AI calls, model or prompt names, "mock", run or row ids, consent mechanics, internal stage names (read / identity hidden / screened), activity log, operations, modules.

## P2 · Khanh, Carbon Bank recruitment ops (the weak-machine check)
- Who: Lead recruitment ops coordinator, 7 years in bank talent ops, careful power user. (DR 4.2 persona 3)
- Machine: locked-down Citrix thin client, 8 GB, Chrome 124, **1366×768**; session times out after 15 minutes idle; intolerant of many tabs and stacked modals (DR 3.2 table 1). Citrix time-out is one reason recruiters fall back to Excel (clinic 01:07).
- Load: Friday 14:00–17:30 batches of more than 25 CVs that used to freeze or time out (DR 3.2 Flow A).
- Goal, in their words: "Drop in the Friday batch, see that nothing got lost, and get back to my other work."
- Never needs to see: the same list as P1, plus anything that needs a second tab or a modal on top of a modal.

## P3 · Olivia, the client's hiring manager (opens the share link)
- Who: Engineering manager at a US/EU client of Silico (or a Carbon Bank risk or branch reviewer who has no HR seat). Unmanaged laptop, no Pragmati account. (DR 3.2 table 1; DR 4.3c UXR-04)
- Behaviour: leaves within 2 clicks if a login wall or a 403 shows (DR 3.2 table 1). Wants a scoped read-and-answer view, not a tool (DR 4.3c).
- Goal, in their words: "Show me the candidates for my role, without the noise, and let me say yes, maybe or no in a minute each."
- Never sees: candidate name, photo, email, phone, profile links, employers, ID numbers, pay (Silico identity rule, clinic 00:46); other jobs or other clients; AI cost, bands as a verdict, anything about the recruiter's internal notes.

## Rule that binds all three
AI scores, a person decides (the one aligned decision, clinic 00:00–00:02 and 01:33). Every screen says what the AI found and leaves the call to the person.
