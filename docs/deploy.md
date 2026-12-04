# Deploy

Public URL: https://pragmati-demo.vad37.com. Only Cloudflare and Docker are used.

## How it works

1. Push to `main` on github.com/VAD37/pragmati-ats-prototype (private).
2. On the deploy node, the `deployer` container checks GitHub every 60 s with a read-only deploy key. On a new commit it resets the checkout and runs `docker compose up -d --build`.
3. The `cloudflared` container holds an outbound tunnel (`pragmati-demo`) to Cloudflare. Cloudflare serves HTTPS and forwards every hostname on the tunnel to the `proxy` (Caddy), which routes by hostname.

No inbound ports, no GitHub Actions minutes, no image registry. Builds run on the node.

**Check a deploy.** After a push, run `node scripts/deploy-check.mjs`. It waits until https://pragmati-demo.vad37.com/deploy-version shows the pushed commit, then checks the site answers. The proxy image is rebuilt on every commit with the commit id inside, so the id only changes when the whole build passed. If the check fails, `node scripts/deploy-node.mjs` shows the containers, the deployer's log and memory on the node, and changes nothing. A failed build leaves the old version running.

```
browser --HTTPS--> Cloudflare --tunnel--> cloudflared --> proxy (Caddy) --> app services
GitHub <--git fetch (read-only key)-- deployer --> docker compose up --build
```

## Resources

| What | Where | Notes |
|---|---|---|
| Domain | `pragmati-demo.vad37.com` | CNAME to the tunnel, proxied |
| Tunnel | `pragmati-demo`, id `d63469b0-d1e3-42dd-8d59-65f430c6c0f9` | managed in Cloudflare; ingress sends everything to `http://proxy:80` |
| Cloudflare token | `.env.cloudflare` (VADPC only) | DNS edit on vad37.com only (no tunnel access); expires 2027-12-04; hub id `cloudflare-token-account-pragmati-demo-dns`. Tunnel changes need the hub's main token |
| Tunnel token | `.env` → `TUNNEL_TOKEN` | runs this tunnel only; hub id `cloudflare-tunnel-token-pragmati-demo` |
| Deploy key | node `~/.ssh/pragmati-ats_deploy` | read-only on the repo; hub id `github-deploy-key-pragmati-ats` |
| App secrets | `.env` → `POSTGRES_PASSWORD`, `REDIS_PASSWORD`, `APP_SECRET_KEY` | fresh, unused until Gate 2 |
| Claude API | `.env` → `ANTHROPIC_API_KEY`, `AI_BUDGET_USD=10`, `AI_BUDGET_WARN_USD=8` | for the ATS's AI analysis, not dev agents; hub id `anthropic-api-key-platform-main` (shared key, billed per token). Pass it only to the service that calls Claude. Model choice and cost rules: [ai-model-budget.md](ai-model-budget.md) |

Source of truth for every value: the hub (`D:\personal\hub-main`, registry ids above). `.env` and `.env.cloudflare` are gitignored; `.env.example` lists the names.

## RAM budget: 1 GB for the whole stack

Each service has `mem_limit` equal to `memswap_limit`, so it cannot spill into swap. Plan in `deploy/compose.yml`: cloudflared 64 + proxy 64 + deployer 384 (128 stalled a build on 4 Dec) + api 384 + postgres 256 + redis 64 = 960 MB. The React front end is built to static files and served by the proxy.

Builds run in a separate BuildKit container (`buildx_buildkit_pragmati-builder0`) capped at 768 MB and 3 of 4 CPU cores, only while a build runs. After each deploy, old project images and build cache over 2 GB are removed.

## Hardening in place

- No ports open on the node; the only way in is the tunnel. Unknown hostnames get 404.
- Every container: all Linux capabilities dropped (proxy keeps only port binding), `no-new-privileges`, read-only filesystem, `oom_score_adj 500` so the kernel kills this demo before other stacks on the node.
- Networks: `edge` (cloudflared, proxy) has internet; `internal` (proxy, app, db) has none; the deployer is on its own network.
- Deployer runs as uid 1000 (the checkout stays owned by `vad`), from a pinned image with git baked in; GitHub host key pinned; read-only deploy key.
- Caddy logs real visitor IPs (`Cf-Connecting-Ip`) and sends HSTS, nosniff, frame-deny, referrer and permissions headers.
- Image versions pinned. Bump them in a commit.
- `docker ps` shows the deployer `unhealthy` when the last deploy failed or its loop stopped.
- Trust boundary: anyone who can push to `main` controls the node through Docker. Keep the repo to your account only.

## Set up a deploy node (any Linux box with Docker)

From VADPC (PowerShell). Replace `NODE` with the ssh alias (`home-pi5` or `rpi4`):

```powershell
$hub = 'D:\personal\hub-main\secrets'
scp "$hub\vendors\github\deploy-keys\pragmati-ats_deploy" NODE:.ssh/pragmati-ats_deploy
ssh NODE 'chmod 600 ~/.ssh/pragmati-ats_deploy && GIT_SSH_COMMAND="ssh -i ~/.ssh/pragmati-ats_deploy -o IdentitiesOnly=yes -o StrictHostKeyChecking=accept-new" git clone git@github.com:VAD37/pragmati-ats-prototype.git ~/pragmati-ats-prototype'
scp "$hub\vendors\pragmati-ats\runtime.env" NODE:pragmati-ats-prototype/.env
ssh NODE 'getent group docker'   # put that gid in .env as DOCKER_GID if it is not 985
ssh NODE 'cd ~/pragmati-ats-prototype && docker compose --env-file .env -f deploy/compose.yml -p pragmati up -d --build'
```

Use Windows `ssh.exe`/`scp.exe` (the hub key lives in the Windows agent). Check: `ssh NODE 'docker logs pragmati-deployer-1 --tail 5'`, then open https://pragmati-demo.vad37.com.

## Move to another node

Run the setup above on the new node, then on the old one: `docker compose --env-file .env -f deploy/compose.yml -p pragmati down`. Same tunnel token, same DNS: Cloudflare sends traffic to whichever connector is up. While both run, traffic is split between them.

## Add a subdomain

```powershell
.\scripts\cf-add-host.ps1 -Name pragmati-demo-api
```

Then add a `http://pragmati-demo-api.vad37.com { ... }` block in `deploy/Caddyfile` and push. Same token every time. Keep names one level deep (`pragmati-demo-x.vad37.com`); the free certificate does not cover `x.pragmati-demo.vad37.com`.

## Changing the deployer itself

The deployer redeploys everything except itself. After a push that changes `deploy/deployer.sh`, `deploy/deployer.Dockerfile` or the deployer's part of `compose.yml`, run on the node (its log reminds you):

```bash
cd ~/pragmati-ats-prototype && docker compose --env-file .env -f deploy/compose.yml -p pragmati up -d --build deployer
```

## Rollback and stop

- Rollback: `git revert` the bad commit and push; the deployer picks it up.
- Pause deploys: `docker stop pragmati-deployer-1` on the node.
- Stop everything: `docker compose --env-file .env -f deploy/compose.yml -p pragmati down`.
