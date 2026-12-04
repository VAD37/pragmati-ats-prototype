# Brief: UI, round 002 wave 4 (gate fixes, then the owner's screen items)

Speed mode (owner, 4 Dec): plan and build in one step, no outside questions, decide and log in your report.

**Goal:** the sign-in page is two clients and nothing else, and the owner's screen-side feedback items that need no new server route are on the live site.

**Read first:** `ui2-gate1b.md` and `ui2-gate2b.md` in this folder, `.agents/owner-feedback.md` (rows 1, 13 to 21), `docs/_old_feedback` (the owner's words; `docs/feedbacks.md` was emptied by the owner on 4 Dec, read it too in case of new lines), `.agents/DONE.md` defaults 60, 62, 71 to 80, `.agents/docs/architecture/api.md` ("Added by backend, round 002").

**Your files:** `web/src/**` (the core agent may rename fields in `web/src/api/types.ts` and `web/src/fake/**` while you work: pull before you edit those two, keep your changes there small), `web/index.html`, `web/public/**`, `.agents/checks/ui.md`, `.agents/docs/ui-style.md`, `.agents/owner-feedback.md` (your rows), `.agents/runs/002-skeleton-and-slice-a/ui3-report.md`, your own rows in `.agents/decisions.md`.

**Do not touch:** `app/`, `db/`, `tests/`, `scripts/`, `fixtures/`, `docs/`, `sources/`, `.agents/STATUS.md`.

**Part 1, gate fixes (push first):**
1. Sign-in (gate 1 rerun, default 60): remove the fold "See it as another role" and every persona line; no "demo" and no "demo lead" on the page (`SignIn.tsx` lines 49, 51, 122); the shell button says "Switch client"; the fake users are one person per client with a person's name. The page shows whatever `GET /api/session/users` sends with `primary: true`, one card per client; the server will soon send exactly one user per client.
2. The "Met" result mark: its glyph on its fill reaches 4.5 to 1 (gate 2 measured 3.77 to 1).
3. Job title: at most 80 characters in the form (the stored cap).
4. Errors: when the error body has `field`, use it to place the message; keep the word match only as the fallback (the server is adding `field`).
5. Field names the server is about to change, read both until it lands: `external_ref` (was `hr_position_id`), `client.job_ref = {label, required}` (was `client.hr_system`), list route `GET /api/job-refs` (was `/api/hr-positions`; try the new one, fall back to the old on 404).

**Part 2, owner items, in this order; ship each when it works:**
6. Row 20, default 80: the CV is read in the page (the quick look or a side panel shows the CV's text from the text route the quick look already uses; pages marked if the data has them). Remove every download link and button for the original file.
7. Row 19, default 79: the job page shows the title and the full description; both can be edited (the patch route exists; after criteria are confirmed, show what the server allows and its refusal text beside the field).
8. Row 13, default 72: tags are picked by typing: a search box that filters the tag list as you type, works with 500 tags, creates a new tag from the typed text; the screened list can be filtered by tag the same way. No dropdown of everything.
9. Row 14, default 73: a bell in the header with a count, opening "Recent": the last events of this client from the activity route, newest first, each a plain sentence with its time and a link to the job or run. The count is events since the panel was last opened (kept in the browser).
10. Row 15, default 74: two CVs with the same name are told apart everywhere a person is listed: a second line with what differs (last employer or title, place, source, upload date), from fields the list already has.
11. Row 18, default 78: a theme switch in the header: light, dark, and the client's colour stays the accent in both; remembered in the browser; every screen holds 4.5 to 1 in both.
12. Row 17, default 77: a Vietnamese and English switch in the header, remembered in the browser. All screen words come from one dictionary file per language; data from the server is shown as sent. Vietnamese wording plain and natural, as a recruiter in Vietnam would say it. If a full pass does not fit, do the shell, sign-in, jobs list, job page and screened list, and list the screens left.

Not in this wave (they need the server): Settings that edit, old-CV filter, reuse of held CVs, import from sources.

**Rules that bite here:** no client name or code in a condition outside `web/src/fake/`; nothing under 14 px, body 16 px; motion off under reduced motion; script under 300 KB (now 264.5 KB: the two dictionaries and the theme must fit; split a chunk if needed and say so); fake mode keeps working. A pre-commit hook runs on commit; commit with explicit paths (`git commit -m "..." -- <paths>`), never a bare `git commit`: the shared index holds other agents' staged files. Each push costs an 8-minute deploy with a short 502: batch your pushes (part 1 as one, part 2 as two or three).

**Done when:** `cd web && npm run build` passes with the size printed; screenshots at 1366 by 768 of each changed screen for both clients, light and dark, English and Vietnamese, in `.agents/local/ui3/`; the pattern scan for `carbon|silico|ten_` outside `fake/`: 0; smallest font and lowest contrast per screen by script; on the live site after your last push: the sign-in page has two cards and no other text about people, and items 6 to 12 each shown working once (one line each); your rows in `.agents/owner-feedback.md` updated.

**If stuck:** take the default nearest `DONE.md`, write it in the report, move on.

**Report to:** `.agents/runs/002-skeleton-and-slice-a/ui3-report.md`, shape of `.agents/runs/_report-template.md`. Three gates rerun every claim.
