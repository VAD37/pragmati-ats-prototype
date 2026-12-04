# fixtures/seed/ index

Seed data for both clients, as JSON. Not tied to table names; builders map it to the tables in `.agents/docs/architecture/tables.md`. Shape follows the data-room sandbox (tenant ids `ten_carbon_bank` and `ten_silico_vn`, org units, positions). `pods.json`, `users.json` and `third_client.json` are kept by hand. `../cvs/generate.mjs` (through `../cvs/lib/seed.mjs`) reads the unit and user lists and never writes them (it stops with a plain message when a unit has no kind or manager, a unit's parent is not a unit, a client has not exactly one `sign_in` user, or a position, job or user names a unit that is not in `pods.json`); it writes the other files here.

- `clients.json`: the two tenants and their settings (link level, 72 hours, 5 tries, pay band or pod filter).
- `pods.json`: every unit of both clients, with its kind, the unit it sits under and its named manager (who checks its shortlists). Carbon Bank: 6 main branches, 42 branches under them, 8 head-office departments. Silico: 18 client pods, one per end client. Also each client's own words: `unit_kinds`, `reviewer_roles`. The data room gives the counts; every name is made up.
- `pay_bands.json`: Carbon Bank bands and who may see which (the branch manager cannot see executive).
- `users.json`: one recruiter per client with every unit and the top rank (`sign_in: true`: the only users on the sign-in page), and nine users kept for the access tests only (never listed). No reviewers: each unit names its own in `pods.json`.
- `third_client.json`: a made-up third client (Northwind Retail Group) as rows and settings only: regions and stores, its own words, a rank ladder of 2, two users, a job reference with no outside system. It is the third card on the sign-in page (its setting `sign_in_user`); the test plain-client.mjs in tests/api walks steps 1, 2, 5 and 9 as its user and asserts it has no module.
- modules.json: the modules each client has, in the order the loader runs them, with their settings (`client_modules`), and the module that names each client in events (`clients.module`). The plain client has none.
- `positions.json`: budgeted positions in the mock HR system, with states budgeted, filled, frozen. Silico has none.
- `sources.json`: source labels per client. `tags.json`: tag list per client. `job_templates.json`: templates per client.
- `jobs_seed.json`: jobs that already exist at the start: closed, draft, criteria drafted but not confirmed. None of the 12 jobs in `../jobs/` is created yet.

Load the CVs through the upload screen, not the seed: the 100 files in `../cvs/files/` and the batch labels in `../cvs/manifest.json` (source, batch, consent time).
