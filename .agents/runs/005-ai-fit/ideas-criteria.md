# Ideas: the job side (how a job text becomes criteria)

Thinker 1 of 3, angle: the job side. Read-only. 5 Dec 2026.

## Short answer

Every seeded job text puts its tools in one list under "MUST HAVE".
The draft step (prompt and mock) turns every line of that list into a must-have, with no alternatives.
The band rule then treats one missing must-have as Low (`app/ai/scoring.py:111`).
So a tool name has the same weight as years in the kind of work.
The 12 jobs have 65 must-haves: 18 a named tool, product or certificate; 25 a capability (a kind of work); 12 years; 10 field or language.
Every one of the 18 is a hard gate, with no alternative named.
The fix starts at the draft: say which must-haves are core and which are tools, and give each tool its family.

## 1. Must-haves per seeded job

Source: `fixtures/jobs/jobs.json` (`confirmed_criteria`). Job texts made by `fixtures/cvs/lib/jobs.mjs:50` (every must line sits under a "MUST HAVE" / "YÊU CẦU BẮT BUỘC" heading).
No seeded criterion uses `any_of` (0 of 109).

Columns: musts / named tool or product / named certificate / capability or kind of work / years / field or language.
"Incidental" = a senior recruiter would not reject a person with the years and the kind of work for missing it.

