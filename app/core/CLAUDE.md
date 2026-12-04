# app/core/ index

- `config.py`: settings from the environment, the commit id.
- `db.py`: one pool per process; `tx(role, **facts)` opens a transaction as a database role with its facts set; `ping()` for health.
- `queue.py`: `add`, `claim`, `done`, `fail` over the schema's `work_*` functions.
- `metrics.py`: Prometheus counters and the memory reading of a part.
- `idle.py`: a part with nothing built yet: `/health` and `/metrics` only.
- `module_api.py`: the `core` object a client module gets: seven named calls (`setting`, `job`, `restrict_person`, `data_get`, `data_put`, `outside`, `levels`), none named for a client. The only file a module imports.
- `modules.py`: loads the module `clients.module` names; `check`, `emit`, `ask` run it as `r_module` in a savepoint; `core.outside` reaches what the setting `connectors` names.
- `words.py`: the client's own words for its units (setting `unit_kinds`), for labels and refusal texts. No unit word is written in core code.
- `patterns.py`: the one list of identity and instruction patterns (email, phone in any country's format, id number, link, pay). The mask step, the job text cleaner, intake and the AI part's last scan (through `app/ai/patterns.py`) all read it.
- `mask.py`: the mask step, `mask_cv`: hides the name, the person's own stored email and phone, and every pattern hit; `scan_ok` false when anything is left.
- `zips.py`: opening an uploaded ZIP: `zip_precheck` (count and size from the list of files), `zip_members` (one file in memory at a time), `sniff` (kind by content), the limits.
- `ops/`: every write a route or a work kind makes. `ops/budget.py`: the AI limit of the caller's client.
- `errors.py`: `Refused(status, code, message, field)`: the one refusal; `field` names the request field it is about.
