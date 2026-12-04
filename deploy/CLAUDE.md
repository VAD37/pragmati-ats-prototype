# deploy/ index

How it all fits together: [../docs/deploy.md](../docs/deploy.md).

- `compose.yml`: the stack (cloudflared, proxy, deployer; app services after Gate 2). 1 GB RAM budget.
- `Caddyfile`: hostname routing behind the Cloudflare tunnel.
- `deployer.sh`: pull-and-redeploy loop run by the `deployer` container.
- `github_known_hosts`: GitHub's pinned ed25519 host key for the deployer.
