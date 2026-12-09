# Design system: minimalist modern

Owner: `designer` agent. Applied in `web/src/styles.css` (tokens at the top). Owner, 9 Dec: "a theme of minimalist modern for all UX, UI text design"; "a few text is way better than 20 words bloat". Kept at 45 lines (GATES W5).

## Direction
- Quiet paper, one ink: a white working surface where space and one hairline do the structuring, and the client's colour marks only the next action.
- Forbids: dark or coloured sidebars, coloured top bars, gradients, glows, watermarks, shadows on resting things, hover lift or scale, a second accent, all-caps labels, more than 3 weights.

## Tokens
- Neutrals: ink `#17212b` (16:1), ink-2 `#47525e` (7.9:1, secondary), ink-3 `#5a6571` (5.9:1 white, 5.5:1 canvas, hints only), canvas `#f6f7f9`, surface `#fff`, line `#e1e5e9`, line-soft `#edf0f2`, line-strong `#b4bec8` (inputs, outline buttons), hover `#f3f5f7`.
- Accent: `--brand` per client (Silico blue, Carbon green, Northwind brown). Used for: the primary button, links, focus ring, the current step, a selected row's 3 px edge. Nowhere else. Selected chips and tabs use line-soft, not accent tint.
- Bands (label always shown, colour never alone): strong `#047857` fill + white; good `#e3f4ed`/`#04694a`; partial `#fcefdc`/`#9a4f05`; low `#e9edf1`/`#475569`. Danger: `#b01c1c` text and fill, `#fdecec` soft.
- Type: Inter body, Be Vietnam Pro headings; no other font. Sizes 14 / 16 / 18 / 24 / 32 only (32 = numbers and sign-in title). Weights 400 body, 500 labels and buttons, 600 headings, primary button and numbers. Line height 1.5 body, 1.35 h2, 1.25 h1. Nothing under 14 px (U7).
- Spacing: 4, 8, 12, 16, 24, 32. Page padding 16 top, 24 sides (the jobs table needs the width at 1366). Panel padding 16; dialog 24.
- Radius: 6 chips and bands, 8 buttons, inputs, notices; 12 panels, tables, dialogs, cards.
- Border or shadow, never both on a resting thing: resting surfaces get 1 px line; floating ones (dialog, menu, toast, bell list, CV panel) get a shadow and no border.
- Focus: 2 px solid accent, offset 2 (inputs offset -1). Never removed.

## Components
- Button: height 40 (small 32), padding 0 16, radius 8, weight 500. Primary = accent fill, white, weight 600, at most one per screen (U4). Outline = white, 1 px line-strong. Quiet = `.ghost` / `.linkbtn`, no border. Icon 16 px before the label, 6 px gap. No movement on press or hover; colour change only.
- Input: height 40, 1 px line-strong, radius 8, placeholder ink-3.
- Panel/card: surface, 1 px line, radius 12, no shadow. A list inside a panel separates rows with line-soft, not with boxes.
- Table row: padding 12 (header 10 12); header weight 500 ink-2 on surface, no fill; hover row = hover colour.
- Chip and band: height 24, padding 0 8, radius 6, weight 600 for bands, 500 for chips; soft fill, no rim.
- Steps: plain text with a 22 px numbered dot; current step ink 600 with accent dot; done = green tick. No pill boxes.
- Toast: dark (`#17212b`), white 14 px weight 500, radius 8, shadow, top-left of the page. Dialog: radius 12, shadow, header 24 padding.
- Gate hooks kept: every `data-testid`, `.readline`, `.sb-status`, `.import-panel`, `.import-row`, `.btn`, `.primary`, `.outline`, `.hint`, `.notice`.

## Text rules (the `copy` agent works to these)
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
