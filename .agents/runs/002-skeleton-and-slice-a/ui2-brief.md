# Brief: UI, round 002 wave 2 (owner feedback pass)

Speed mode (owner, 4 Dec): plan and build in one step, no outside questions, decide and log in your report.

**Goal:** a person who knows only "Carbon Bank" and "Silico" opens the demo, knows at once where they are, can read every screen, enjoys using it, and can make a job and see where it went.

**Read first:** `docs/feedbacks.md` (the owner's words: items 1, 2, 6, 7 are yours), `.agents/owner-feedback.md`, `.agents/DONE.md` defaults 47 to 52, 54, 55, 60, 61, 65, 66, `.agents/GUIDE.md` (sections 1, 3, 7, 8), `.agents/roles/ui.md`, `.agents/checks/ui.md`, `.agents/checks/gates.md`, `web/CLAUDE.md` and the `CLAUDE.md` files under `web/src/`. Agent-written docs are moving today from `docs/architecture`, `docs/product`, `docs/ai` to `.agents/docs/...`: look in both places.

**Your files:** `web/src/**` except `web/src/api/client.ts` (the backend owner is switching it to the real routes now; you may add fields to `web/src/api/types.ts` and to `web/src/fake/`), `web/index.html`, `web/public/**`, `.agents/checks/ui.md`, `.agents/docs/ui-style.md` (new: the style note), `.agents/owner-feedback.md` (your rows only), `.agents/runs/002-skeleton-and-slice-a/ui2-report.md`.

**Do not touch:** `app/`, `db/`, `fixtures/`, `docs/` (owner's), `sources/`, `.agents/decisions.md` rows of others, `.agents/STATUS.md`. `web/src/screens/SignIn.tsx` may have been changed by the backend owner an hour ago: read it as it stands and build on it.

**What to build, in this order** (each is a row in `.agents/owner-feedback.md`):

1. **Item 2, default 61: where am I, and can I read it.** A made-up logo (inline SVG, no real brand) and the client's name in the header of every screen, with that client's accent colour used across the screen (Carbon Bank and Silico must look clearly different at a glance). The client's look comes from data on the session (`client.name`, a colour, a logo key), never from an `if` on a client code in a screen. Body text 16 px or larger, nothing a user must read under 14 px, contrast 4.5 to 1 or better, no grey on grey. Check every screen.
2. **Item 1, default 60: sign-in.** Two large cards, Carbon Bank and Silico, each with its logo; one click signs in as that client's demo lead (the user with `primary: true` from `GET /api/session/users`). Below, a closed fold "See it as another role": the other users grouped by client, each with one plain line of what that person can and cannot see (`can`). If the backend has not sent `primary` and `can` yet, add them to the fake data and code against them.
3. **Item 7, default 66: making a job.** "New job" shows the templates by name as cards to pick from (`GET /api/job-templates`; in fake mode from `fixtures/seed/job_templates.json` copied into the fake data), a pasted text, or the HR position (shown only when the session says the client has one). After "Create" the user lands on that job's page: its drafted criteria, and one clear next action ("Confirm criteria", then "Upload CVs"). The job is first in the jobs list, marked new. At every step the page says in one line what happens next.
4. **Item 6, default 65: motion and delight.** In the manner of Hyperplexed's public demos: cards that react to the pointer (a soft glow that follows it), lists that arrive in a stagger, numbers that tick up, a clear state change after every action (a row that moves, a chip that flips), run progress that feels alive, a sign-in page with character. Motion explains what changed, lasts 150 to 400 ms, never blocks a click, and is off under `prefers-reduced-motion`. CSS and small hooks only: no animation library, script stays under 300 KB. Write the patterns you used, each in two lines, in `.agents/docs/ui-style.md` (first line `Agent draft.`). His account publishes no agent skills (checked 4 Dec: eight small demo repos, two under MIT); copy no code from it, use the ideas.
5. Words: the screens say "branch", "department" or "client pod" from the unit's own kind, never "team".

Use the `frontend-design` skill if your session offers it.

**Rules that bite here:** no client name or code in a condition anywhere in `web/src` outside the fake data (`.agents/platform-core.md`; a gate checks this). Every word on screen in the plain style of the guide, section 7. Keep `VITE_FAKE_API=1` working: it is how you check your screens.

**Done when:**
- `cd web && npm run build` passes; script size printed.
- Screenshots of every changed screen for both clients, at 1366 by 768, in `.agents/local/ui2/` (run the fake mode and a headless browser, as in the first UI round; see `web/CLAUDE.md`).
- A pattern scan of `web/src` (not `fake/`) for `carbon`, `silico`, `ten_` in code: 0 hits. Paste the command and output.
- Smallest font size and lowest contrast found on each screen, measured by a script, pasted.
- Rows 1 (the page part), 2, 6 and 7 (the UI part) of `.agents/owner-feedback.md` updated: state, commit, screenshot path.

**If stuck:** take the default nearest `DONE.md`, write it in the report, move on.

**Commits:** commit your own paths by name (never `git add -A`; other agents have uncommitted files), `git pull --rebase` before `git push` to `main`, message ends with `Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>`. A push is live in about 3 minutes. Never commit `.env`.

**Report to:** `.agents/runs/002-skeleton-and-slice-a/ui2-report.md`, in the shape of `.agents/runs/_report-template.md`. Two cold gates rerun every claim: paste exact commands and output, claim only what a rerun reproduces.
