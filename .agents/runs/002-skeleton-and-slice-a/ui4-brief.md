# Brief: UI fixes after gate 3, round 002 wave 5

Speed mode (owner, 4 Dec): plan and build in one step, no outside questions, decide and log in your report.

**Goal:** the three "fix now" items of the production review of the screens are closed, each with a check that fails without the fix; then the next items of its list, in order, as far as they go.

**Read first:** `.agents/runs/002-skeleton-and-slice-a/gate3-web.md` (every item has file, line and the smallest fix; sections (a) and (c)), `ui3-gates.md` in the same folder if it exists (gates 1 and 2 on your last wave: fix every failed item there too), `.agents/checks/gates.md`, `.agents/GUIDE.md` sections 5, 7, 8.

**Your files:** `web/**`, `.agents/checks/ui.md`, `.agents/docs/ui-style.md`, `.agents/owner-feedback.md` (your rows), your rows in `.agents/decisions.md`, `.agents/runs/002-skeleton-and-slice-a/ui4-report.md`. **Do not touch:** `app/`, `db/`, `tests/`, `scripts/`, `deploy/`, `docs/`, `sources/`, `.agents/STATUS.md`. A server agent is working in `app/`, `db/` and `tests/` with uncommitted files.

**Build, in this order; one push after item 3, one at the end:**

1. **Fix now 1: one bad reply must not blank the app.** An error boundary around each page and around the app: the page says in one plain line that this part could not be shown, with "Reload"; the shell and the other pages keep working. A reply missing a field shows that page's error state, not a white screen.
2. **Fix now 2: a session that ends.** One handler for 401 in the client: the session is cleared, timers stop, the user lands on the sign-in page with one line saying the session ended; no "Try again" loop, no stale name in the sidebar. The in-memory caches are cleared on "Switch client" too.
3. **Fix now 3: no pilot words written by the UI.** Role names come from the server's labels (`role_label`), the job reference from `client.job_ref.label` everywhere (no "position" in the dictionaries for it), and the columns of the reference list ("Grade", "open") from what the server sends or from neutral words. Scan after: no `position`, `grade`, `bank`, `pod`, `branch` in `web/src` outside `fake/` as a screen word.
   **Push.**
4. The screened list tells the truth: it refreshes when a run ends and after a decision; CVs with no band are counted.
5. The job description: the server is adding `description` to the job (stored and returned); make the screen's edit keep it once it answers, and keep today's line while it does not.
6. The other 8 screens in the two dictionaries; the language switch keeps a half-filled form.
7. Keyboard and focus: dialogs trap focus and give it back to the opener; the quick look, the tag box, the bell panel, the two switches reachable and usable by keyboard.
8. Contrast by construction: text on the accent picks black or white by the accent's luminance, so any client colour holds 4.5 to 1 in both themes; a script proves it for the three seeded accents and one light accent.
9. `?next=` accepts only a path inside the app.
10. Build: React and the router in their own chunk; pages loaded on demand where it is cheap; main script size printed.

Not yours: the missing-asset rule in `deploy/Caddyfile`, generated types, headless walks in CI, the `react-router` advisory (say in the report which version clears it and whether the upgrade is a patch).

**Rules that bite here:** shared working tree: never `git stash`, `git reset` or check out a file that is not yours; commit with explicit paths (`git commit -m "..." -- <paths>`); sync with `git pull --no-rebase --no-edit`. The hook and CI stay green with no ceiling raised. No client name or code in a condition; nothing under 14 px; fake mode keeps working; script under 300 KB.

**Done when** (paste commands and output): for items 1 to 3, the check that fails before and passes after (a headless run in fake mode is fine: a reply with a renamed field; a forced 401; the word scan); `cd web && npx tsc --noEmit && npm run build` with sizes; `node tests/checks/health.ts` ends PASS; on the live site after your last push: sign-in, one page per client in both languages, page errors 0.

**If stuck:** ship the items done, list the rest as left. Items 1 to 3 come before everything else.

**Report to:** `.agents/runs/002-skeleton-and-slice-a/ui4-report.md`, shape of `.agents/runs/_report-template.md`.
