# app/core/ index

- `config.py`: settings from the environment, the commit id.
- `db.py`: one pool per process; `tx(role, **facts)` opens a transaction as a database role with its facts set; `ping()` for health.
- `queue.py`: `add`, `claim`, `done`, `fail` over the schema's `work_*` functions.
- `metrics.py`: Prometheus counters and the memory reading of a part.
- `idle.py`: a part with nothing built yet: `/health` and `/metrics` only.
- `module_api.py`: the `core` object a client module gets: eight named calls (`setting`, `job`, `restrict_person`, `data_get`, `data_put`, `outside`, `levels`, `module_settings`), none named for a client. The only file a module imports.
- `modules.py`: loads the modules of the client (`client_modules`, in order; `clients.module` is the fallback); `check`, `emit`, `ask` run each as `r_module` in a savepoint; `ui_of` gives `client.ui`; `core.outside` reaches what the setting `connectors` names.
- `words.py`: the client's own words for its units (setting `unit_kinds`), for labels and refusal texts. No unit word is written in core code.
- `patterns.py`: the one list of identity and instruction patterns (email, phone in any country's format, id number, link, pay). The mask step, the job text cleaner, intake and the AI part's last scan (through `app/ai/patterns.py`) all read it.
- `mask.py`: the mask step, `mask_cv`: hides the name, the person's own stored email and phone, every pattern hit, and the names of referees (under a references heading or label, beside a masked phone or email; stored as kind `name`, `found_by` referee, hidden at every shared level too); `scan_ok` false when anything is left.
- `zips.py`: opening an uploaded ZIP: `zip_precheck` (count and size from the list of files), `zip_members` (one file in memory at a time), `sniff` (kind by content), the limits.
- `outbox.py`: the outbox: a cursor per listener over the events table; `listener`, `pump`. The listeners are in `app/jobs/outbox.py`.
- `ops/`: every write a route or a work kind makes. `ops/budget.py`: the AI limit of the caller's client. `ops/aicheck.py`: the AI check: set the golden pairs, start a round, read the page.
- `pageview.py`: the CV shown as pages (round 004): render one page in a child (limits, 2 at once), what to hide on a page, the fail-closed check of a page with identity hidden, and the `guest_pages` work kind.
- `floors.py`: what each sharing level must hide at least (the floor), and the words for each kind; `level_hides` refuses below it, a link never hides less.
- `limits.py`: the one source of the upload numbers (the client's `upload_limits`: a CV, one request, one ZIP); the session, the refusal and the worker read it.
- `errors.py`: `Refused(status, code, message, field)`: the one refusal; `field` names the request field it is about.
