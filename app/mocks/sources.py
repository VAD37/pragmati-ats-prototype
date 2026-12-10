"""The mock outside CV sources (a job board, a pool of prepared sample CVs): `fixtures/pool/<client>/` in the image.

State: none. The caller sends the sha256 of every file its client already holds; the mock answers from that, so a
reset of the mocks changes nothing and no two clients share a thing. A client code with no folder has no files.

    POST /mock/sources/{pool}/{source}/waiting  {held: [sha256]}                     -> {waiting, pool}
    POST /mock/sources/{pool}/{source}/pull     {held, count, repeat_in}             -> {files: [{id, name, sha256, repeat}]}
    GET  /mock/sources/{pool}/file/{id}                                              -> the file's bytes

`source` is `sample` (every file of the pool) or `linkedin` (every second file: the files that source holds). The manifest
shape is in d995f05:.agents/runs/003-build-all/pool.md.
"""

from __future__ import annotations

import json
import os
import random
import re
from functools import lru_cache
from pathlib import Path

from fastapi import APIRouter, HTTPException, Response

from app.core import config

router = APIRouter()
POOL = Path(os.environ.get("POOL_DIR") or config.ROOT / "fixtures" / "pool")
CODE = re.compile(r"^[a-z][a-z0-9_]{0,31}$")
SHARES = {"sample": lambda i: True, "linkedin": lambda i: i % 2 == 0}


@lru_cache(maxsize=8)
def manifest(pool: str) -> list[dict]:
    if not CODE.match(pool):
        return []
    try:
        return json.loads((POOL / pool / "manifest.json").read_text(encoding="utf-8")).get("files", [])
    except (OSError, ValueError):
        return []


def held_of(files: list[dict], held: set[str], source: str) -> tuple[list[dict], list[dict]]:
    """(the files of this source the client does not hold, the files of this source it holds)."""
    share = SHARES.get(source)
    if not share:
        raise HTTPException(404, "no such source")
    mine = [f for i, f in enumerate(files) if share(i)]
    return [f for f in mine if f["sha256"] not in held], [f for f in mine if f["sha256"] in held]


@router.post("/mock/sources/{pool}/{source}/waiting")
def waiting(pool: str, source: str, data: dict):
    new, _ = held_of(manifest(pool), set(data.get("held") or []), source)
    return {"waiting": len(new), "pool": len(manifest(pool)), "installed": bool(manifest(pool))}


@router.post("/mock/sources/{pool}/{source}/pull")
def pull(pool: str, source: str, data: dict):
    count = max(1, int(data.get("count") or 10))
    repeat_in = int(data.get("repeat_in") or 0)  # 0: a source that never sends a file twice
    new, held = held_of(manifest(pool), set(data.get("held") or []), source)
    count = min(count, len(new))
    rng = random.Random()
    reps = sum(rng.random() < 1 / max(2, repeat_in) for _ in range(count)) if repeat_in else 0
    repeats = rng.sample(held, min(len(held), reps, max(0, count - 1)))
    fresh = rng.sample(new, min(len(new), count - len(repeats)))
    picks = [(f, False) for f in fresh] + [(f, True) for f in repeats]
    rng.shuffle(picks)
    return {
        "installed": bool(manifest(pool)),
        "files": [{"id": f["id"], "name": f["file"], "sha256": f["sha256"], "repeat": r} for f, r in picks],
    }


@router.get("/mock/sources/{pool}/file/{file_id}")
def file(pool: str, file_id: str):
    for f in manifest(pool):
        if f["id"] == file_id:
            try:
                return Response((POOL / pool / f["file"]).read_bytes(), media_type="application/pdf")
            except OSError:
                break
    raise HTTPException(404, "no such file")
