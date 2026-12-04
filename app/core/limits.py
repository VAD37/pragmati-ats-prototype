"""The upload limits, from one place: the client's `upload_limits` setting (seeded `file_mb` 10 for one CV,
`request_mb` and `zip_mb` 95 for one request or ZIP). The api, the intake worker, the session sent to the screens and
every message with a size in it read these; no other file holds the number (gate 1, fail 8).
"""

from __future__ import annotations

MB = 1024 * 1024
DEFAULTS = {"file_mb": 10, "request_mb": 95, "zip_mb": 95}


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
