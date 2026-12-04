# deploy/ index

How it all fits together: [../docs/deploy.md](../docs/deploy.md).

- `compose.yml`: the stack (cloudflared, proxy, deployer;). 1 GB RAM budget.
- `Caddyfile`: hostname routing behind the Cloudflare tunnel. Baked into the proxy image, so a change goes live on the next push.
- `proxy.Dockerfile`, `proxy.Dockerfile.dockerignore`: the proxy image: Caddy, the Caddyfile and the commit id, served at `/deploy-version`.
- `deployer.sh`: pull-and-redeploy loop run by the `deployer` container.
- `deployer.Dockerfile`: the deployer image (docker CLI + git, uid 1000).
- `github_known_hosts`: GitHub's pinned ed25519 host key for the deployer.
