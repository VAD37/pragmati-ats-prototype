# deploy/ index

How it all fits together: [../docs/deploy.md](../docs/deploy.md). The app stack itself is the root `compose.yml`.

- `compose.yml`: the node's stack. Includes the root `compose.yml` with `compose.node.yml` on top, and adds the tunnel (cloudflared) and the deployer.
- `compose.node.yml`: node-only changes to the root stack: no local port, `PUBLIC_HOST` required.
- `Caddyfile`: hostname routing behind the Cloudflare tunnel: `/deploy-version`, `/api/*` to api, `GET /mock/messages` to mocks, the front end. Baked into the proxy image, so a change goes live on the next push.
- `proxy.Dockerfile`, `proxy.Dockerfile.dockerignore`: the proxy image: builds `web/` when it is there (else `placeholder.html`), adds Caddy, the Caddyfile and the commit id, served at `/deploy-version`.
- `placeholder.html`: the one-line page served when `web/` is not in the build.
- `deployer.sh`: pull-and-redeploy loop run by the `deployer` container.
- `deployer.Dockerfile`: the deployer image (docker CLI + git, uid 1000).
- `github_known_hosts`: GitHub's pinned ed25519 host key for the deployer.
