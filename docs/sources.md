# Sources

`sources/` holds read-only links into the course repo: junctions to `D:\studies\641labs` on Windows (recreate with `scripts/link-sources.ps1`), symlinks to `/Users/vad/projects/641labs` on the Mac. They are gitignored.

**Search with `rg -L`** (follow links). A plain `rg`, or a Grep tool built on it, skips the links and returns nothing; opening a file by its path works either way. Never edit through them: the course repo owns those files.

Not linked on purpose: the Session 5 lab (`labs/pragmati-talentflow-lab`, off limits here) and the instructors' answer pack.

## Local source workflow

For each new session or assignment, save the files future agents will read in the private [course repository](https://github.com/VAD37/641labs). Use the session directory for slides, notes and transcripts, and the assignment directory for requirements. Record the original URL and local path here. For recordings, keep the timestamped transcript and notes, including useful figures. The video URL is sufficient. For Downloads, compare the file contents with the course copy. Mark a missing resource pending until its local copy opens and its contents have been checked.

A fresh prototype checkout has no `sources/` links. Clone the private course repo alongside it (`git clone https://github.com/VAD37/641labs.git ../641labs`) or use an existing checkout. Open the course paths below directly. On Windows, [link-sources.ps1](../scripts/link-sources.ps1) creates the shortcuts. The [course resource directory](https://github.com/VAD37/641labs/blob/master/docs/resources.md) lists original Drive folders for the earlier sessions and clinics.

## Final showcase and class materials

Paths in this table are relative to the local `641labs` checkout unless stated otherwise.

| Material | Original or online reference | Verified local copy |
|---|---|---|
| Shared class materials | [Course Drive](https://drive.google.com/drive/folders/1P-xV0zwCuww6whsFJLtzxUEPDVwbE_a6) · [Class Recordings](https://drive.google.com/drive/folders/17SaF4ISaMoHxPzdDJzRTkrUvGETI3W45) | `docs/session-notes/` holds Class 1 study materials. Use the Class 1 folder when a second class covers the same topic. |
| Session 8, 9 Dec | [Folder](https://drive.google.com/drive/folders/1QnxZp12SKvdU3jkCIYhSPs2U7JSf7i5N) · [Quick notes](https://docs.google.com/document/d/1M--1wQp8sY-Q_v8a2_z6nSxTlcqL-Hp1CvCsZYjMuzU/edit?tab=t.keqrty9vsbq9) · [Full notes](https://docs.google.com/document/d/1M--1wQp8sY-Q_v8a2_z6nSxTlcqL-Hp1CvCsZYjMuzU/edit?tab=t.1qf01r89grgz) · [Transcript](https://docs.google.com/document/d/1M--1wQp8sY-Q_v8a2_z6nSxTlcqL-Hp1CvCsZYjMuzU/edit?tab=t.cq1rwd453xtz) · [Recording](https://drive.google.com/file/d/1zK-SXNgTJP-7GyhAYyb2--Ej7iqiy_fI/view) | `docs/session-notes/s08-2026-12-09/` contains `quick-notes.md`, `gemini-notes.md`, `figures/` and `transcript.md`. The [in-class chat](https://github.com/VAD37/641labs/blob/master/notes/note8-chats.md) is in `notes/note8-chats.md`. |
| Session 7, 7 Dec | [Shared slide PDF](https://drive.google.com/file/d/177y7raEUu0-i7-9DUo3DSL_x-ZpQG0TC/view) · [Session folder](https://drive.google.com/drive/folders/1iUjQZDoSarmxAutB1FFjzBvqRcjkHCUT) · [Meet notes and transcript](https://docs.google.com/document/d/1e9yWKp5CxieMtdA9fguGBspwBnFbhGPKPl8N4FpwAeQ/edit) | `docs/session-notes/s07-2026-12-07/` contains `slides-official.pdf`, searchable slide text, notes and transcript. The PDF matches `FDE_Session_7.pdf` in Downloads byte for byte. |
| Sessions 5–6 and recruiter clinic | [Session 5 slides](https://drive.google.com/file/d/1UsSdt5f5qghFRok5HvwNGiKuflhIJxLM/view) · [Session 5 transcript](https://docs.google.com/document/d/1X9ydE7_C6sPqOpLH3SYZyJNDoWV9HFSMqWoMEJRxqLM/edit?tab=t.hpfpf412lnk1) · [Session 6 slides](https://drive.google.com/file/d/1SQPLeqRZT3Lv5j0CQ_5q9XqEjH2DHmSj/view) · [Flow handout](https://drive.google.com/file/d/1r8GJpEzHgr-Yzmkd12c85wemIXL3J3T6/view) · [5 Dec clinic](https://drive.google.com/drive/folders/1HNK0fcZWPDVTMZMxlYrKkzn02wSzvBQI) | `docs/session-notes/s05-2026-11-30/`, `s06-2026-12-03/` and `checkin-2026-12-05/` under the same parent. The Session 5 PDF and Session 6 HTML match Downloads. |
| Saturday clinic, 12 Dec (no recording) | Released in class; files arrived in Downloads 14 Dec | `docs/session-notes/clinic-2026-12-12/`: Clean Data Room v2.0 (overrides all earlier case figures), Pragmati Design System v2.0 (required), Silico Design System v1.0 (optional). |
| Silver benchmark data, 14 Dec | [Djinni candidate profiles (MIT)](https://huggingface.co/datasets/lang-uk/recruitment-dataset-candidate-profiles-english) · 7 live job postings listed in `silver/jds/README.md` | `.agents/local/silver/` (gitignored): public pool, 49 masked Vietnamese CVs, full JD texts, labels. See [silver/dataset.md](../silver/dataset.md). |
| Final showcase requirements | [Official brief in the course repo](https://github.com/VAD37/641labs/blob/master/assignments/07-final-showcase/requirements.md) | `assignments/07-final-showcase/requirements.md` matches the downloaded Markdown after the five-line provenance header. Use this brief for deliverables, rubric and deadlines. |
| Showcase preparation | [Assignment 07 index](https://github.com/VAD37/641labs/blob/master/assignments/07-final-showcase/AGENTS.md) · [Deck outline](https://github.com/VAD37/641labs/blob/master/assignments/07-final-showcase/deck-outline.md) · [Prototype handoff](../.agents/docs/handoff-2026-12-10.md) · [Live demo](https://pragmati-demo.vad37.com) | `assignments/07-final-showcase/` contains the checklist, plan, outline, economics and Q&A. |
| Prior evidence | [Original data room](https://drive.google.com/file/d/1w-_CMyl716q08DIRtrfhu-UAThVC9o-l/view) · [Artifacts 01–09](https://github.com/VAD37/641labs/tree/master/reports/fde-proposal/v2) · [Week 2 peer deck](https://github.com/VAD37/641labs/blob/master/docs/peer-work/assignment-3-feasibility/hoang-vo.pdf) | `case-study/pragmati-data-room/pragmati_data_room/`, `reports/fde-proposal/v2/` and `docs/peer-work/assignment-3-feasibility/hoang-vo.pdf`. The peer PDF matches `Week2-Delivery-v2-HoangVo.pdf` in Downloads. |

**Pending as of 14 Dec 2026.** The Session 8 deck arrived and matches `s08-2026-12-09/slides-official.pdf`. The coordinator email for submission is still unconfirmed. The [course onboarding notes](https://github.com/VAD37/641labs/blob/master/docs/session-notes/s01-2026-11-16/notes-summary.md) identify the private Discord channel used for announcements.

## Week 4 validation work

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
