# Brief: security, round 002

**Goal:** every hole in the security design is on paper before the code exists, each with the must step it breaks and the smallest fix.

**Works cold.** Read only: `.agents/GUIDE.md` (sections 1, 4, 7), `.agents/roles/security.md`, `.agents/checks/security.md`, the nine questions in `.agents/DONE.md` section 2 ("Security design") with steps 4, 11 to 17 and P1 of section 3 and defaults 23, 24, 27, 28 of section 5, then `.agents/docs/architecture/security-design.md`, `tables.md`, `api.md`, `events.md`, `mocks.md`, `system-map.md`, and `.agents/docs/ai/ai-contract.md`. Do not read any plan, report or brief of another role.

**Your files:** `.agents/runs/002-skeleton-and-slice-a/security-report.md`, `.agents/checks/security.md` (bring up to date briefly).

**Attack on paper:** for each of the nine questions, try to see, change or leak what a user should not: another client, pod or pay band; a link level above the one granted; a forwarded or guessed link; an erased person who is still somewhere (stored AI replies kept after a reset, the spool, logs, metrics, events, search data, backups); what reaches the AI; a hidden instruction in a CV; a client module reading past its client; the public site spending the budget or filling the disk; the open mock message box; the shared database login of api and jobs.

**Report:** one row per hole: what an attacker does, what they get, the must step it breaks or "none", how sure you are, the smallest fix, and which file the fix belongs in. Then: holes open on a must step (count), questions fully answered (of nine), and whether the step 17 walk misses any table or store. Shape of `runs/_report-template.md` for the rest. Fix nothing.
