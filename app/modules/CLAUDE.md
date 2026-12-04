# app/modules/ index

Client modules: one package per module. A module imports `app/core/module_api.py` only; the core knows none of them by name.

To add one: a folder here whose `__init__.py` sets `NAME` (the folder's name), `TITLE` and `DESCRIPTION` (one plain line), then a row per client in `fixtures/seed/modules.json` and `node db/tools/make-seed.mjs`. `__init__.py` here finds the folders itself; there is no list to edit. Optional parts: `check(name, payload, core)`, `on_event`, `EVENTS`, `job_refs`, `LAST` (the events that show what it last did, with a plain line each). The shape: `app/core/module_api.py`.

- `hcm/`: the HR system (HCM) of the bank. Asks "Continue anyway?" when a position is missing or has no budget.
- `light_screen/`: sets `client.ui` (motion off, compact) for weak machines. No code.
- `silico_pod_wall/`, `silico_client_review/`: Silico's pod wall and anonymous client review. The rules are data and core row filters; the modules name them and hold their settings.
- `silico_placed_person/`: keeps a person the end client accepted to that client's pod.
- The numbers modules, LinkedIn, sample-CV import and the mock email and notifications are the other builders' modules: each one is a folder here in the same shape, with a row in `fixtures/seed/modules.json`.
- `mock_notify/`: names the mock email and notifications; its listeners belong to the outbox.
