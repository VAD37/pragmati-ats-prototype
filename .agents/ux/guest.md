# Contract: Guest view (the client's page) · `/r/#code` · `web/src/screens/guest/Guest.tsx`, `web/src/i18n/share.en.ts`

- **Persona:** P3 Olivia, client hiring manager; no account, unmanaged laptop, leaves after 2 clicks if blocked (DR 3.2).
- **Came to:** see the candidates for her role and say yes, maybe or no.

## Tier 1 (≤3)
1. "Shortlist for **DevOps Engineer, Platform Team** from Silico, 3 people. Answer by 16 Dec."
2. Person 1 of 3: role, years, what the CV shows against each must-have (met / short / not found, with the quoted line).
3. **Yes / Maybe / No** + optional comment + primary **"Send answer"**.

## Next stage
- Password screen: one field + "Open the shortlist" (budget **2**). Per person: pick (1) + send (1); after sending, the next unanswered person comes into view by itself. All answered → thank-you line.

## Secondary actions (≤2)
- "Read the CV" (cleaned text) per person. "Skip to the answers".

## Tier 2
- Work history, more CV lines ("Show more").

## Never shown to this persona
- Anonymous link (Silico): name, photo, email, phone, profile links, employers, ID numbers, pay, addresses. Masked link (Carbon Bank's manager): the name and role history show by design; email, phone, links, ID number and pay never. The page renders what the server sends and adds nothing. The recruiter's notes, tags, fit decisions or Actions. The AI fit label as a verdict (she judges the evidence; the recruiter already did the sorting). Other jobs, other clients, internal ids, "ref". Nothing from the candidate contact block (no-leak test).

## After each action
- Password right → page in under 1 s. Wrong: "This link or password did not work. Check both, or ask for a new link." (exists). Send answer → "Answer sent for Person 1. Person 2 of 3 next." Last one → "All answered. Thank you. The recruiter takes it from here." (exists).

## States
- Loading: "Loading the shortlist". Ended / taken back / locked: one sentence + "Ask the recruiter for a new one" (exists). Nobody on it: "Nobody is on this shortlist right now." Offline: exists.

## Words
- Use: "Yes / Maybe / No" (rename "Hold" to "Maybe" on this page only; Loxo uses the same three, see research.md), "Person 1", "Send answer". Banned: "anonymous level", "masked", "token", "shortlist id", "band", "AI score".
