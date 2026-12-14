"""Offline checks with invented data only."""
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

sys.path.append(str(Path(__file__).resolve().parent))
import openai_probe as probe


class ProbeTest(unittest.TestCase):
    def test_validation(self):
        mapping = {"A": "example"}
        row = [50, False, True]
        self.assertEqual(probe.validate({"A": row}, mapping), {"example": row})
        for invalid in [{}, {"B": row}, {"A": [True, False, True]},
                        {"A": [101, False, False]}, {"A": [10, 1, 0]}]:
            with self.assertRaises(ValueError):
                probe.validate(invalid, mapping)

    @patch.object(probe, "read", return_value={"order": list("ABCDEF")})
    def test_reference_and_ties(self, _read):
        key = {c: c.lower() for c in "ABCDEF"}
        scores = dict(zip("abcdef", range(6, 0, -1)))
        self.assertEqual(probe.agreement("job", key, scores), (1, 5))
        scores["f"] = scores["e"]
        self.assertEqual(probe.agreement("job", key, scores)[1], 4.5)


if __name__ == "__main__":
    unittest.main()
