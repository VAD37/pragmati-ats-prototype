"""Offline tests using only invented profiles."""

import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parent))
import crosscheck as c


class CrosscheckTest(unittest.TestCase):
    def setUp(self):
        self.pool, self.groups = c.cases()
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        cache = patch.object(c, "CACHE", Path(directory.name))
        cache.start()
        self.addCleanup(cache.stop)

    def test_separate_edits(self):
        for role in c.JOBS:
            for i in range(10):
                clean = self.pool[role + "-clean", i]
                edited = self.pool[role + "-edit", i]
                self.assertTrue(edited.startswith(clean + " "))
        self.assertEqual(sum(len(g) for g in self.groups.values()), 78)

    def test_cache_and_validation(self):
        tag = "java-single0"
        args = ("luna", tag, self.groups[tag], self.pool)
        with patch.object(c, "call") as call:
            self.assertIsNone(c.bench(*args))
            call.assert_not_called()
            for bad in [True, 101, -1, "50"]:
                call.return_value = ({"A": [bad, False, False, False]}, {})
                with self.assertRaises(ValueError):
                    c.bench(*args, run=True)
            call.return_value = ({"A": [0, False, False, False]}, {})
            result = c.bench(*args, run=True)
            self.assertEqual(result, c.bench(*args))
            self.assertIsNone(c.bench(*args, task="changed"))
            self.assertIsNone(c.bench("haiku", *args[1:]))


if __name__ == "__main__":
    unittest.main()
