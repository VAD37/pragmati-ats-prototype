# Contract: Inspector drawer · tabs "Events", "What the AI saw", "Controls" (admin only, any signed-in page)
Files: `web/src/inspector/Inspector.tsx` (TABS, tab memory), `inspector/Controls.tsx` (new), `inspector/Saw.tsx` (new), `inspector/inspector.css`, `web/src/api/admin.ts` (`aiControl` get/put), `web/src/i18n/en.ts` + `vi.ts` (`insp.ctl.*`, `insp.saw.*`). Hook in `screens/job/QuickLook.tsx`: `data-cv-id` on the panel root (candidate-panel builder adds it). API additive: `faults_allowed` in `GET /api/admin/ai-control` (`app/api/ai.py`).

- **Persona:** P4, the FDE on stage (role `admin`), with an engineering juror watching. Never `recruiter`, never a guest (`ROLES = ['admin']` stays).
- **Came to:** prove, live, three rubric lines: a guardrail working (held lines, hidden values), graceful degradation (force a failure, see the fallback), a per-client AI switch (Carbon off, Silico untouched).
- Tab order: Events · What the AI saw · Controls. The drawer opens on the last tab used (memory per browser). Text in the two new tabs ≥14 px (a projector; U7).

## What the AI saw · tier 1 (≤3)
1. Head: "{name}'s CV as the AI got it" + status "38 lines sent · 2 held back · 11 values hidden" (numbers first).
2. Hidden values per kind, zero kinds left out: "Name 4 · Email 1 · Phone 1 · Address 2 · Employer 3" (from `masked.counts`), then the last check: "Last check: none of this person's values left" (`scan_ok` true) or, danger, "Last check found a value: nothing sent".
3. The lines, page by page, monospace 14 px, from `GET /api/cvs/{cv_id}/text?view=masked`. Placeholders (`[NAME]`, `[EMAIL]`…) as chips. A held line: struck through, danger-soft, tag "Held back · not sent" (looks like an instruction to the AI).
- Which CV: the open candidate panel (`[data-cv-id]`, watched by the drawer's existing DOM observer). Opening another candidate swaps the tab within 1 s.
- Tier 2: quiet "Copy JSON" (`{version, scan_ok, counts, lines}`) → "Copied".
- Click budget from the job page, drawer closed: open a row (1) → `i` or the drawer button (1) → tab (1) = **3**; **2** with tab memory.
- Cold quiz: 3 fresh Haiku, one screenshot of this tab over the candidate panel, "What did the AI get for this CV?". Pass 3 of 3: CV lines with personal details replaced by labels, and N lines held back and not sent.

## Controls · tier 1 (≤3) · acts on the signed-in client only
1. **AI switch**: "AI for Carbon Bank: On" toggle. Off → "Off until 14:42 · 12 min left" + quiet "Turn on now".
2. **Demo failure**: segmented None / Time out / Bad reply / Unsure (`timeout`, `invalid`, `low_confidence`), with "until" and minutes left. `faults_allowed` false → disabled with the reason "Off on this site (AI_FAULTS)".
3. **Monthly budget**: "$0.42 of $450 this month · 1,203 calls · default" + number field + outline "Save budget". Below the floor: the server's refusal inline.
- One "For" picker shared by 1 and 2: 5 / 15 / 30 / 60 min, default 15 (API 1–60; ends by itself).
- Status line at the top, from `screening` of each reply: "Recruiters see: AI fits" | "keyword fits, AI off" | "no fit, waits for a person".
- Click budget, drawer closed: `i` (1) → Controls (1) → switch or failure mode (1) = **3**. Budget: **4** (field, Save).

## Primary
- None in the drawer, any tab, any state. The page's own primary stays the only one (U4); every drawer button is outline or quiet.

## After each action (≤1 s)
- Switch / failure / budget → the row shows the PUT reply's state; under it "Logged: settings.changed · ai.enabled → off" (the Events tab gets the row; a link there switches tab). No confirm dialog: every change is timed or reversible.
- Refusal (403, 422) → the server's message under that row, the row unchanged.

## States (each tab)
- Loading: 3 grey rows (Controls), 6 grey lines (Saw). Empty (Saw): no candidate open → "Open a candidate to see what the AI got."; mask not run → "Nothing sent yet: still reading this CV."; no name found → "Nothing sent: no name found. The CV waits for a person." Error: "Did not load ({code}). Try again." Done: as above.

## Never shown
- Another client's switch, failure or spend (row-level security; Silico is proven in a second window). The AI key, env values, prompt text, a held line's original text, a placeholder's real value. Any of this to `recruiter`.

## Decisions (ux-owner, 10 Dec)
- No cross-client panel: the API is per client by design; independence is shown with two windows and the `tenant` field in Events.
- Saw follows the open candidate panel instead of a CV picker: one less control, and the stage story is "this person → what the AI got".
- When the PII allowlist lands (sections not sent), the reply marks those lines and this tab shows them as "Not sent · outside the allowed sections", same style as held lines.
