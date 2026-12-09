# Product

<!-- impeccable:product-schema 1 -->

Written 9 Dec 2026 by the `impeccable` worktree agent through the skill's `init` playbook. Nobody was interviewed: the owner's rule is "agents decide and log", so every fact below is taken from `.agents/ux/personas.md`, `.agents/ux/flow.md`, `.agents/RULES.md` and the screen contracts in `.agents/ux/`. Inferred items are marked *(inferred)*.

## Platform

web

## Users

- **P1 Huy, offshore technical recruiter at Silico (the demo persona).** Places engineers for US/EU/SG clients. Not technical about software or AI. 50–150 CVs per role, filters changed 3–5 times per opening, client waiting for a shortlist the same day. Today he anonymises CVs by hand (about 30 minutes each) and ranks in Excel. His words: "Give me the few people worth calling for this job, tell me why, let me contact them, and send the client a clean shortlist today."
- **P2 Khanh, recruitment ops at Carbon Bank (the weak-machine check).** Locked-down Citrix thin client, 8 GB, Chrome 124, **1366×768**, 15-minute idle time-out. Friday batches of more than 25 CVs. Intolerant of many tabs and stacked modals. "Drop in the Friday batch, see that nothing got lost, and get back to my other work."
- **P3 Olivia, the client's hiring manager.** Opens a share link on an unmanaged laptop, no account. Leaves within two clicks if blocked. "Show me the candidates for my role, without the noise, and let me say yes, maybe or no in a minute each."

## Product Purpose

An applicant tracking system for agency recruiters with an AI that reads CVs against a job's confirmed criteria. One path matters most: sign in, make a job, confirm criteria, upload CVs, see who fits and why, shortlist, contact, send a nameless shortlist to the client, read the client's answers. Success: sign-in to sent shortlist in 15 clicks or fewer, every action answered within 1 s by a status line that names the next step.

## Positioning

The AI scores, a person decides. Every screen says what the AI found, with the CV line it found it in, and leaves the call to the recruiter. Identity is removed automatically before a shortlist leaves the agency (the Silico identity rule), which replaces 30 minutes of hand-editing per CV.

## Operating Context

- Daily work tool, used in long sessions in an office, daytime light *(inferred from the personas)*, on laptops at 1366×768 and on thin clients.
- Two languages: English and Vietnamese (Vietnamese runs about 1.5× longer). Every screen word lives in `web/src/i18n/en.ts` / `vi.ts` and siblings.
- Each client workspace carries its own brand colour (`--brand`), used as the action colour.
- The guest page is the only surface seen outside the agency.

## Capabilities and Constraints

- Web app: React 18 + TypeScript (`web/`), one style sheet `web/src/styles.css` plus a few screen sheets; Python API; Docker stack. No icon package; icons are inline SVG in `web/src/ui/Icon.tsx`.
- Fonts installed: Archivo, Bricolage Grotesque, Be Vietnam Pro and Inter (`@fontsource`, Vietnamese subsets). No image, icon package or external URL.
- One primary action per screen, click budgets per stage (`.agents/ux/flow.md`); tests in `tests/ux/` check tier-1 facts, one primary, banned words, smallest text 14 px, contrast 4.5:1 and layout shift.
- Words to use and to avoid are fixed per screen in each contract ("ready to review", "still reading", "could not be read"; never "run", "pod" on sign-in, "AI cost", "screened", "band").

## Brand Commitments

- The client's colour is the accent in both light and dark; the product itself has no competing brand colour.
- Screen text is plain: short words, no jargon, no internal names, no "AI recommends hiring" or "98% fit".
- Owner, 4 Dec: body 16 px, nothing a user must read under 14 px.
- Owner, 9 Dec: "minimalist, modern, a single theme that fits simple, productivity and a fast workspace, while keeping ergonomics as core and pleasant to work with"; "a few words is way better than 20 words of bloat"; "more symbols for most actions"; an import source is "a LinkedIn symbol with a single button, few words".

## Evidence on Hand

- Demo data: Silico Offshore Engineering Hub, Carbon Bank, and a third client; the "DevOps Engineer, Platform Team" demo job with 49 CVs, loaded by `scripts/demo-reset.mjs`.
- Screenshots of the screens before this redesign: `.agents/local/impeccable/before/` (gitignored).
- No customer quotes beyond the Session 7 and clinic lines cited in `.agents/ux/personas.md`. Do not invent testimonials, metrics or logos.

## Product Principles

1. The AI scores, a person decides: show the evidence, never a verdict.
2. One screen, one job, one primary action; everything else is one click away.
3. Numbers first: the count the recruiter needs leads the line.
4. Nothing leaks: the guest page shows no name, email, phone or `@` on an anonymous link.
5. Works on the worst machine in the room: 1366×768, no stacked modals, nothing moves under the pointer.

## Accessibility & Inclusion

- Text contrast 4.5:1 or better, smallest text 14 px, visible keyboard focus, a full keyboard path through the demo flow, click targets 32 px or larger (40 px for primary).
- Reduced motion and a low-hardware mode (`data-motion=off`, `data-density=compact`) are honoured.
