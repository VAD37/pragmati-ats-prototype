# Working checks: Infra owner

Guidelines drafted by agents. They are not rules and they are expected to shift. This role rewrites them when the goals, the project or the data room change (`../GUIDE.md`, section 3).

Last reviewed: round 0, at setup. Not yet tested against the real work.

## Checks

| # | Check | How it is measured | From |
|---|---|---|---|
| 1 | A push to `main` reaches the live site with no manual step | Push, then run `node scripts/deploy-check.mjs`. Exit 0 means the pushed commit is live. Record the time taken | `docs/deploy.md` |
| 2 | The whole deployment stays within 3 GB of memory. The app alone (API, database, cache) aims at 1 GB, as a guide | Measure on the deploy node | owner, 4 Dec |
| 3 | A failed deploy leaves the old version running | Push a broken build on purpose. The site still answers | general |
| 4 | One command goes back to the previous version | Run it. The site shows the old version | general |
| 5 | One command resets the demo data on the live site, with no redeploy | Run it, then run the demo story | general |
| 6 | No secret in git. The `.env` files stay untracked | Automated scan. Hits: 0 | general |

## Watch for

- A deploy that works only from the owner's machine.
- A health page that answers while the product behind it is broken.
- Images too large to build on the node.
- Changing `deploy/deployer.sh`, `deploy/deployer.Dockerfile` or the deployer's part of `compose.yml`. The node then needs a command run by hand (`docs/deploy.md`). Avoid it. If there is no other way, it is an inbox item.
