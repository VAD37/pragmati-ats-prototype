# tests/ index

- [ux/CLAUDE.md](ux/CLAUDE.md): headless browser walks that measure what a task costs a user: clicks, mouse travel, scrolls, screen changes, things that move. Run by the `checker` agent (GATES U3 to U7).
- [unit/CLAUDE.md](unit/CLAUDE.md): Python unit tests, `uv run pytest`: the mask step, opening a ZIP, the score, months of work, the AI reply check, outside calls. No database. 
- [checks/CLAUDE.md](checks/CLAUDE.md): the code-health command, `node --no-warnings tests/checks/health.ts` (GATES C1), and its baseline.
- [story/CLAUDE.md](story/CLAUDE.md): the story run, `node tests/story/run.ts <base URL>`: every must step on the real screens, as each client's user, in headless Chromium. Run by the `checker` agent (GATES C6).
