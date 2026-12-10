# Contract: Candidate panel and contact · quick look over `/jobs/:id`
Files: `web/src/screens/job/QuickLook.tsx` (+ `data-cv-id` on the panel root for the Inspector, [inspector.md](inspector.md)), `job/actions.tsx`, `job/CvReader.tsx`, `web/src/ui/kit.tsx` (`BandChip`), `web/src/i18n/en.ts`. **Contact block: in progress by another builder (with a guest no-leak test); this is its contract.**

- **Persona:** P1 Huy, has picked the strongest name in the list.
- **Came to:** decide "call or not", then reach the person. Lam: "add this person to the short list and then … send an email or communicate with them" (S7 01:55). Ken: after Add to shortlist, show the contact details (S7 01:57).

## Tier 1 (≤3)
1. Name, title, years, fit label, and **why** in one line ("Meets 5 of 6 must-haves. Short: Linux administration."). By the row's screened-by value: `ai` → as is; `rules_only` → tag "Keyword check" and, under the why-line, "The AI did not read this CV. The fit comes from keyword rules."; `needs_person` → "Check by hand" in the fit label's place and "The AI was unsure. Read the CV, then set the fit." A changed fit reads "You: Good · AI: Strong" only for `ai`, else "You: Good · Keywords: Strong".
2. Must-haves with the line quoted from the CV and its page; a years must-have shows numbers: **"Needs 16 years in DevOps · CV shows 3.2"**. Same for every screened-by value; where the keyword rules found no line: "No line found".
3. Primary **"Add to shortlist"** (also with no fit: the recruiter decides); once on it: the **contact block** (email, phone, each with "Copy"; "Email Khoa" opens the mail app with the job title as subject). While this panel is open it owns the one primary; the shortlist bar's send button is plain. Toasts sit in the top strip and never cover a content row.

## Next stage
- Add (1) → contact block appears in place within 1 s → "Email Khoa" (1) or "Next: send the shortlist" link → send dialog. Budget **2**. No fit yet: "Actions" (1) → "Set fit: Good" (1), then the same 2.

## Secondary actions (≤2)
- "Read the CV" (tab). "Actions" menu (move fit up or down, hold, reject with reason, note, tag, take off shortlist). With no fit (`needs_person`) the move items become "Set fit: Strong / Good / Partial / Low" (same decide call, `field: band`, reason asked as today).

## Tier 2
- Nice-to-haves, pages read, where the CV came from and consent date, work history, "Also on" other jobs.

## Never shown to this persona
- Contact details **before** shortlisting (data kept to the need, Decree 13; bias guard while judging). "ref B6B178", criterion ids, quote line ids, model or cost. A quote that is not evidence (a town name quoted for a years must-have): show "No line found" instead.
- "AI" on a fit the AI did not give; the words model, prompt, mock, fallback, fault, timeout, low confidence, "Demo:", `rules_only`, `needs_person`; a confidence number.

## Never shown to anyone else
- The contact block never reaches the guest page, its API or the shared CV text (guest no-leak test).

## After each action
- Add → button becomes "On the shortlist ✓", toast "Khoa is on the shortlist", contact block slides in with "Next: email Khoa, or send the shortlist to the client." Copy → "Copied." Take off → contact block goes, "Khoa is off the shortlist."
- Set fit → "Check by hand" becomes the chosen fit label within 1 s, toast "Khoa set to Good"; the job's "wait for you" count drops by 1.
- No email in the CV → "No email in this CV. Phone: …" or "No contact details found in this CV. Read the CV."

## States
- Loading: three grey lines under the head. Error: "This CV did not load. Try again." No fit yet: as tier 1 for `needs_person`. Done: n/a.

## Words
- Use: "Add to shortlist", "On the shortlist", "Email", "Copy", "Needs … · CV shows …", "Keyword check", "Check by hand", "Set fit". Banned: "quick look", "partly", "not_checked", "likely: <tag>", "ref".
