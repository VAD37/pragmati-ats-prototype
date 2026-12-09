Agent draft.

# Decision 009: three places where the build differs from the Week 2 pictures

4 Dec, orchestrator, after the owner's review. `.agents/docs/architecture/platform-core.md` says a part with no box in `big-picture.png` is moved or argued for here. The map is `.agents/docs/architecture/vision.md`. None of the three puts client code in the core, and each can be closed without changing a table.

| Difference | Why it is kept | How to close it |
|---|---|---|
| A screen action goes from the inbox (`api`) straight to a core operation. Only uploads and AI work wait in the queue | The owner's notes allow it: the inbox "can act as async if a module can handle everything without wait". A person clicking a button expects the answer on the same screen | Give the operation a `work` row and return its id; the queue and the runs page already exist |
| CV import is core code (`app/jobs/`), not a client module | Both clients upload the same file types. A source is a label on the batch, not different code | When a client needs its own import (a job-board export, a mailbox), it becomes a module that turns its input into the same core upload operation |
| Pages ask for new data on a timer; the core does not push a "CV scored" event to the page | Same result for the user with one less running part on a small node | A "live updates" listener on the outbox, once the outbox exists (slice B) |

Not differences, but not built on 4 Dec: the module mechanism and the input gate (slice A), the outbox and its listeners (slice B).
