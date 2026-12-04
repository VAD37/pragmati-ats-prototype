# app/core/ index

- `config.py`: settings from the environment, the commit id.
- `db.py`: one pool per process; `tx(role, **facts)` opens a transaction as a database role with its facts set; `ping()` for health.
- `queue.py`: `add`, `claim`, `done`, `fail` over the schema's `work_*` functions.
- `metrics.py`: Prometheus counters and the memory reading of a part.
- `idle.py`: a part with nothing built yet: `/health` and `/metrics` only.
- `module_api.py`: the `core` object a client module gets: seven named calls (`setting`, `job`, `restrict_person`, `data_get`, `data_put`, `outside`, `levels`), none named for a client. The only file a module imports.
- `modules.py`: loads the module `clients.module` names; `check`, `emit`, `ask` run it as `r_module` in a savepoint; `core.outside` reaches what the setting `connectors` names.
- `words.py`: the client's own words for its units (setting `unit_kinds`), for labels and refusal texts. No unit word is written in core code.
- `errors.py`: `Refused(status, code, message, field)`: the one refusal; `field` names the request field it is about.
