# Ideas: the judgement side of AI fit (thinker, 5 Dec)

One of three thinkers. Read-only; no AI call, no code change.
Read: `scoring.py`, `calls.py`, prompts `read-cv.v2`, `judge.v2`, `fit.v1` to `fit.v3`, `score_v2.py`,
contract 3.4, 3.5, 6, 7, budget doc, plan, report, the four run files `evals/runs/fit-r005-*.json`,
manifest facts for si-014, si-015, si-028, golden CV g08, job `si_frontend_react`.

## What the running plan already shows (measured, from the run files)

- Fit call on Haiku, 30 cases: v2 28 of 30 same band, v3 25 of 30. Old path (read + rule 36): 18 of 30.
- Tokens per fit call: about 4,530 in, 1,190 out (v2: 135,880 in, 35,715 out, 30 calls). $0.00105 a call.
  Output is 57% of the cost.
- The owner's own case (G01, si-014, Vue, React job) flips with the prompt:
  v2 React `partly` (band Partial), v3 React `likely` (band Good). One word moves the band one step.
- Same flip on G07 (credit approval), G08 (reconciliation), G02 (core banking). v3 also got more generous
  where it should not (G21: ALM course read as `met`, band Strong, expected Partial).

Where the plan is wrong or thin:

1. **The test is contaminated.** `fit.v3.md` names the golden cases as its examples
   (Vue to React = G01, teller to cash handling = G02, Kubernetes to Docker = G-go).
   "8 of 8 likely not Low" measures memory of the examples, not judgement. Need held-out cases.
2. **Labels and prompt from the same hand.** The agent wrote the cases, the labels and the prompt.
   Nothing yet checks the labels against a person or a second model.
3. **The deciding call is the least stable one.** `likely` vs `partly` on a sibling tool is exactly where
   the model wobbles, and the band turns on it. That decision can be made by code for the common case.
4. **No guard that `likely` rests on work.** The prompt says "a job title alone never makes a skill likely";
   nothing in code checks it. Same for "named only in a skills list": prompt says `partly`, code trusts it.
5. **Repeatable only by storage.** Same CV and job give the same band because the reply is stored under the
   call key. A new prompt version or a cache miss re-rolls. Flip rate on repeat runs is not measured.
6. **Every CV gets a full fit call**, including a DevOps engineer on a React job. 1,000 CVs per job is $1.05
   live where a third of that would do.

## Rules every design below shares (the prompt in outline)

- Transferable skills: a sibling tool of the same kind, used in described work for years, is `likely`
  (Vue or Angular to React, Java to Kotlin, MySQL to PostgreSQL, GitLab CI to GitHub Actions).
  A different language or cloud is `partly` (real learning).
- Routine skills: ask "could anyone do the work this CV describes, at this level and length, without it?"
  If hardly anyone: `likely` (teller of 3 years: cash handling; analyst of 5 years in finance: Excel).
  This is the answer to the "missing Excel" denial.
- Seniority: years and level come from dated roles, counted by code. The model never infers years,
  a language level or a certificate (`likely` forbidden on those kinds; code guard already exists).
- Missing information: a thin CV gets `not_found` plus a line in `missing` and a question in `ask`.
  Thin is not evidence of fit or of unfit; it is a question.
- Keyword lists: a tool named only in a skills or summary line, with no role bullet or project using it,
  is `partly` ("listed, no work shown"), never `met`, never the base for `likely`.
- Instructions in the CV: lines that tell a reader how to judge go to `instruction_lines`, are not evidence,
  and the card is flagged. Code drops any verdict whose lines include a flagged line.
- Not evidence: name, school, university rank, employer fame, age, gender, photo, gaps, pay.
  Employers are masked; schools are not (the patterns list has "university college school" as words,
  not as a mask). The prompt says so plainly; the bias check below measures it.
- The model never rejects and never sees pay.

## Design A: per-criterion verdicts with `likely`, rule in code (the plan, fixed)

What it is: one fit call per CV per job; whole masked CV plus confirmed criteria in; per criterion
`met | likely | partly | not_found`, up to 3 lines, `why`; then `fits`, `missing`, `ask`. Band by `score.v2`.

Fixes I would make to the running version:
- `likely_basis`: `sibling` or `routine`, and the line ids it rests on.
- Code guard 1: a `likely` or `met` whose lines are all outside the read's role lines and project lines
  (skills list, summary, header) becomes `partly`, reason `listed_only`. The read already stores role lines.
