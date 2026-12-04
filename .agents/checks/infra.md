# Working checks: Infra owner

Guidelines drafted by agents. They are not rules and they are expected to shift. This role rewrites them when the goals, the project or the data room change (`../GUIDE.md`, section 3).

Last reviewed: round 002, by the platform builder, against the first running stack.

## Checks

| # | Check | How it is measured | From |
|---|---|---|---|
| 1 | A push to `main` reaches the live site with no manual step, and `/api/health` answers 200 | Push, then `MSYS_NO_PATHCONV=1 node scripts/deploy-check.mjs --path /api/health`. Exit 0 means the pushed commit is live. Record the time taken | `docs/deploy.md` |
| 2 | Every part runs under its memory limit, and the limits of the running stack sum to 4 GB or less. The app alone aims at 1 GB of use, as a guide | `docker stats` on the node, each part beside its limit (`node scripts/deploy-node.mjs`) | owner, 4 Dec; `DONE.md` line 58 |
| 3 | A failed deploy leaves the old version running | Push a broken build on purpose. The site still answers | general |
| 4 | One command goes back to the previous version | Run it. The site shows the old version | general |
| 5 | One command resets the demo data on the live site, with no redeploy, and keeps AI spend | On the node: `docker compose --env-file .env -f deploy/compose.yml -p pragmati run --rm init reset`. Then `/api/health` is 200 and the spend total is unchanged | general; `system-map.md` section 8 |
| 6 | No secret in git. The `.env` files stay untracked | Automated scan: row 11 of `node tests/checks/health.ts` (no `.env` file in git, no key-shaped line; it prints file and line, never the value). Hits: 0 | general |
| 7 | Nothing unchecked reaches the live site: CI runs the code-health command, the SQL tests and the image build on every push, and moves the `live` branch only when all pass | `gh run list --limit 3`: the last push is green and `git rev-parse origin/live` equals it. The node follows `live` once `DEPLOY_BRANCH=live` is set (`deploy/CLAUDE.md`). Guards: none. Parked: until the owner flips the node to `live`. | owner feedback 11; stack review section 5 |

## Watch for

- A deploy that works only from the owner's machine.
- A health page that answers while the product behind it is broken.
- Images too large to build on the node.
- Git Bash turns `--path /api/health` into a Windows path: prefix `MSYS_NO_PATHCONV=1`, or the check fails with "HTTP 0".
- Compose reads the repo's `.env` by itself. To test a clean clone locally, pass `--env-file` an empty file. Never print `docker compose config`: it holds the secrets.
- Each deploy recreates the proxy: the site answers 502 for 10 to 20 seconds.
- `db/keep.sql` only creates what is missing. A column added to a `keep` table later never reaches a database that already has the table: init then fails on the node.
- No QEMU on the dev machine: check arm64 wheels with `pip download --platform manylinux2014_aarch64 --only-binary=:all:` inside a Python container, not with an arm64 build.
- Changing `deploy/deployer.sh`, `deploy/deployer.Dockerfile` or the deployer's part of `compose.yml`. The node then needs a command run by hand (`docs/deploy.md`). Avoid it. If there is no other way, it is an inbox item.
