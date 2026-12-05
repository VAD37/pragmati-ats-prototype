# app/jobs/ index

- `worker.py`: the loop that claims work rows and runs their kind. A kind is one function in `KINDS`. `noop` proves the loop. When the queue is empty it sweeps (`sweep()`): a run item whose work failed for good, in any part, is ended as failed, so its run ends (schema `work_stuck`), and an upload whose `unpack` failed for good is refused as one item (`sweep_uploads`, schema `uploads_stuck`). A row is claimed 3 times at most (setting `work_claims_max`); after that it is `failed`, `worker_died`.
- `outbox.py`: the listeners of the outbox (`feed`, `mail`; module `mock_notify`) and the loop that pumps them, started by `worker.py`. See `app/core/outbox.py`.
- `intake.py`: the thin slice's kinds: `unpack` (a spooled upload or ZIP into CVs, one file at a time from the file on disk through `app/core/zips.py`, duplicates by file hash) and `read` (pages into lines, email and phone onto the person).
- `extract.py`: reads one file into pages of lines. Only ever run as a child process by `intake.read_file`.
- `render.py`: one PDF page to PNG, identity hidden in place when asked (round 004). Only ever run as a child process by `app/core/pageview.py`. Kind `guest_pages` (in `intake.KINDS`) makes a shared view's pages.
