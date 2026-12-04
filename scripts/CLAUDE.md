# scripts/ index

- [link-sources.ps1](link-sources.ps1): recreates the `sources/` junctions into `D:\studies\641labs`. Pass `-CourseRepo <path>` if the course repo lives elsewhere.
- [cf-add-host.ps1](cf-add-host.ps1): adds a `pragmati-demo-*.vad37.com` hostname to the Cloudflare tunnel (VADPC only, reads `.env.cloudflare`).
