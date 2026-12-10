# Build list: today's screens → the contracts

Ranked by what blocks the persona on the demo path (flow.md). Size: S ≤2 h, M ≤half a day, L more. Screenshots of today (1366×768, live, 9 Dec) are in `.agents/local/ux/`. **API** = changes a request or reply. **SCHEMA** = changes the database. Nothing here needs SCHEMA.

## Ranked changes
1. **Progress in three words, one bar** (S–M). Replace the five counters Received / Read / Identity hidden / Screened / Done with "N of M ready to review · K still reading · F could not be read" ([progress.md](progress.md)), as a new `ReadingLine` used on the job page and the per-file page. Per-file table words: Ready / Still reading / Could not read / Already in your library. Recruiter view of `/runs/:id` hides AI calls, AI cost, Time, Mock, "All details", "AI calls of this batch", consent. No API (ready = `stages.done`, could not = `failed`). Group G1.
2. **No dead-end hand-offs** (S). Upload → straight to the job's list (drop the "files accepted / Watch this run" page). Confirm criteria → straight to Upload. No API. Group G1.
3. **Contact after Add to shortlist** (M) · **IN PROGRESS (other builder, with guest no-leak test).** Contract: [candidate.md](candidate.md). **API** (contact for a shortlisted person only, never on guest routes). Group G3.
4. **Cut the job page** (M). Above the fold: ranked list with a why-line, shortlist bar, progress line. Behind one click: decision/source/tag filters and search ("Filter"), "Missing must-haves first", "Screen again", Tags, Notes, job description and "What this job asks" ("Job criteria" button). Remove "AI cost added" from this page. Why-line text from a new `job/why.ts` ("Meets 5 of 6 must-haves. Short: 3 of 4 years in DevOps"). No API. Group G2.
5. **Years must-have: numbers and a fair rule** (M). Show "Needs 16 years in DevOps · CV shows 3.2" in row and panel. Rule: "short" (partly) only when CV years ≥ half the need, else "not met" (core must-have → Low fit), so a 3-year junior can never top a 16-year requirement. A years result with no real line says "No line found" (today it quotes "Hải Phòng"). **API** (additive: `years` on a years result, already in `scoring.py` output). Scoring rule change: rerun the golden set and re-screen the live seed before the demo. Group G4.
6. **Recruiter side menu** (S). For role `recruiter`: Home, Jobs, CVs, Shortlists, Settings. Hide Runs, Links (reach from Shortlists), Activity log, AI cost, AI check, Operations, Modules (keep for `admin`). No API (`me.role` exists). Group G5.
7. **One primary button per screen** (S). New job: template cards become selectable tiles, one "Create job". Upload: import buttons outline. Job page: "Hide identity" stops being a blue button. No API. Groups G5 (NewJob, ImportPanel), G6 (ShareBar).
8. **Send in one step** (S). Drop "Identity is not hidden yet…" and "Hide identity now" (send already hides). Button names the reviewer ("Send to Olivia"). Sent view ends with "Next: her answers show on Home." Shortlist bar: names + primary "Send shortlist (n)", disabled with its reason at 0. No API. Group G6.
9. **Home: one "Needs you"** (S–M). Merge "Answers waiting for you" into "Needs you"; running uploads link to the job, not the run; counters, 14-day chart and fit bar go below the fold. No API. Group G5.
10. **Guest: Yes / Maybe / No and auto-next** (S). Guest-only label "Maybe" for hold; after "Send answer" scroll to the next unanswered person; header "from Silico · answer by <date>". No API. Group G6.
11. **Words sweep** (S). Banned words per contract out of `en.ts`/`vi.ts` for recruiter screens ("run", "screened", "identity hidden", "AI cost", "Delete" → "Remove" for reviewers). Each group does its own keys.
12. **Persona quiz after each group** (S, no code). Fresh screenshots + [persona-quiz.md](persona-quiz.md) with a cold Haiku; a wrong answer reopens the item.
13. **Rules-only visible** (S–M). Row and panel marks by screened-by value (`ai` / `rules_only` / `needs_person`, already in the list reply): "Keyword check" tag, "Check by hand" in the fit's place, "AI" vs "Keywords" on a changed fit, the AI line in the job's status slot with 3 plain reasons and "Read the 12 again", "Set fit" for no fit. Contracts: [job.md](job.md), [candidate.md](candidate.md). **API** (additive: `by_screened` counts in the list reply). Group G7.
14. **Export list** (S). Quiet "Export list (49)" in the job header, CSV columns, BOM, formula guard as [job.md](job.md) Export. **API** (new `GET /api/jobs/{id}/export.csv`, `app/api/export.py`). Group G8.
15. **Inspector Controls + What the AI saw** (M). Two tabs, no primary, ≥14 px ([inspector.md](inspector.md)). **API** (additive: `faults_allowed` in `GET /api/admin/ai-control`). Needs G7's `data-cv-id` on the candidate panel. Group G9.

