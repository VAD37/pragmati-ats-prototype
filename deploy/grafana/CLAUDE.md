# Grafana index

- [dashboard.json](dashboard.json) defines the four public panels and their fixed Prometheus expressions.
- [datasource.yml](datasource.yml) and [provider.yml](provider.yml) provision the internal metrics data source and dashboard.
- [start.sh](start.sh) and [share.json](share.json) enable Grafana’s externally shared dashboard using a temporary, container-local admin credential.
- [../telemetry.compose.yml](../telemetry.compose.yml) starts the private Grafana service. [../Caddyfile](../Caddyfile) routes its public viewer under `/telemetry/`.
