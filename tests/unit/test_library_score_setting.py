from unittest.mock import MagicMock

from app.core.ops.library import _score_many


def test_library_scoring_honors_zero_required_nice_to_haves():
    cur = MagicMock()
    cur.fetchone.side_effect = [{"nice_half": 0}, {"v": 1}]
    cur.fetchall.side_effect = [
        [{"id": "crit", "kind": "skill", "must": False, "tag": "sql", "any_of": [], "level": ""}],
        [{"tag_id": "sql", "kind": "skill", "names": ["SQL"], "implies": []}],
        [], [], [{"cv": "cv", "v": 1}], [{"tag_id": "sql"}],
    ]
    assert _score_many(cur, ["cv"], "job")["cv"]["band"] == "strong"
