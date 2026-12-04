# app/core/ index

- `config.py`: settings from the environment, the commit id.
- `db.py`: one pool per process; `tx(role, **facts)` opens a transaction as a database role with its facts set; `ping()` for health.
- `queue.py`: `add`, `claim`, `done`, `fail` over the schema's `work_*` functions.
- `metrics.py`: Prometheus counters and the memory reading of a part.
- `idle.py`: a part with nothing built yet: `/health` and `/metrics` only.
