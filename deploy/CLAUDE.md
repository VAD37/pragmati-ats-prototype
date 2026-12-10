# deploy/ index

How it all fits together: [../docs/deploy.md](../docs/deploy.md). The app stack itself is the root `compose.yml`.

- `compose.yml`: the node's stack. Includes the root `compose.yml` with `compose.node.yml` on top, and adds the tunnel (cloudflared) and the deployer.
- [telemetry.compose.yml](telemetry.compose.yml) enables the read-only Grafana viewer at `/telemetry/`. [grafana/](grafana/CLAUDE.md) holds its dashboard and provisioning. Plain local stacks expose `{"available":false}` at `/telemetry/availability.json` until this overlay is enabled.
- `compose.node.yml`: node-only changes to the root stack: no local port, `PUBLIC_HOST` required.
- `Caddyfile`: hostname routing behind the Cloudflare tunnel: `/deploy-version`, `/api/*` to api, `GET /mock/messages` to mocks, the front end. Baked into the proxy image, so a change goes live on the next push.
- `proxy.Dockerfile`, `proxy.Dockerfile.dockerignore`: the proxy image: builds `web/` when it is there (else `placeholder.html`), adds Caddy, the Caddyfile and the commit id, served at `/deploy-version`.
- `placeholder.html`: the one-line page served when `web/` is not in the build.
- `deployer.sh`: pull-and-redeploy loop run by the `deployer` container. Follows `DEPLOY_BRANCH` (default `main`). Skips the build when every changed path is under `.agents/`, `docs/`, `sources/` or ends `.md` (not `evals/prompts/`): the site then shows the last built commit, and `scripts/deploy-check.ts` counts that as live. Dry run: `sh deploy/deployer.sh --docs-only-test <from> <to>`.
- `deployer.Dockerfile`: the deployer image (docker CLI + git, uid 1000).
- `github_known_hosts`: GitHub's pinned ed25519 host key for the deployer.
- The sample CV pool is not in git. The root `Dockerfile` makes it in a `pool` stage (Node image, `npm ci` in `fixtures/cvs`, then `node generate.mjs --only-pool`) and copies it to `/srv/fixtures/pool/<client>/` in the app image, with the tracked base CVs in `/srv/fixtures/cvs/`. The two steps are cached apart: the install reruns when `fixtures/cvs/package*.json` change, the generator when `generate.mjs` or `lib/` change. A generator error fails the build; first build about 65 s on a PC, a few minutes on the Pi; image grows by about 28 MB. Check on a node: `docker exec pragmati-api-1 ls /srv/fixtures/pool`.

## Deploy only when green

CI (`.github/workflows/ci.yml`) moves the `live` branch to a `main` commit only when code health, the unit tests, the SQL tests, both image builds and the API tests (job `api`: 4 shards, each its own stack with the mock AI, seeded, `tests/api/run-all.mjs --shard i/4`, files dealt out by the seconds in `WEIGHT` there; images from a layer cache in the Actions cache). A push that changes only docs (the `docs_only` rule of `deploy/deployer.sh`) skips the heavy jobs and `live` still moves, but only over docs pass. The node follows `live` since 4 Dec (`DEPLOY_BRANCH=live` in its `.env`). The one command that set it, from VADPC (Windows `ssh.exe`; the alias is `home-pi5`):

    ssh home-pi5 "cd ~/pragmati-ats-prototype && (grep -q '^DEPLOY_BRANCH=' .env && sed -i 's/^DEPLOY_BRANCH=.*/DEPLOY_BRANCH=live/' .env || echo DEPLOY_BRANCH=live >> .env) && docker compose --env-file .env -f deploy/compose.yml -p pragmati up -d deployer"

A dump of the node's database before a push that changes `db/schema.sql` or `db/seed/*` (such a push rebuilds it): `ssh home-pi5 "docker compose -p pragmati exec -T db sh -c 'pg_dump -U \"\$POSTGRES_USER\" -d \"\$POSTGRES_DB\" -Fc'" > pragmati-$(date +%F).dump` (back in with `pg_restore --clean -d`; CI also runs the API tests against the whole stack before `live` moves).

Back: the same with `main`. A push to `main` reaches the site only after CI is green (CI takes about 5 minutes, 4 min 47 s on 5 Dec with the cache warm, down from 9 to 10; a docs-only push under 1 minute; the build on the node about 8 minutes).
