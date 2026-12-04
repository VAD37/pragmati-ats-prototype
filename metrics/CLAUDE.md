# metrics/ index

- `prometheus.yml`: what the `metrics` part (Prometheus) scrapes: `api:8000`, `jobs:9101`, `ai:9102`, `mocks:8001`, each at `/metrics`. Mounted read-only by `compose.yml`.
