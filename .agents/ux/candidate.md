# Contract: Candidate panel and contact · quick look over `/jobs/:id`
Files: `web/src/screens/job/QuickLook.tsx`, `job/actions.tsx`, `job/CvReader.tsx`, `web/src/i18n/en.ts`. **Contact block: in progress by another builder (with a guest no-leak test); this is its contract.**

- **Persona:** P1 Huy, has picked the strongest name in the list.
- **Came to:** decide "call or not", then reach the person. Lam: "add this person to the short list and then … send an email or communicate with them" (S7 01:55). Ken: after Add to shortlist, show the contact details (S7 01:57).

## Tier 1 (≤3)
1. Name, title, years, fit label, and **why** in one line ("Meets 5 of 6 must-haves. Short: Linux administration.").
2. Must-haves with the line quoted from the CV and its page; a years must-have shows numbers: **"Needs 16 years in DevOps · CV shows 3.2"**.
3. Primary **"Add to shortlist"**; once on it: the **contact block** (email, phone, each with "Copy"; "Email Khoa" opens the mail app with the job title as subject). While this panel is open it owns the one primary; the shortlist bar's send button is plain. Toasts sit in the top strip and never cover a content row.

## Next stage
- Add (1) → contact block appears in place within 1 s → "Email Khoa" (1) or "Next: send the shortlist" link → send dialog. Budget **2**.

## Secondary actions (≤2)
- "Read the CV" (tab). "Actions" menu (move fit up or down, hold, reject with reason, note, tag, take off shortlist).

## Tier 2
- Nice-to-haves, pages read, where the CV came from and consent date, work history, "Also on" other jobs.

## Never shown to this persona
- Contact details **before** shortlisting (data kept to the need, Decree 13; bias guard while judging). "ref B6B178", criterion ids, quote line ids, model or cost. A quote that is not evidence (a town name quoted for a years must-have): show "No line found" instead.

## Never shown to anyone else
- The contact block never reaches the guest page, its API or the shared CV text (guest no-leak test).

## After each action
- Add → button becomes "On the shortlist ✓", toast "Khoa is on the shortlist (2).", contact block slides in with "Next: email Khoa, or send the shortlist to the client." Copy → "Copied." Take off → contact block goes, "Khoa is off the shortlist."
- No email in the CV → "No email in this CV. Phone: …" or "No contact details found in this CV. Read the CV."

## States
- Loading: three grey lines under the head. Error: "This CV did not load. Try again." Done: n/a.

## Words
- Use: "Add to shortlist", "On the shortlist", "Email", "Copy", "Needs … · CV shows …". Banned: "quick look", "partly", "not_checked", "likely: <tag>", "ref".
