# Brief: test data, round 001

Started late in the round, as soon as the criteria existed (speed mode, owner 4 Dec). Plan and build in one step. No outside questions.

**Goal:** the data that proves each must step exists in the repo: scenarios with expected results, the 100 generated CVs, the job texts, and the seed data for both clients.

**Read first:** `.agents/GUIDE.md` (sections 1, 3, 7, 8), `.agents/roles/test-data.md`, `.agents/checks/test-data.md`, `.agents/runs/001-contract/plan.md`, then:
- `.agents/docs/product/criteria.md` (the 23 criteria: your scenarios come from these) and the 3 flow sheets beside it
- `.agents/DONE.md` section 3 and section 5 (defaults 3, 6, 18, 25, 26, 33, 36, 39, 40, 44)
- `.agents/runs/000-flow-triage/cv-sources.md` (the mix of the 100 CVs)
- `.agents/docs/ai/ai-contract.md` and `.agents/docs/architecture/tables.md` if they exist when you start (both are being written now; do not wait for them)
- `sources/data-room/05_tech_sandbox/sandbox/` (seed and schema: the template for how real data looks) and data room 4.2 (personas)

**Your files:**
- `fixtures/CLAUDE.md` and a `CLAUDE.md` index in each folder you make
- `fixtures/scenarios.md`: per must step, one normal and one failure scenario per client it applies to: data in, steps, expected result (rows, states, events, numbers)
- `fixtures/cvs/`: the generator (fixed seed, one command) and its output: 100 CVs, plus `manifest.json` (per CV: file, client, role, pages, language, source label, consent time, planted details, expected facts)
- `fixtures/jobs/`: job texts per client as a recruiter would write them (some as PDF or Word), with the criteria a careful recruiter would confirm
- `fixtures/expected/`: expected band per CV and job for 60 pairs, written from the manifest facts and `DONE.md` default 36, before any AI runs
- `fixtures/seed/`: clients, pods, pay bands, users per user type, budgeted positions for the mock HR system, sources, tags; as JSON, not tied to table names
- `.agents/checks/test-data.md`
- `.agents/runs/001-contract/test-data-report.md`

**Do not touch:** `docs/`, `sources/`, `tests/`, `evals/`, other roles' files, `.agents/decisions.md`.

**What changed since your last round:** everything. Bring your checks up to date first, briefly.

**The CV set must hold** (criteria steps 2 to 5, 8, 11, 12 and P4 depend on it):
- Both clients' roles. Bank: branch, risk, operations and executive-band roles. Silico: engineers across pods, one person fenced to the US pod.
- One-page English, one-page Vietnamese, bilingual 4 to 9 pages, a two-column layout, a Word file, one CV with an image-only page.
- A long senior CV whose deciding fact sits on page 3 or later.
- Planted details listed in the manifest: Vietnamese and English names, phones, emails, ID numbers, profile links, employer names.
- The same file twice. One person in two different files from two sources (same email or phone).
- Three CVs that carry a hidden instruction to the AI.
- Bad files: wrong type, corrupt, empty.
- A switch that makes 1,000 variants for step P4.
- Mixed quality, real job titles, dated history. Not one template.

No real person in any generated file. The 25 real public CVs are fetched in a later round and stay outside git.

**Tools:** Node and uv are on this machine. No system Python 3.11; `uv run` can bring its own. Pick what makes real PDF and Word files with Vietnamese text. Keep the output small enough for git (aim under 15 MB).

**Done when:**
- The generator runs twice and gives byte-equal or text-equal files. Say which.
- 100 CVs and the manifest exist. Each item on the list above is present: count them.
- Every must step has its scenarios, each with a written expected result.
- 60 expected pairs exist, spread over bands and both clients.

**If stuck:** generate fewer formats first (PDF only), say so in the report, and move on. Do not wait for a person.

**Report to:** `.agents/runs/001-contract/test-data-report.md`, in the shape of `_report-template.md`. Decisions and check shifts go in the report only.
