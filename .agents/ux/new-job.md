# Contract: New job · `/jobs/new` · `web/src/screens/NewJob.tsx`

- **Persona:** P1 Huy, a client just asked for an engineer.
- **Came to:** turn the client's request into a job the system can screen against.

## Tier 1 (≤3)
1. Steps strip: 1 Make the job · 2 Confirm criteria · 3 Upload CVs · 4 See who fits (exists).
2. "Job text" (paste, or "Use a file") with "Or a saved job" beside it; the last one touched is used (overhaul, 9 Dec).
3. "Client pod" picker and, for a template, which one.

## Next stage
- One primary: **"Create job"** at the bottom of the form, with the "Next: …" line beside it (exists: `nj.nextTpl`). Budget **4** (pod select 2, template 1, create 1), under 30 s.
- Fix: today every template card has a filled blue "Make job from this" (4+ primary buttons). Cards become selectable tiles; picking one marks it "Picked"; only "Create job" is filled blue.

## Secondary actions (≤2)
- "Upload a file instead" / "Paste text instead".
- The client's own job reference (optional field).

## Tier 2
- A template's full criteria list (expand on the card).

## Never shown to this persona
- "The AI drafts the criteria" may stay; never name the model or say "prompt". Pay is never sent to the AI (keep the line, it builds trust).

## After each action
- Pick a template → card shows "Picked", Next line updates. Create → toast "Job made: DevOps Engineer" and the criteria screen with step 2 lit, within 1 s (drafting from text shows "Drafting the criteria, about 10 seconds").

## States
- Loading: tiles grey. Empty templates: "No saved jobs yet. Paste the job text instead." Error: "The job was not saved. Try again." with the form kept.

## Words
- Use: "saved job", "client pod", "criteria". Banned: "template id", "job_ref", "unit", "requisition".
