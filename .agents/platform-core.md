# Platform core and client modules

Agent-written record of the owner's direction given in session on 4 Dec. It lives in `.agents/` because `docs/` holds only the owner's own files. If the owner writes this into `docs/`, that version wins.

## The requirement

- About **80% of the code is one shared platform core**: the ATS that every client uses as it is.
- The rest, about 20%, is **client modules**: one module or listener per client need. Client code lives only there.
- **Adopt the Week 2 architecture**: `sources/week2-design/architecture/` (`big-picture.png`, `database.png`, `ai-pipeline.png`, and the owner's notes in `raw.md`). Don't design a new one. `sources/week2-design/adr/2026-ATS-001.md` is the decision behind it.

Sources that agree: data room 0.1 ("build once, sell everywhere"), 1.4 (no per-client code), 5.4 (one hardened domain core); Session 6 brief ("One shared ATS core with ≥80% code reuse… Zero hardcoded vertical forks").

## The shape (from `big-picture.png` and `raw.md`)

| Part | Shared or client | What it does |
|---|---|---|
| Inbox | Shared | The one way in for the web UI, the API and outside services. Filters, queues and tracks every job |
| Core operations | Shared | Adapter modules every client uses |
| Client modules (adapters) | Client | One per client need, such as CV import from many sources. Turns its own input into core instructions |
| ATS core | Shared, same for every client | Input gate (core API, the only way in), authentication gate (checks permission), shared features (screening and AI scoring included), storage (only the core touches it), output gate (event contract, the only way out) |
| Outbox | Shared | Sends core events to the listeners that subscribed |
| Listeners | Client | Old HCM adapter, client app integration, email and notification, more as needed. Calls out to systems outside our control |

**Database** (`raw.md` section 2): one shared database. Core tables are read and written by the core only. Each module gets its own rows in one module-data table (module id, client id, version, a JSON blob). A module can call core operations and read or write its own data. If a module breaks its own data, the core and every other module carry on.

## Rules that follow

1. The core never checks which client it is serving. Client behaviour comes from a module, a listener, or a setting.
2. A new client is new rows plus modules or listeners. It is never a change to the core.
3. Silico and Carbon Bank use the same screens. The modes (HCM-connected for the bank, standalone for Silico) are settings plus adapters.
4. AI scoring is part of the core, not a client module (`raw.md`, "unrelated information").

## How it is measured

- Shared share = lines of code in the core / lines in core plus modules plus listeners, counted by a script. Pass line: 80% or more.
- Places in the core that branch on a client id or client code: 0, found by a pattern scan.
- `.agents/docs/architecture/` maps every current part to a box in `big-picture.png`. A part with no box is either moved or argued for in `.agents/docs/decisions/`.
