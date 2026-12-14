# Silver benchmark

- [README.md](README.md): what it is, privacy rules, run commands in order.
- [dataset.md](dataset.md): the public CV source, licence and filters.
- [jds/README.md](jds/README.md): the 10 job descriptions and where they came from.
- [prompt.md](prompt.md): the Fable scoring rubric.
- [report.md](report.md): results, agreement and cost.
- [report-data.json](report-data.json): the aggregate numbers behind the report.
- `pool.py`, `score.py`, `common.py`, `analyze.py`, `export_review.py`, `batch.py`, `test_silver.py`: the scripts.
- [exp/README.md](exp/README.md): 50-CV screening experiment (v2 recruiter-style scoring, listwise sort, gaming copies). Results: [exp/report.md](exp/report.md).
- [OpenAI subscription probe](exp/openai.md) compares the masked blind cases and manipulation checks across model tiers.
- [Budget and manipulation benchmark](exp/crosscheck.md) compares Luna Low and Haiku Low against Astra High on synthetic cases and rechecks cached silver scores offline.

- [Judge and effort tests](exp/judge-results.md) compare provider bias, order effects and attack resistance on synthetic profiles.
