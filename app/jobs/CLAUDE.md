# app/jobs/ index

- `worker.py`: the loop that claims work rows and runs their kind. A kind is one function in `KINDS`. `noop` proves the loop.
