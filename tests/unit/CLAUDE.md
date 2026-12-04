# tests/unit/ index

Python unit tests: no database, no network, no Docker. Run: `uv run pytest` (settings in `pyproject.toml`). Run by CI on every push and by API check 7.

- `test_mask.py`: the mask step (`app/core/mask.py`, `app/core/patterns.py`): phones, emails and names from ten countries, Vietnam first; the person's own stored email and phone; `scan_ok` false when anything is left.
- `test_score.py`: the band of a CV for a job (`app/ai/scoring.py`): each band's rule, a missing must-have, not-checked lines.
- `test_months.py`: months of work from date ranges (`app/ai/dates.py`): overlaps counted once, "present", year-only ranges.
- `test_calls_check.py`: the check of an AI reply (`app/ai/calls.py` `check`): a reply out of shape or quoting a line that is not there is refused.
- `test_outside_tx.py`: no outside call inside an open transaction (`app/api/common.py` `outside_tx`, `app/core/modules.py`); the queue lease outlasts the longest outside wait by 30 s.
- `test_zip_members.py`: opening an uploaded ZIP (`app/core/zips.py`): one file at a time, the size and count limits, a lying header, paths in names, kind by content.
