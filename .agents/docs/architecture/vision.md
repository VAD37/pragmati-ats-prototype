Agent draft.

# The Week 2 pictures, and where this build stands against them

The owner's three Week 2 pictures are the core vision (owner, 4 Dec). The requirement and how it is measured are in the owner's [../platform-core.md](../../platform-core.md); this file is the map it asks for. They are copied here unchanged from `sources/week2-design/architecture/`:

- [vision/big-picture.png](vision/big-picture.png): outside sources, the inbox, adapter modules, the ATS core with its four boxes, the outbox, listeners, outside systems.
- [vision/database.png](vision/database.png): one shared database; each module keeps its own rows in one module data table; a module that breaks its rows breaks nothing else.
- [vision/ai-pipeline.png](vision/ai-pipeline.png): an upload returns at once with a job ID, each CV is scored once and stored, a filter change re-ranks stored scores with no AI call, the score comes back to the page as an event.

The rule they carry: the core is the same for every client (about 80% of the code or more), and client work plugs in at two edges, modules on the way in and listeners on the way out.

## Box by box

Reviewed 4 Dec against commit `ecf7334`, while slice A was being built.

| Box in the pictures | Here | State |
|---|---|---|
| Outside sources: web UI, API | `web/`, the routes of `api.md` | Follows |
| Inbox: filter, queue, job tracking | `api` accepts an upload at once and returns a run; the `work` table is the queue; `runs` and `run_items` track progress | Follows for uploads and AI work. Screen actions go straight to a route, not through a queue |
| Adapter modules: core operations, CV import, more | `app/jobs/` work kinds (unpack, read, mask, score) | Differs. CV import is core code here, not a client module. Sources differ only by a label, so no client needed its own import |
| Input gate: the only way into the core | Named operations in `app/core/`; routes and work kinds call them | Being built in slice A. Before 4 Dec routes wrote tables themselves |
| Authentication gate | Sessions in `api`; database roles and row filters by client, pod and pay rank (`tables.md`) | Follows |
| Modules and stuff: shared features | `app/core/`, `app/api/`, `app/jobs/`, `app/ai/` | Follows |
| Storage: only the core touches it | A module gets a `core` object with named calls and no SQL (`system-map.md` section 5); `r_module` sees its own client only | Follows on paper; built in slice A |
| Module data table | `module_data`: `module`, `client_id`, `key`, `version`, `data jsonb` (`tables.md`). `key` is the picture's `id_hash` | Follows |
| A broken module breaks nothing else | The handler runs in a savepoint; a crash stores `module.failed` and the core action commits | Follows on paper; built in slice A |
| Output gate: events are the only way out | `events` is add-only with a contract (`events.md`) | Partly. Events are written, but `api` posts the mock messages itself |
| Outbox and listeners: HCM adapter, client app, email | None yet. Module handlers run inside the same transaction; an event written by `jobs` or `ai` calls no handler | Differs. To build with slice B, where the first outgoing calls appear |
| The HCM as one connection among many | The core never reads `hr_position_id` for a decision; the bank module asks the mock HR system | Follows |
| Score cache, AI only on a miss, re-rank with no AI call | Stored facts and verdicts per client, the band computed in code (`ai-contract.md`) | Follows |
| Live updates pushed to the page | The page asks again on a timer | Differs. Kept: same result for the user, one less moving part |

## The 80% rule

On 4 Dec no line of `app/` or `web/` names a client, outside the UI's fake data. That is 100% shared, but only because the client modules are not built yet. The plan holds two small modules (`app/modules/hcm/`, `app/modules/silico_placed_person/`) and rows in `settings`; everything else is core.

One hard-coded client list exists: `clients.code` in `db/schema.sql` allows only `carbon` and `silico`. A third client must need a seed row, not a schema change.

## What changes because of this review

1. Slice A: the module mechanism and the two module folders are built now, and the bank's "a job needs an HR position" rule lives in the bank module, not in a route.
2. Slice A: every write goes through a named operation in `app/core/`. Routes and work kinds stay thin.
3. Slice B: an outbox. One dispatcher reads new events and calls the listeners that subscribed: the message sender (mock email and chat), the HR hand-off, the client modules. No operation calls an outside system itself.
4. A check, for the test owner: lines under `app/modules/` against the rest of `app/`, and a search for a client code or name anywhere outside `app/modules/`, `db/seed/` and `fixtures/`. Pass: 80% or more shared, 0 hits.
5. Kept different on purpose, argued in [../decisions/009-differences-from-the-week-2-pictures.md](../decisions/009-differences-from-the-week-2-pictures.md): screen actions do not wait in a queue, CV import stays in the core, pages ask on a timer.
