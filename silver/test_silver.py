"""Unit tests (fake data only). Run: .agents/local/silver/tools/.venv/bin/python -I silver/test_silver.py"""
import os, sys, unittest
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import mask, pii_hits
import pool, score


class T(unittest.TestCase):
    def test_mask_clears_pii(self):
        t = "a.b@x.com +84 912 345 678 0912345678 https://github.com/x 012345678901 worked 2019 - 2022"
        m = mask(t)
        self.assertEqual(pii_hits(m), [])
        for tok in ("[EMAIL]", "[PHONE]", "[URL]", "[ID]"):
            self.assertIn(tok, m)
        self.assertIn("2019 - 2022", m)
        self.assertTrue(pii_hits(t))

    def test_dates_untouched(self):
        for t in ("06.2019 - 08.2021", "2019.01 - 2021.12", "2015 - 2018 2019 - 2021"):
            self.assertEqual(mask(t), t)
            self.assertEqual(pii_hits(t), [])

    def test_handles_domains(self):
        for t in ("@john_doe", "johnsmith.dev", "t.me/johnd", "skype: john.smith"):
            self.assertNotEqual(mask(t), t, t)
            self.assertTrue(pii_hits(t), t)
            self.assertEqual(pii_hits(mask(t)), [], t)
        for t in ("socket.io", "ASP.NET", "Node.js", "Vue.js"):
            self.assertEqual(mask(t), t)
            self.assertEqual(pii_hits(t), [])

    def test_classify(self):
        self.assertEqual(pool.classify("Kotlin Android app", "Android Developer")[0], "mobile")
        self.assertEqual(pool.classify("Golang gRPC", "Backend Engineer"), ("backend", "go"))
        self.assertEqual(pool.seniority("", "Junior QA", 9), "junior")
        self.assertEqual(pool.seniority("", "Engineer", 6), "senior")
        self.assertEqual(pool.seniority("", "Engineer", 3), "mid")

    def test_schema(self):
        ids = ["jd-01"]
        ok = {"cv_id": "x", "profile": {"role_family": "backend", "seniority": "mid", "years": 3, "lang": "en"},
              "scores": [{"jd_id": "jd-01", "score": 70, "bucket": "good",
                          "must_haves": [{"m": 1, "verdict": "met", "evidence": "Java Spring"}], "reasoning": "fine"}]}
        score.validate(ok, ids)
        bad = {**ok, "scores": [{**ok["scores"][0], "bucket": "great"}]}
        with self.assertRaises(Exception):
            score.validate(bad, ids)
        with self.assertRaises(Exception):
            score.validate({**ok, "scores": [{**ok["scores"][0], "reasoning": "w " * 31}]}, ids)
        m = {**ok, "scores": [{**ok["scores"][0], "must_haves": [{"m": 1, "verdict": "missing", "evidence": "x"}]}]}
        score.validate(m, ids)  # normalised, not rejected
        self.assertEqual(m["scores"][0]["must_haves"][0]["evidence"], "")
        m = {**ok, "scores": [{**ok["scores"][0], "must_haves": [{"m": 1, "verdict": "met", "evidence": "w " * 16}]}]}
        score.validate(m, ids)  # trimmed to 15 words
        self.assertEqual(len(m["scores"][0]["must_haves"][0]["evidence"].split()), 15)
        with self.assertRaises(Exception):  # 80 is not a good-band score
            score.validate({**ok, "scores": [{**ok["scores"][0], "score": 80}]}, ids)
        with self.assertRaises(Exception):  # best_fit needs all met
            score.validate({**ok, "scores": [{**ok["scores"][0], "score": 85, "bucket": "best_fit",
                "must_haves": [{"m": 1, "verdict": "partial", "evidence": "x"}]}]}, ids)
        score.validate({**ok, "scores": [{**ok["scores"][0], "score": 85, "bucket": "best_fit"}]}, ids)
        self.assertEqual(score.spec_must_haves("---\nmust_haves: [Java, SQL]\nnice: x\n---"), ["Java", "SQL"])
        self.assertEqual(score.spec_must_haves("must_haves:\n  - a b\n  - c\nnice_to_haves:\n  - z"), ["a b", "c"])
        self.assertEqual(score.parse_json('```json\n{"a":1}\n```'), {"a": 1})

    def test_v2(self):
        v2 = score.v2_module()
        ids = ["jd-01"]
        s = {"jd_id": "jd-01", "reasoning_score": 80, "reasoning": "w " * 35,
             "items": [{"m": 1, "verdict": "met", "tier": "shown", "evidence": "built payouts in Go"},
                       {"m": 2, "verdict": "met", "tier": "stated", "evidence": "Kafka"},
                       {"m": 3, "verdict": "missing", "tier": "shown", "evidence": "x"}],
             "gaps": [{"skill": "Java", "from": "Go", "ramp_months": [3, 1]}]}
        lab = {"cv_id": "x", "profile": {"role_family": "backend", "seniority": "senior", "years": 7, "lang": "en"},
               "flags": [], "scores": [s]}
        v2.validate(lab, ids)
        self.assertEqual(len(s["reasoning"].split()), 30)
        self.assertEqual((s["items"][2]["tier"], s["items"][2]["evidence"]), ("none", ""))
        self.assertEqual(s["gaps"][0]["ramp_months"], [1, 3])
        with self.assertRaises(Exception):
            v2.validate({**lab, "scores": [{**s, "reasoning_score": 101}]}, ids)
        # match: shown 1 + stated 0.5 + missing 0 = 1.5/3 = 50; ramp midpoint 2, wait 1 -> penalty 5
        brief = {"wait_months": 1, "dealbreakers": [3], "excluded": {}}
        r = v2.final(s, brief)
        self.assertEqual((r["match"], r["ramp"], r["penalty"]), (50, 2.0, 5.0))
        self.assertEqual(r["final"], round(0.6 * 80 + 0.4 * 50 - 5))
        self.assertIn("scores_disagree", r["flags"])  # 80 vs 50
        self.assertIn("dealbreaker_missing", r["flags"])
        self.assertEqual(v2.match_score(s["items"], {"excluded": {"3": "fantasy"}}), 75)
        self.assertEqual(v2.match_score(s["items"], {"excluded": {"3": "fantasy"}}, exclude=False), 50)
        self.assertEqual(v2.final({**s, "gaps": [], "reasoning_score": 50}, {"wait_months": 2})["flags"], [])


if __name__ == "__main__":
    unittest.main()
