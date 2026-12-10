"""The import button and the source agree on how many files a default click takes."""

import asyncio
from contextlib import nullcontext

import pytest

from app.api import imports
from app.mocks import sources
from app.modules import linkedin, mock_import


@pytest.mark.parametrize("module, held_count, expected", [
    (mock_import, 0, 10),
    (mock_import, 49, 1),
    (mock_import, 50, 0),
    (linkedin, 0, 25),
])
def test_default_pull_matches_advertised_count(monkeypatch, module, held_count, expected):
    files = [{"id": str(i), "sha256": str(i), "file": f"{i}.pdf"} for i in range(50)]
    monkeypatch.setattr(sources, "manifest", lambda pool: files)
    held = [f["sha256"] for f in files[:held_count]]
    monkeypatch.setattr(imports, "user_tx", lambda facts: nullcontext(None))
    monkeypatch.setattr(imports.ops, "specs", lambda cur, facts: [
        {"module": module.NAME, "title": module.TITLE, "spec": module.IMPORT},
    ])
    monkeypatch.setattr(imports.ops, "pool_of", lambda cur, facts: "tenant")
    monkeypatch.setattr(imports.ops, "held_hashes", lambda cur: held)
    monkeypatch.setattr(imports.ops, "source_row", lambda cur, source: None)
    monkeypatch.setattr(imports.ops, "last_import", lambda cur, name: None)
    monkeypatch.setattr(imports.ops, "ask_waiting", lambda pool, source, held: (
        sources.waiting(pool, source, {"held": held})["waiting"], True,
    ))
    source, = asyncio.run(imports.waiting({}))["items"]
    picked = sources.pull("tenant", module.IMPORT["mock"], {
        "held": held,
        "count": imports.ops.count_of(module.IMPORT, {}),
        "repeat_in": module.IMPORT.get("repeat_in"),
    })["files"]
    assert source["waiting"] == (50 - held_count if module is mock_import else 25)
    assert source["next_pull"] == expected == len(picked)
    if expected:
        assert any(not f["repeat"] for f in picked)
