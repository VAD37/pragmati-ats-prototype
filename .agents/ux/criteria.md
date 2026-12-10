# Contract: Check criteria · `/jobs/:id` (draft) · `web/src/screens/job/CriteriaReview.tsx`

- **Persona:** P1 Huy.
- **Came to:** make sure the AI will judge CVs on what the client really asked for.

## Tier 1 (≤3)
1. "Check these 9 criteria, then confirm." with "Reading starts after you confirm." (exists; where the lines came from is a tooltip)
2. Must-haves, each with its kind and its number where there is one ("Years · 4").
3. Primary **"Confirm criteria"**.

## Next stage
- "Confirm criteria" → **opens the Upload screen directly** (change: today it returns to an empty job page that needs one more click). Budget **1**.

## Secondary actions (≤2)
- "Add a must-have", "To nice-to-have" / "Delete" per line.

## Tier 2
- Nice-to-haves (collapsed with their count), the job description (collapsed, exists), Tags and Notes.

## Never shown to this persona
- Criterion ids, kinds as code ("years", "skill" in lower case), "drafted by model …".

## After each action
- Edit a line → saved quietly, "Saved" beside it. Confirm → toast "Criteria confirmed" and the upload screen (the screen is the next step, so the toast does not repeat it).

## States
- Drafting: "The AI is drafting the criteria from the job text, about 10 seconds." Failed draft: "The AI could not draft criteria." + "Write them below, then confirm." Error on confirm: inline, criteria kept.

## Words
- Use: "must-have", "nice-to-have", "years". Banned: "rubric", "weights", "criteria state", "draft v3".

A draft with no automated draft in progress lets the recruiter review the description and write criteria in place. Only an active drafting job shows the loading state in `web/src/screens/JobPage.tsx`.
