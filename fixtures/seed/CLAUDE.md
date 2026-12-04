# fixtures/seed/ index

Seed data for both clients, as JSON. Not tied to table names; builders map it to the tables in `.agents/docs/architecture/tables.md`. Shape follows the data-room sandbox (tenant ids `ten_carbon_bank` and `ten_silico_vn`, org units, positions). Made by `../cvs/generate.mjs`.

- `clients.json`: the two tenants and their settings (link level, 72 hours, 5 tries, pay band or pod filter).
- `pods.json`: Silico pods (US, US health, EU, SG) and Carbon Bank org units.
- `pay_bands.json`: Carbon Bank bands and who may see which (the branch manager cannot see executive).
- `users.json`: demo users per user type (recruiter, admin, presenter, hr director, branch manager, delivery lead, pod recruiter) and the two reviewers, who have no account.
- `positions.json`: budgeted positions in the mock HR system, with states budgeted, filled, frozen. Silico has none.
- `sources.json`: source labels per client. `tags.json`: tag list per client. `job_templates.json`: templates per client.
- `jobs_seed.json`: jobs that already exist at the start: closed, draft, criteria drafted but not confirmed. None of the 12 jobs in `../jobs/` is created yet.

Load the CVs through the upload screen, not the seed: the 100 files in `../cvs/files/` and the batch labels in `../cvs/manifest.json` (source, batch, consent time).
