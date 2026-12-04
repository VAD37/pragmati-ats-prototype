# tests/ index

- [ux/CLAUDE.md](ux/CLAUDE.md): headless browser walks that measure what a task costs a user: clicks, mouse travel, scrolls, screen changes, things that move. Run by the user tester.
- [unit/CLAUDE.md](unit/CLAUDE.md): Python unit tests, `uv run pytest`: the mask step, opening a ZIP, the score, months of work, the AI reply check, outside calls. No database. Written by the server owner.
- [checks/CLAUDE.md](checks/CLAUDE.md): the check command, `node tests/checks/run.ts`. One line per check of every role and per exit line of the stage, plus the scoreboard summary. Run by the test owner.
- [story/CLAUDE.md](story/CLAUDE.md): the story run, `node tests/story/run.ts <base URL>`: every must step on the real screens, as each client's user, in headless Chromium. Its rows feed the check command's must step count. Run by the test owner.