| Job | Musts | Tool | Cert | Capability | Years | Field/lang | Incidental must-haves |
|---|---|---|---|---|---|---|---|
| cb_teller | 5 | 1 (core banking system) | 0 | 2 (cash handling, KYC) | 1 | 1 (banking) | Core banking system (trainable in weeks). Banking field (already in "2 years as a teller"). Cash handling (what a teller does; separate gate is redundant) |
| cb_risk | 5 | 1 (Python and SQL) | 0 | 2 (credit risk, Basel III) | 1 | 1 (banking) | Python and SQL as one gate. Banking field (redundant with 3 years in credit risk) |
| cb_ops | 5 | 1 (Advanced Excel) | 0 | 2 (payments SWIFT, reconciliation) | 1 | 1 (banking) | Advanced Excel (the owner's "dumb denial"). Banking field (redundant with 2 years in banking ops) |
| cb_branch_mgr | 5 | 0 | 0 | 4 | 1 | 0 | None. Good shape: all kind of work |
| cb_treasury_head | 7 | 0 | 0 | 5 | 1 | 1 (fluent English) | Board reporting, team leadership: true of any director of 10 years |
| cb_aml | 4 | 0 | 0 | 3 | 1 | 0 | None |
| si_backend_go | 6 | 3 (Go, PostgreSQL, Docker) | 0 | 1 (REST APIs) | 1 | 1 (English) | Go as exact language. PostgreSQL as exact database. Docker |
| si_frontend_react | 5 | 3 (React, TypeScript, CSS) | 0 | 0 | 1 | 1 (English) | React as exact framework. TypeScript arguably (a JS lead learns it fast) |
| si_qa | 5 | 0 | 0 | 3 (e2e automation, API testing, test planning) | 1 | 1 | None. Good shape |
| si_devops | 7 | 4 (Kubernetes, Terraform, AWS, Linux) | 0 | 1 (CI/CD) | 1 | 1 | Terraform exact (Pulumi, CloudFormation do the same). AWS exact (GCP, Azure) |
| si_data | 5 | 3 (Python, SQL, Airflow) | 0 | 0 | 1 | 1 | Airflow exact (Dagster, Prefect, cron pipelines) |
| si_architect | 6 | 1 (AWS) | 1 (AWS Solutions Architect Professional) | 2 | 1 | 1 (fluent English) | The certificate. A principal with 16 years on AWS is a fit without it |

Pattern: Carbon Bank jobs are mostly kind of work, but each adds one redundant `field: banking` must-have (4 of 6 jobs) and one tool (3 of 6).
Silico jobs are mostly tools: 15 of 34 Silico must-haves are a named tool or certificate (Carbon Bank: 3 of 31); only `si_qa` describes work.

What that does on the fixture CVs (`fixtures/cvs/manifest.json`, in-family CVs only, a must counted as met when the fact is in the CV):

| Job | In-family CVs | All musts met | Fail on exactly one must | That one must |
|---|---|---|---|---|
| si_architect | 9 | 3 | 6 | the certificate `aws_sap` (all 9 have 8+ years, AWS, system design, microservices) |
| si_backend_go | 12 | 3 | 5 | Go 2, years 3 (juniors, correct) |
| si_frontend_react | 8 | 5 | 2 | React 1 (si-014, Frontend Lead, 8 years, Vue), CSS 1 |
| cb_teller | 10 | 5 | 3 | cash handling 3 (cb-005, cb-007, cb-047: 2 to 3 years as tellers). Plus cb-006 fails on `field: banking` only |
| cb_ops | 10 | 9 | 1 | reconciliation |

The generator makes this by design (`fixtures/cvs/lib/data.mjs:133-138`): frontend stack React 65% / Vue 35%; backend Go 50% / Java 35% / Python 15%; architect `aws_sap` 40%; ops `excel_advanced` 90%.
So on any volume set about 35% of frontend people and 50% of backend people are Low on the stack name alone, whatever their years.
Rough check on the product's React job: in-family pass rate today is 0.65 x 0.93 x 0.88 = 0.53 (stack x CSS x TypeScript, before years and English). With "React or Vue": 0.93 x 0.88 = 0.82. Same years filter, so about +55% more frontend people pass: the 22 Strong+Good would become about 34 (estimate; I did not see which 170 CVs are loaded).

## 2. What the draft prompt says, and what it should say

Today, `evals/prompts/draft-criteria.v2.md`:
- Line 8: "`must`: true for a requirement, false for a nice-to-have. At most 8 with must true." No word on what makes something a requirement. A line under a "Must have" heading is a requirement, so every tool becomes one.
- Line 10: `skill` = "a tool, method or area of know-how". Tool and capability are the same kind; nothing downstream can tell React from "credit risk analysis".
- Line 17: `any_of` "only for 'X or Y' lines". The model may not add a family on its own.
- Line 19: "Do not invent criteria the text does not ask for." Good for nice lines, but it also forbids widening a tool to its family.
- Nothing says incidental office skills (Excel, Word, email) are never a must.
- Nothing about redundancy: "2 years as a teller" plus "Banking sector experience" plus "Cash handling" are three gates for one fact.

The mock does the same in code (`app/ai/rules.py:167,183`): every line under a heading matching `MUST_HEAD` is `must: true`; `any_of` only when the line contains "or" (`rules.py:184`). The mock is what tests and the demo use, so the prompt alone will not change the demo.

The cap of 8 (`app/core/ops/jobs.py:19,297`, DONE.md default 33) only limits the count; it does not say which 8.

Proposed text for the `must` part of the draft prompt (v3):

> A must-have is something whose absence means the person cannot do this job, not something the text lists.
> Make these must-haves, in this order: years doing this kind of work; the kind of work itself (what the person did day to day); a licence, certificate or language level the text says is required by law, regulation or the client; the language level the work needs.
> A named tool, framework, product or vendor system is a must-have only when the text says in words that nothing else will do ("only", "must be", "no alternatives", a client contract, a law). A tool merely listed under a "Must have" heading is `core: false`: keep `must: true` but give it its family in `any_of` (other tags that do the same job), for example React: Vue, Angular; Go: Java, Kotlin, Python; PostgreSQL: MySQL, Oracle, SQL; Terraform: Pulumi, CloudFormation; AWS: GCP, Azure; Airflow: Dagster, Prefect.
> Office software (Excel, Word, PowerPoint, email) is never a must-have, even in a "Must have" list. Make it a nice-to-have.
> Do not add a field or skill must-have that a years must-have already says ("2 years as a teller" already means banking and cash handling). Keep the years line and drop the repeat, or make it a nice-to-have.
> A certificate is a must-have only when the text says it is required by law, a regulator or the client. Otherwise it is a nice-to-have, with the years and the kind of work it stands for as the must-have.
> At most 4 must-haves with `core: true`.
> For each criterion say `basis`: "stated" when the text uses required words about this line itself, "listed" when it only sits under a must heading, "inferred" when you read it from the duties.

Note: in the seed texts every tool sits under "MUST HAVE". So "listed under a heading" must not count as "said in words", or nothing changes for Silico.

## 3. A shape for criteria that carries this

Add three columns to `criteria` (`db/schema.sql:234`), keep everything else:

- `core boolean not null default true`. Core must-haves: years, kind of work, required licence, language. Only a core must-have not found gives Low.
- `basis text check (basis in ('stated','listed','inferred','person'))`. Why it is a must. `person` when the recruiter added or changed it.
- `near text[] default '{}'`. The tool's family. Different from `any_of`: `any_of` = the text said "X or Y", counts as met. `near` = AI-added family, counts as met with a note "Vue, not React" and caps the band at Good ("confirm in interview"), the same cap `score.v2` gives `likely` (`.agents/runs/005-ai-fit/plan.md:26`).

Band rule change (in `band_of`, `scoring.py:108`), stated here only because the columns need it:
- core must not found: Low (as today).
- non-core must not found and no `near` hit: Partial, not Low.
- non-core must met by a `near` tag: Good at most.
Everything else stays: four bands, the nice-to-have half, code not AI decides the band, the cap of 8 musts.

Tags (`evals/tags/skill-tags.json`, `db/seed/040_skill_tags.sql`): `near` needs family tags that exist. Today Silico has `vue` but no `angular`, `svelte`, `pulumi`; `nextjs` implies nothing (should imply `react`). The `implies` links only go up to `javascript` (react, vue, typescript, nodejs), which is too broad to be a family. Add `implies` from role tags to their daily work: `teller` implies `cash-handling` (fixes 3 teller CVs with no AI and no new column).

Review screen (`web/src/screens/job/CriteriaReview.tsx`): the must list splits into "Core" and "Tools and other must-haves". Each line shows its basis as a small note and, for a tool, the `near` tags as removable chips. Moving a line between groups is the existing "make nice / make must" button plus one "core / tool" toggle. The over-8 warning stays.

## 4. What the recruiter sees when confirming

- Under each must-have: "Written as required in the job text", "Listed under Must have", or "Added by the AI from the duties". The recruiter sees which lines nobody actually asked for.
- Above the must list: "People missing a core must-have go to Low. People missing a tool must-have go to Partial, or Good if they use a close equivalent." So the recruiter knows what a must-have costs before confirming.
- On a tool line: "Also accepted: Vue, Angular. Remove one to require the exact tool." Exact is a choice the recruiter makes, not a default.
- When the AI moved a line down (Excel, a repeated field, a certificate): "Moved to nice-to-have: office software / already covered by '2 years as a teller' / certificate not required by law. Move it back if it really is required." Nothing from the text disappears silently.
- After screening, on the job: "12 people are Partial only because of React. 9 of them use Vue." One line per tool must-have that is the sole reason for Partial or Low. This is what tells the recruiter that a line is filtering out people.

## 5. The three changes to make first

Ordered by effect on `si_frontend_react` and `cb_teller` (Carbon Bank), then the other jobs.

1. **Families for tool must-haves (`near` or, smallest version, `any_of` filled by the draft).** Prompt v3 adds the family; mock `rules.py` gets a small family table so the demo shows it; tags add `angular`, `nextjs -> react`.
   - React job, fixtures: si-014 (Frontend Lead, 8 years, Vue) Low to Good. 5 to 6 of 8 in-family pass. On the product: about 22 to about 34 Strong+Good (estimate above).
   - Backend Go, fixtures: si-001 (Python, 4 y), si-003 (Java, 4 y), si-011 (Java, Staff, 10 y, with SQL not Postgres) pass: 3 to 6 of 12.
   - Teller: 0 effect.
   - Could break: a DevOps or PHP person listing "Vue" in a keyword line now passes the stack gate (the golden set's keyword-list cases, `ai-fit-report.md`); years and core still hold them. Families that are wrong (Angular is not React for a component-library job) need the recruiter to see and remove them. If `any_of` is used instead of `near`, Vue counts as fully met and the "Vue, not React" note is lost.

2. **Core against tool split, with "only core missing means Low"** (column `core`, rule change in `band_of`). Drop or demote redundant `field: banking` and office software in the draft.
   - Teller: cb-006 (3 y teller, no "banking" line) Low to Strong/Good once the repeated field must is dropped. With change 3 below, 5 to 9 of 10 tellers pass; cb-004 (1 year) stays Low, correctly.
   - Architect: if the certificate is demoted (not required by law in the text), 3 to 9 of 9 pass; 6 principals and seniors with 8 to 19 years leave Low. Biggest single count in the fixtures.
   - React job: si-016-like cases (no CSS stated) go to Partial instead of Low.
   - cb_ops: Advanced Excel to nice. 0 change on the fixtures (all 10 ops CVs state Excel, generator rate 90%), about 1 in 10 ops CVs on volume sets.
   - Could break: Partial grows and the recruiter has more to read. The expected bands in `fixtures/expected/pairs.json` (60 pairs, written from rule 36) change for every pair that is Low today on a tool; they must be rewritten, not tuned to pass. A job that truly needs the exact tool (a regulator-named system) must be marked "stated", or it gets softer.

3. **Role tags imply their daily work** (`teller -> cash-handling, kyc`; `Operations Specialist -> reconciliation`; `Frontend Lead -> css`). Data only: `evals/tags/extra.json`, `make-tags.mjs`, seed 040.
   - Teller: cb-005, cb-007, cb-047 (2 to 3 years as tellers, CV never says "cash handling") Low to Strong/Good: 5 to 8 of 10 with this alone.
   - React job: si-015 still Low (4 years, no CSS stated, TypeScript partial): CSS implied by the frontend role would move it up, which is arguable.
   - Could break: implies is a hard "met" with no note; a title alone then proves a skill. Keep it to work every holder of the title does; anything weaker belongs to the fit call's `likely`.

## Not checked

- Which 170 CVs are loaded on the running Silico React job; the "22 to about 34" is a rate estimate from the generator, not a count.
- The job texts inside the PDFs and Word files: I read the two text ones and the generator that writes all of them (`jobs.mjs:50-53`), and assumed the others follow it.
- `fixtures/seed/` job templates and `db/seed/050_jobs.sql`: not opened; assumed they hold the same criteria as `jobs.json`.
- `app/core/ops/jobs.py` beyond the criteria rules and the cap (lines 19, 225-305).
- The fit call (`fit.v*.md`, `evals/fit.py`) and `score_v2.py`: other thinkers' angle; I assumed `likely` caps at Good as the plan says.
- Whether the AI reads role titles into role tags reliably enough for change 3: assumed from `scoring.py:65-68`.
- Counts treat a fact in the manifest as "found"; the real read may miss some, so real Low counts are likely higher than mine.
