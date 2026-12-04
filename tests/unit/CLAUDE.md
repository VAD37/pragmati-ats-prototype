# tests/unit/ index

Python unit tests: no database, no network, no Docker. Run: `uv run pytest` (settings in `pyproject.toml`). Run by CI on every push and by API check 7.

- `test_mask.py`: the mask step (`app/core/mask.py`, `app/core/patterns.py`): phones, emails and names from ten countries, Vietnam first; the person's own stored email and phone; `scan_ok` false when anything is left.
- `test_zip_members.py`: opening an uploaded ZIP (`app/core/zips.py`): one file at a time, the size and count limits, a lying header, paths in names, kind by content.
