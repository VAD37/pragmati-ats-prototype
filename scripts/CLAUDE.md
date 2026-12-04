# scripts/ index

- [link-sources.ps1](link-sources.ps1): recreates the `sources/` junctions into `D:\studies\641labs`. Pass `-CourseRepo <path>` if the course repo lives elsewhere.
- [deploy-check.ts](deploy-check.ts): run after every push. Waits until the live site shows the pushed commit (`/deploy-version`), then checks the pages answer. Exit 0 live, 1 not live, 2 not pushed or bad usage.
- [deploy-node.ts](deploy-node.ts): read-only look at the deploy node over ssh (`rpi5` by default): containers, the deployer's last log lines, memory. Use it when the check fails. `deploy-check.mjs` and `deploy-node.mjs` are one-line shims to the `.ts` files, kept for old commands and permission lists.
- [cf-add-host.ps1](cf-add-host.ps1): adds a `pragmati-demo-*.vad37.com` hostname to the Cloudflare tunnel (VADPC only, reads `.env.cloudflare`).
