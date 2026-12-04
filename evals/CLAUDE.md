# evals/ index

Owned by the AI evaluation owner. The contract these serve: [../docs/ai/ai-contract.md](../docs/ai/ai-contract.md).

- `ledger.jsonl`: one line per real AI call made outside the product (spikes, evaluation runs). The product counts it as money already spent against the $10 budget. Append only.
- `prompts/`: the prompts the backend starts from. `read-cv.v1.md`, `draft-criteria.v1.md`, `judge.v1.md`. The tag list is appended to the first two at run time. Fixes planned for v2 are in the contract, section 4.4.
- `spike/`: round 001 spike. `spike.py` (run: `uv run --with anthropic python evals/spike/spike.py` from the repo root; reads the key from `.env`, stops at $0.40 in the ledger), `tags.json` (made-up tag list), `cvs/` and `jobs/` (made-up texts, identity already masked), `out/` (recorded replies and `results.json`; the first mock fixtures).

Rules: `claude-haiku-5-5` only unless a run is flagged as golden set or benchmark. Made-up or masked text only. Never write the API key into a file or output.
