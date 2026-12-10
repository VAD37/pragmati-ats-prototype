"""The upload limits, from one place: the client's `upload_limits` setting (seeded `file_mb` 10 for one CV,
`request_mb` and `zip_mb` 95 for one request or ZIP). The api, the intake worker, the session sent to the screens and
every message with a size in it read these; no other file holds the number (gate 1, fail 8).
"""

from __future__ import annotations

import tempfile
import time
from contextlib import contextmanager
from pathlib import Path

MB = 1024 * 1024
DEFAULTS = {"file_mb": 10, "request_mb": 95, "zip_mb": 95}

# How long a link may live: ONE range, in hours, here. The client's setting `link_hours` and the sender's
# `expires_in_days` (whole days, up to the same span) both read it; the session sends it as `client.link_limits`.
# `link_make` in db/schema.sql holds the same top (1440) because the database cannot import this file:
# db/tests/70_share.sql checks the two agree.
LINK_HOURS_MIN, LINK_HOURS_MAX = 1, 1440
LINK_DAYS_MIN, LINK_DAYS_MAX = 1, LINK_HOURS_MAX // 24


@contextmanager
def parser_slot(wait: float):
    """One native parser per service container, shared by its processes and threads.

    Each container has its own /tmp. Closing the file releases the lock even if a worker exits.
    """
    import fcntl

    deadline = time.monotonic() + wait
    with (Path(tempfile.gettempdir()) / "pragmati-parser.lock").open("a+b") as slot:
        while True:
            try:
                fcntl.flock(slot, fcntl.LOCK_EX | fcntl.LOCK_NB)
                break
            except BlockingIOError:
                remaining = deadline - time.monotonic()
                if remaining <= 0:
                    yield False
                    return
                time.sleep(min(remaining, 0.05))
        yield True


def link_limits() -> dict:
    return {
        "hours_min": LINK_HOURS_MIN,
        "hours_max": LINK_HOURS_MAX,
        "days_min": LINK_DAYS_MIN,
        "days_max": LINK_DAYS_MAX,
    }


def upload_limits(cur) -> dict:
    """{file_mb, request_mb, zip_mb} for the caller's client: whole numbers of megabytes."""
    cur.execute("select value from settings where key = 'upload_limits'")
    row = cur.fetchone()
    return upload_limits_of(row["value"] if row else None)


def upload_limits_of(raw) -> dict:
    raw = raw if isinstance(raw, dict) else {}
    out = dict(DEFAULTS)
    for k in out:
        v = raw.get(k)
        if isinstance(v, int) and not isinstance(v, bool) and v > 0:
            out[k] = v
    return out
