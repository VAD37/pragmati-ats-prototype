Agent draft.

# Decision 004: Prometheus alone. Our own operations page. No Grafana, no tracing

4 Dec, architecture owner. Differs from data room 5.3 (Prometheus, Grafana, OpenTelemetry to Grafana Tempo).

| | |
|---|---|
| Options | (a) The data room's three tools. (b) Prometheus and a page of our own. (c) No metrics store: count from the database only |
| Choice | (b) |
| Why | Step P2 asks for real metrics from the running services, shown in the product, and equal to the stored events. A page of our own passes the screen gate and needs no second sign-in. Grafana and a trace store would take 300 MB or more of a 4 GB node and serve no must step. (c) would not be "from the running services" (`DONE@d995f05` default 29) |
| Cost | No ready-made dashboards. No traces across services: a slow request is found from logs and counters |
| How to undo | Add Grafana as a part that reads the same Prometheus. Nothing in the services changes |
