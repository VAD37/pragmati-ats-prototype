# Text budgets and gate hooks. `DESIGN.md` (repo root) is the design system and wins on look: worlds, tokens, placement, breakpoints.

Owner: `designer` agent. Owner, 9 Dec: "a theme of minimalist modern for all UX, UI text design"; "a few text is way better than 20 words bloat". Kept at 45 lines (GATES W5).

## Gate hooks
- Gate hooks kept: every `data-testid`, `.readline`, `.sb-status`, `.import-panel`, `.import-row`, `.btn`, `.primary`, `.outline`, `.hint`, `.notice`.

## Text rules (the writer works to these)
- T1 A heading is ≤3 words. A button is ≤3 words plus a number, verb first.
- T2 No paragraph under a heading except on an empty state. A hint is ≤6 words; a longer explanation goes into a tooltip or shows only on an error.
- T3 A status line leads with the number and is ≤6 words ("12 of 49 ready").
- T4 Sentence case; no full stop on a label; no "please", "successfully", "simply"; a hint never repeats its heading.
- T5 A toast is ≤8 words.
- T6 Never cut: a number the persona needs, the reason behind a fit band, recovery text on an error ("Nothing was lost"), or the privacy facts on the send and guest screens (shorten them, keep the fact).
- T7 Vietnamese gets 1.5× each budget (its syllables are space-separated).

## First look, per demo-path screen
- Sign-in: the three client names. Home: the "Needs you" row and its button. New job: the template cards. Criteria: the Confirm criteria button.
- Upload: the Upload N files button (import buttons sit quiet at its side). Progress: the "N of M ready" line. Job: the band counts, then the top row.
- Candidate: the fit band and its reason. Candidate added: the Email button. Send: the reviewer's name and Send button. Sent: the link and password. Guest: the person's evidence, then Yes / Maybe / No.