## Parallel groups (disjoint files)
| Group | Items | Files it owns |
|---|---|---|
| G1 Progress and hand-offs | 1, 2 | `web/src/ui/Progress.tsx` (new), `ui/kit.tsx` (`Track`), `screens/RunPage.tsx`, `screens/Upload.tsx`, `screens/job/CriteriaReview.tsx`, `i18n/pages.*.ts` (`up.*`) |
| G2 Job page | 4 | `screens/job/Screened.tsx`, `screens/job/JobHead.tsx`, `screens/job/why.ts` (new). Swaps the live strip for G1's `ReadingLine` once G1 lands (one line) |
| G3 Candidate panel | 3, then 5's panel text | `screens/job/QuickLook.tsx`, `job/actions.tsx`, `job/CvReader.tsx`, contact API. Owned by the in-progress builder until merged |
| G4 Scoring | 5 | `app/ai/scoring.py`, `app/api/screening.py`, `web/src/api/types.ts` (`results[].years`), `evals/`, scoring tests |
| G5 Shell, home, new job | 6, 7, 9 | `web/src/shell.tsx`, `screens/Home.tsx`, `screens/share/NeedsYou.tsx`, `screens/share/index.tsx` (`AnswersPanel`), `screens/NewJob.tsx`, `screens/upload/ImportPanel.tsx` |
| G6 Share and guest | 7 (ShareBar), 8, 10 | `screens/share/ShareBar.tsx`, `share/SendDialog.tsx`, `share/Shortlists.tsx`, `screens/guest/Guest.tsx`, `i18n/share.*.ts` |
| G7 AI state on list and panel | 13 | `screens/job/Screened.tsx` (status slot, strip), `job/CvRow.tsx`, `job/QuickLook.tsx`, `job/actions.tsx`, `ui/aiTrouble.ts`, `app/api/screening.py` (`by_screened`) |
| G8 Export | 14 | `app/api/export.py` (new), `app/api/server.py` (1 line), `web/src/api/*` (one call); the header button goes in through G7's `Screened.tsx` edit or after it |
| G9 Inspector tabs | 15 | `web/src/inspector/*`, `web/src/api/admin.ts`, `app/api/ai.py` (`faults_allowed`) |

- Shared files: `i18n/en.ts` and `vi.ts`. Each group edits only its own key prefix (`run.*`/`stage*` G1, `scr.*` G2, `ql.*` G3, `home.*`/`nav.*` G5) and adds the Vietnamese key in the same commit.
- 10 Dec: G7, G8 (API), G9 in parallel; G8's button lands after G7 merges (one owner of `Screened.tsx`). Keys: `scr.*`/`ql.*` G7, `insp.*` G9.
- Order for tonight's demo: G1, G2, G6, G5 can start now; G4 needs a golden-set rerun before it ships; G3 waits for the contact builder, then adds the years line from G4.
