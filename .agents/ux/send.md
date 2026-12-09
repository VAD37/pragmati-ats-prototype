# Contract: Send the shortlist · dialog from the job's shortlist bar (also from `/shortlists`)
Files: `web/src/screens/share/SendDialog.tsx`, `share/ShareBar.tsx`, `share/Shortlists.tsx`, `web/src/i18n/share.en.ts`.

- **Persona:** P1 Huy, shortlist ready, client manager waiting for it.
- **Came to:** get a clean, nameless shortlist to the client in one go, without 30 minutes per CV of hand-editing (clinic 00:46).

## Tier 1 (≤3)
1. **Who gets it**: "Olivia Hartley, Engineering manager, Redgum Resources" (filled from the pod's review route; exists).
2. **What she sees**, as one sentence: "No names, contact details or employers. She sees the skills and the CV lines that match the job."
3. Primary **"Send to Olivia"** (today "Send to 1 person"; name the person when it is one).

## Next stage
- Send (1) → the sent view. Budget **2** from the job page (bar button + send).

## Secondary actions (≤2)
- "Add someone" (picker). "The link works for: 3 / 7 / 14 days" (default 7).

## Tier 2
- Per-reviewer level picker (Anonymous / Masked / Original), the exact last day, "Before and after" preview, "Open Settings" for the route.

## Never shown to this persona
- The line "Identity is not hidden yet for everyone on the shortlist" and a separate "Hide identity now" step: **Send hides identity itself** (SendDialog already calls `hide()` before sending; drop the warning and the extra button). Token, code, link ids. "Delete" for removing a reviewer → "Remove".

## After each action (the sent view)
- "Sent to Olivia Hartley." Under each person, one line saying what that link shows (each link shows what that person sees). Then link and password, each with "Copy", and "The password shows only once here. The link and password messages are in your Message box." Then **"Next: her answers show on Home under Needs you."** One primary: "Done" → back to the job, whose bar now reads "Sent to Olivia, 7 days left, 0 of 2 answered".
- If a CV could not be fully cleaned: "1 person held back: their details could not all be removed. Check them." (exists as `sh.held`).

## States
- Loading reviewers: "Finding who checks this" (exists). No route: "No one is named to review for this pod. Pick someone below." Error: "Not sent to Olivia: <reason>. Try again." Empty shortlist: the bar button is disabled, dialog never opens. Sent and unchanged: the bar reads "Sent to Olivia · 0 of 3 answered" with a plain "Send again" (no primary on the bar; nothing is owed). Someone added after sending: the primary returns, "Send updated shortlist (n)". "Hide identity", "Before and after" and "Links for this job" sit behind one "More" on the bar, each with a one-line hint.

## Words
- Use: "send", "client", "no names or contact details", "link", "password", "works until". Banned: "identity hidden", "redaction", "mask level" (as a first-level word), "token", "review route".
