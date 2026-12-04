# tests/story/ index

The story run: `node tests/story/run.ts <base URL> [--client carbon|silico|northwind] [--step 7 | 3-9 | 12,13,P1] [--video] [--headed]`. One function per must step (`1` to `18`, `P1` to `P5`) in story order, in headless Chromium, as each client's sign-in user, on the real screens. Step 14 and the refused links of step 15 open in a fresh browser context with no session. Each step reads exact values off the page and, where the step names stored events or rows, the same number from the API (or the database, for counts no route shows). Output: one `PASS` or `FAIL` line per step and client with the reason and a screenshot under `.agents/local/stories/<run>/`; exit 1 when a step fails. Rows go to `.agents/local/stories/results.json`, which the check command reads (`tests/checks/steps/<id>.ts`, no second counting).

Run it on a freshly reset and seeded stack (a repeat is skipped as already held and the counts then differ). Carbon Bank and Silico count; Northwind runs the steps that need no module and skips the others.

- `run.ts`: options, browser, sign-in, one try per step, rows. `steps.ts`: the list. `lib.ts`: the context, the API through the browser's own session, rows. `ui.ts`, `data.ts`, `pdf.ts`: what a user does, the fixture files and ZIPs, a one-page PDF no earlier run read.
- `present.ts`: `node tests/story/present.ts <base URL> [--client carbon]`, the presenter walk on a seeded stack: the screens in story order, paced, filmed (3 minutes at most) to `.agents/local/stories/video-<client>/`. Changes nothing.
- `s01.ts` to `s18.ts`, `sp1.ts` to `sp5.ts`: the steps. No `any` and no `as` casts here (health row 6): API answers are `Json`.
- Steps that need the database (the 72-hour link, erase, home counts, events, numbers, reset): `STORY_SQL_CMD` is a command that runs SQL from stdin on the stack under test; the local stack `stories` on port 8095 has a default. `STORY_RESET_CMD` and `STORY_SEED_CMD` do the same for P5.
- Local stack: `docker compose -p stories` with `AI_MODE=mock`, port 8095. Never the shared `pragmati-dev` stack on 8080. Never upload the volume set to the live site.
