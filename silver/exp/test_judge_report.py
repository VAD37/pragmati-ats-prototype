"""Offline checks for matched comparisons. No fixture checkout or subscription needed."""

import sys
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parent))
import judge_report as report
import judge_run as jr
import effort_run as er


class BenchTest(unittest.TestCase):
    def test_reverse(self):
        for j in range(4):
            a, b = [jr.packet(j, r) for r in (0, 1)]
            self.assertEqual(list(a[0].values()), list(b[0].values())[::-1])
            self.assertEqual(set(a[0].values()), set(range(10)))
            for m in jr.MODELS.values():
                self.assertNotIn(m[0], a[1])

    def test_ties(self):
        self.assertAlmostEqual(report.rho([1, 1, 2, 3], [4, 4, 2, 1]), -100)

    def test_direction_and_provider_balance(self):
        def fake(name, j, r):
            direction = 1 if name in ("fable", "opus", "haiku", "sonnet") else -1
            return [[50 + i * direction, False] for i in range(10)]

        with patch.object(jr, "fetch", side_effect=fake):
            data = report.judge_report()
            self.assertEqual(data["pass_jobs"], 4)
            self.assertAlmostEqual(data["mean_shift"], 400)
            self.assertAlmostEqual(data["matrix"]["balanced"]["haiku"], 0)

    def test_noise_floor_and_flags(self):
        def fake(name, packet):
            r = packet[1]
            values = {}
            for b in [*er.SELECT, *er.ANCHORS]:
                values[b] = [[40, 48, 48, 49, 50][r], r == 4, False, False]
            return values, {"output_tokens": 10}

        with (
            patch.object(er, "packets", return_value=[("job", r) for r in range(5)]),
            patch.object(er, "fetch", side_effect=fake),
        ):
            for row in report.effort_report().values():
                self.assertEqual((row["over5"], row["material"], row["misses"]), (24, 16, 8))


if __name__ == "__main__":
    unittest.main()