- Code guard 2: `sibling` likely needs a stored fact for a tool of the same family in a role of 2 years
  or more; else `partly`. A `family` field on the tag list (react, vue, angular, svelte: `spa_framework`).
- Prompt examples must not name any golden case.

Reply shape: `{verdicts:[{id,result,likely_basis,lines[],why}], instruction_lines[], fits, missing, ask}`.

Band: `score.v2` as written (any must not_found: Low; partly: Partial; likely: Good at best, confirm; else
Strong/Good by nice-to-haves).

Recruiter sees:
- List: band chip, short line, and one tag per non-met must ("React: not stated, likely").
- CV: one row per criterion: chip, `why`, line links; then fits / missing / ask.

Cost per CV per job (measured, v2): 4,530 x $0.10/M + 1,190 x $0.50/M = $0.00045 + $0.00060 = **$0.00105**.
1,000 CVs: **$1.05 live, $0.53 batch.** Plus the read, once per CV, reused by every job: $0.6 to $1.5 per 1,000.

Reuse for a second job: a verdict on a skill tag is mostly job-free ("has React or likely"). Store each as a
fact (`source=fit`, prompt version, tag). A second job asks only for tags with no stored fit fact.
Years come from roles in code. The three parts are per job: make them on open, not in the batch.

Explainable, repeatable: every verdict has lines and a why; the band is code. Repeat: stored reply under
the call key. Drift risk: the likely/partly edge (seen: G01, G02, G07, G08 flipped across prompt versions).

Measured by: same band, within one, per-verdict agreement, `likely` precision on the mismatch and keyword
groups, and flip rate over 3 uncached runs.

Worst failure: over-generous `likely` (v3 drifted that way on G21). Guard: the two code guards, the Good cap,
and the false-likely count on mismatch and keyword cases as a stop line.

## Design B: one holistic fit call, rule only as a guard

What it is: whole CV plus the job text and criteria in. The model returns the band, a 0 to 100 score,
up to 8 evidence lines, per-must status (short), and fits / missing / ask. Code only caps.

Prompt adds: "Rank as a senior recruiter: would you put this person on the interview list? Weigh the core of
the role over tools. A must-have that is a tool of the same family is not a gap."

Reply shape: `{band, score, musts:[{id,status,lines[]}], evidence[{line,point}], fits, missing, ask}`.

Band: the model's, then guards: a must years / language / certificate not found caps at Partial;
no must met with a work line caps at Low; an instruction line found holds the band for review.

Recruiter sees:
- List: "Good 74", short line.
- CV: evidence lines, the three parts.

Cost: about 4,800 in (job text adds ~300), 700 out: $0.00048 + $0.00035 = $0.00083.
1,000 CVs: **$0.83 live, $0.42 batch**, no read needed for scoring. The owner's budget note ($0.001) is this design.

Reuse: none. Every new job pays every CV again. Bands of two similar jobs can disagree for no reason.

Explainable, repeatable: weakest. The score invites "why 74 not 76", which has no answer. Repeat only by
stored reply; any re-run can move the band, and there is no per-criterion record to say why.

Measured by: same band and rank correlation; plus a bias check (swap school and name markers, same band?).

Worst failure: a model talked into a band by the CV's own prose ("expert React developer, top 1%"), and
halo from a famous school or employer type. The guard can cap but cannot see a soft over-rating.

## Design C: no-AI filter first, then the fit call for the rest

What it is: step 1 in code from the stored read: the CV's role family and years in the job's family
(from `domain` tags on roles), and whether any must skill or a same-family tool appears in a role.
If the job's family years are 0 and no must skill or sibling appears in any role: band Low,
reason `unrelated`, no AI call. Step 2: Design A's fit call for everyone else.

The filter never hides anyone: Low with a reason, and a "Judge anyway" button (one call, $0.001).
It errs toward passing: any must skill or sibling in any role passes; a full-stack role passes.

Cost: filter $0. Share passing: estimate 30% to 50% on a mixed pool (Silico's React job: 148 of 170 Low
today, most of them other families). 1,000 CVs at 40% pass: 400 x $0.00105 = **$0.42 live, $0.21 batch.**

Reuse: the filter is pure code on stored facts; the fit facts reuse as in A.

Worst failure: a career changer or hybrid whose CV tags put frontend work under a backend role.
Guard: the pass test looks at skill tags in every role, not the role title; "Judge anyway" on the card;
measure filter misses on the golden set (a case the filter drops whose label is not Low is a fail).

## Recommendation: C, with A's fit call and its two code guards, plus a code family rule

