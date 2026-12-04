# Deploy

Public URL: https://pragmati-demo.vad37.com. Only Cloudflare and Docker are used.

## How it works

1. Push to `main` on github.com/VAD37/pragmati-ats-prototype (private).
2. On the deploy node, the `deployer` container checks GitHub every 60 s with a read-only deploy key. On a new commit it resets the checkout and runs `docker compose up -d --build`.
3. The `cloudflared` container holds an outbound tunnel (`pragmati-demo`) to Cloudflare. Cloudflare serves HTTPS and forwards every hostname on the tunnel to the `proxy` (Caddy), which routes by hostname.

No inbound ports, no GitHub Actions minutes, no image registry. Builds run on the node.

```
browser --HTTPS--> Cloudflare --tunnel--> cloudflared --> proxy (Caddy) --> app services
GitHub <--git fetch (read-only key)-- deployer --> docker compose up --build
```

## Resources

| What | Where | Notes |
|---|---|---|
| Domain | `pragmati-demo.vad37.com` | CNAME to the tunnel, proxied |
| Tunnel | `pragmati-demo`, id `d63469b0-d1e3-42dd-8d59-65f430c6c0f9` | managed in Cloudflare; ingress sends everything to `http://proxy:80` |
| Cloudflare token | `.env.cloudflare` (VADPC only) | tunnels + DNS edit on vad37.com; expires 2027-12-04; hub id `cloudflare-token-account-pragmati-demo` |
| Tunnel token | `.env` → `TUNNEL_TOKEN` | runs this tunnel only; hub id `cloudflare-tunnel-token-pragmati-demo` |
| Deploy key | node `~/.ssh/pragmati-ats_deploy` | read-only on the repo; hub id `github-deploy-key-pragmati-ats` |
| App secrets | `.env` → `POSTGRES_PASSWORD`, `REDIS_PASSWORD`, `APP_SECRET_KEY` | fresh, unused until Gate 2 |

Source of truth for every value: the hub (`D:\personal\hub-main`, registry ids above). `.env` and `.env.cloudflare` are gitignored; `.env.example` lists the names.

## RAM budget: 1 GB for the whole stack

Each service has `mem_limit` equal to `memswap_limit`, so it cannot spill into swap. Plan in `deploy/compose.yml`: cloudflared 64 + proxy 64 + deployer 64 + api 384 + postgres 320 + redis 64 = 960 MB. The React front end is built to static files and served by the proxy.

Image builds are not inside that cap. On a busy node, a front-end build can need about 1 GB for a few minutes.

## Set up a deploy node (any Linux box with Docker)

From VADPC (PowerShell). Replace `NODE` with the ssh alias (`home-pi5` or `rpi4`):

```powershell
$hub = 'D:\personal\hub-main\secrets'
scp "$hub\vendors\github\deploy-keys\pragmati-ats_deploy" NODE:.ssh/pragmati-ats_deploy
ssh NODE 'chmod 600 ~/.ssh/pragmati-ats_deploy && GIT_SSH_COMMAND="ssh -i ~/.ssh/pragmati-ats_deploy -o IdentitiesOnly=yes -o StrictHostKeyChecking=accept-new" git clone git@github.com:VAD37/pragmati-ats-prototype.git ~/pragmati-ats-prototype'
scp "$hub\vendors\pragmati-ats\runtime.env" NODE:pragmati-ats-prototype/.env
ssh NODE 'cd ~/pragmati-ats-prototype && docker compose --env-file .env -f deploy/compose.yml -p pragmati up -d'
```

Use Windows `ssh.exe`/`scp.exe` (the hub key lives in the Windows agent). Check: `ssh NODE 'docker logs pragmati-deployer-1 --tail 5'`, then open https://pragmati-demo.vad37.com.

## Move to another node

Run the setup above on the new node, then on the old one: `docker compose --env-file .env -f deploy/compose.yml -p pragmati down`. Same tunnel token, same DNS: Cloudflare sends traffic to whichever connector is up. While both run, traffic is split between them.

## Add a subdomain

```powershell
.\scripts\cf-add-host.ps1 -Name pragmati-demo-api
```

Then add a `http://pragmati-demo-api.vad37.com { ... }` block in `deploy/Caddyfile` and push. Same token every time. Keep names one level deep (`pragmati-demo-x.vad37.com`); the free certificate does not cover `x.pragmati-demo.vad37.com`.

## Rollback and stop

- Rollback: `git revert` the bad commit and push; the deployer picks it up.
- Pause deploys: `docker stop pragmati-deployer-1` on the node.
- Stop everything: `docker compose --env-file .env -f deploy/compose.yml -p pragmati down`.
