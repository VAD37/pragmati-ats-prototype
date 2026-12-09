# Sources

`sources/` holds read-only links into the course repo: junctions to `D:\studies\641labs` on Windows (recreate with `scripts/link-sources.ps1`), symlinks to `/Users/vad/projects/641labs` on the Mac. They are gitignored.

**Search with `rg -L`** (follow links). A plain `rg`, or a Grep tool built on it, skips the links and returns nothing; opening a file by its path works either way. Never edit through them: the course repo owns those files.

Not linked on purpose: the Session 5 lab (`labs/pragmati-talentflow-lab`, off limits here) and the instructors' answer pack.

## This week (Week 4: validate, then pitch)

| Path | What to use it for |
|---|---|
| `sources/sessions/s07-2026-12-07/` | Session 7 (7 Dec): `slides/` (19 images from the recording), `slides-text.md`, transcript, Gemini notes. Slide 18: ship one inner-loop fix before Session 8 (Wed 9 Dec). Slide 19: the Week 3 User Validation Package (hypotheses, 4-channel loop map, research kit and AI log), Saturday clinic, due Sunday EOD. Monday's live test of this prototype is in the transcript at 01:33–01:59 |
| `sources/assignments/06-week4-validate-and-pitch/this-week.md` | Calendar, homework drafts, the prototype fix list from Monday's test, the Wednesday demo shape |
| `sources/sessions/checkin-2026-12-05/` | The 5 Dec recruiter clinic: recruiter facts with timestamps for the Clinic Change Log |
| `sources/class-notes/note7.md`, `note7-interview-agenda.md` | The owner's Session 7 notes and interview agenda. Read, never rewrite |

## Week 3 assignment

| Link | Course repo path | What to use it for |
|---|---|---|
| `sources/workspace/` | `assignments/05-week3-prototype/` | Problem, plan and gates, known issues, traps, hints, guide. Background and the cold review in `reference/` |
| `sources/data-room/` | `case-study/pragmati-data-room/pragmati_data_room/` | All case facts. `05_tech_sandbox/sandbox/` has the old API (`openapi.yaml`), DB schema and seed, a stub that reproduces the old bugs, and 30 AI test cases. Doc 3.2 has user flows, Doc 4.2 personas, Doc 5.4 security and performance rules |
| `sources/session6/` | `docs/session-notes/s06-2026-12-03/` | Week 3 brief, deck text, 20-flow handout (HTML and text), Gemini notes, transcript |
| `sources/week2-design/` | `assignments/03-feasibility-brief/submissions/` | Our Week 2 ADR (`adr/2026-ATS-001.md`), architecture (`08-architecture.md`), three-week plan (`09-backlog.md`) |

## Slides, course info and previous work

| Link | Course repo path | What to use it for |
|---|---|---|
| `sources/sessions/` | `docs/session-notes/` | Every session and check-in: decks (`slides.pdf`, `slides/` images, `slides-text.md`), transcripts, summaries, delivery briefs. Session 5 has the NFR targets; the 28 Nov check-in is the Week 2 clinic (the likely Saturday format) |
| `sources/assignments/` | `assignments/` | `outcome.md` (expected outcome, gates, checks; overrules any spec) and `taste.md` (writing rules). Previous work: `01-product-foundation/` (Week 1, `hw0.md` = case baseline), `02-viability-brief/` (gate ledger, metric tree, impact statements, $0.074 per run), `03-feasibility-brief/` (Week 2), `04-final-pitch/` (spec) |
| `sources/course-docs/` | `docs/` | `program.md`, `sessions.md`, `resources.md`; `pragmati/` (case analysis, start with `00-fde-onboarding-guide.md`); `peer-work/` (other learners' briefs, compare only, never copy); `recruiting-books/` (ATS and hiring book notes) |
| `sources/reports/` | `reports/` | `fde-proposal/v2/` (published site of artifacts 01–09), `pragmati/` (V1 case report, numbers rechecked against the data room), `fde-breakeven/`, and guidance notes (`What makes a good ADR.md`, `Judging architecture diagrams.md`) |
| `sources/research-notes/` | `research_notes/` | `session6-fix-matrix/` (in-class fix analysis, `margin.md`, week-1 AI brief) and notes behind the reports |
| `sources/class-notes/` | `notes/` | The owner's own class notes (`note4.md`–`note7.md`). Read, never rewrite |
