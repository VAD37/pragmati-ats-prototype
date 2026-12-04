# app/jobs/ index

- `worker.py`: the loop that claims work rows and runs their kind. A kind is one function in `KINDS`. `noop` proves the loop.
- `intake.py`: the thin slice's kinds: `unpack` (a spooled upload or ZIP into CVs, duplicates by file hash) and `read` (pages into lines, email and phone onto the person).
- `extract.py`: reads one file into pages of lines. Only ever run as a child process by `intake.read_file`.