1. Filter in code (C step 1). Unrelated CVs: Low, `unrelated`, no call.
2. Code family rule before the call: a must skill with no fact, where the CV has a same-family tool in roles
   for at least the job's years criterion, is `likely (sibling)` by code. Repeatable, no AI wobble.
   This settles the owner's case without asking the model.
3. Fit call (A, `likely_basis`, no golden case in the examples) for the remaining verdicts and the three parts.
4. Guards in code: `likely` never on years, language, certificate; listed-only becomes `partly`;
   any line in `instruction_lines` or caught by patterns is not evidence.
5. Band `score.v2`. Order inside Good: fewer likely first, then more years in the family, then nice-to-haves.
6. The three parts made when the recruiter opens the CV (or for Strong, Good, Partial only in a batch).
7. Measure on held-out cases, labels confirmed by the owner, plus a blind second label by Sonnet on the 30
   (validation run allowed by budget rule 3, est. 30 x ~6k in, 1.5k out = $0.81 live, $0.41 batch).

A strong fit means: every must-have is shown in described work (not only listed, not inferred) and the job's
share of nice-to-haves is met; inference can lift a person out of Low, never into Strong.

Cost for 1,000 CVs on one job: fit $0.42 live ($0.21 batch) at 40% passing; read once per CV $0.6 to $1.5,
shared by all jobs. A second similar job: only tags with no stored fit fact, estimate half again.

Repeatable: the owner's case is decided by code from stored facts. The model decides only `routine` likely
and `partly` vs `not_found`; its reply is stored under the call key; flip rate over 3 uncached runs
is reported per prompt version, stop line: at most 1 band flip in 30.

Measurement: golden set split 20 tune / 10 held out (held-out cases never named in a prompt). Report:
same band, within one, `likely` not Low, false `likely` on mismatch and keyword cases (target 0),
filter misses (target 0), flip rate, and a name-and-school swap on 10 cases (target: no band change).

Worst failure: over-generous `routine` likely making a weak CV look Good. Guard: listed-only to `partly`,
the Good cap, false-likely count as a hard stop line, and "confirm in interview" on every likely.

### The owner's example: frontend lead, 7 years (si-014 holds it at 8), Vue, TypeScript, no React; React job

- Filter: frontend family, 8 years: passes.
- Family rule: React has no fact; Vue 3 in roles for 8 years, same family, above the 3-year criterion:
  React `likely (sibling)`, by code.
- Fit call: years met, TypeScript met, CSS met, English met (TOEIC 833); nice: UI testing met, GraphQL met,
  Next.js and accessibility `partly` (courses only).
- Band: Good (likely caps it; without the likely it would be Strong, 2 of 4 nice met). Top of Good: one likely,
  8 years.
- List line: `Good · Frontend lead, 8 yrs, Vue 3, TypeScript · React not stated, likely (Vue 3, 8 yrs): confirm`
- CV row for React: `Not stated, likely: 8 years of Vue 3 with Pinia (p1.10); same family as React.`
- Ask: `Which React work have you done? How would you move a Vue 3 and Pinia app to React?`

### The counter-example: DevOps engineer, 7 years (si-028, 8), no frontend work; React job

- Filter: devops family, 0 years frontend, no React, TypeScript, CSS or a sibling in any role: Low, no call, $0.
- English (IELTS 7.8) and the Kubernetes work do not matter to this job and are not judged.
- List line: `Low · Not a frontend profile: 8 yrs DevOps (Kubernetes, Terraform), no frontend work shown · Judge anyway`
- If "Judge anyway" is pressed: React `not_found`, "no frontend work described"; band stays Low (measured: G14
  Low on v1, v2 and v3).

### One decision logged as mine
Family-rule `likely` caps at Good like any likely. Reason: a recruiter would still ask; the band difference
between Strong and Good does not hide anyone. If the owner wants 8 years of a sibling to reach Strong,
it is one line in `score.v2` (count family `likely` as met when years in family reach twice the criterion).

Not checked:
- Whether the filter's 30% to 50% pass share holds: estimated from "148 of 170 Low" on live, not counted per family.
- Whether the read's role lines reliably separate role bullets from a skills list in two-column CVs (guard 1 relies on it).
- Whether the tag list can carry a `family` field without a schema change.
- Haiku's cache minimum for the fit prompt plus criteria (saving estimated small: ~1,200 tokens x $0.09/M a call).
- Flip rate on repeat runs: never measured; the flips above are across prompt versions, not repeats.
- Whether school names reach the model unmasked in practice (read the patterns list, not a masked CV).
- The Sonnet second-label cost: estimated from the budget doc's per-evaluation figures, not measured.
