# scripts/ index

- [link-sources.ps1](link-sources.ps1): recreates the `sources/` junctions into `D:\studies\641labs`. Pass `-CourseRepo <path>` if the course repo lives elsewhere.
- [deploy-check.mjs](deploy-check.mjs): run after every push. Waits until the live site shows the pushed commit (`/deploy-version`), then checks the pages answer. Exit 0 live, 1 not live, 2 not pushed or bad usage.
- [deploy-node.mjs](deploy-node.mjs): read-only look at the deploy node over ssh (`rpi5` by default): containers, the deployer's last log lines, memory. Use it when the check fails.
- [cf-add-host.ps1](cf-add-host.ps1): adds a `pragmati-demo-*.vad37.com` hostname to the Cloudflare tunnel (VADPC only, reads `.env.cloudflare`).
