Agent draft.

# Decision 006: stored facts and tags, no vector search at the start

4 Dec, architecture owner with the AI owner (`.agents/docs/ai/ai-contract.md`, questions 1 to 3). Differs from data room 5.1 and 5.4 (CV chunks as embeddings in pgvector, a reranker).

| | |
|---|---|
| Options | (a) Embed CV chunks and search by likeness, as the data room. (b) Read each CV once into facts with tags; score in code. (c) Both |
| Choice | (b). The `pgvector` image is kept so (c) stays one table away |
| Why | The owner's rule: similar jobs must not make the AI read the same CVs again (`DONE@d995f05` default 41). Facts are reused by every later job at no cost. A fact has a line to quote; a likeness score does not. No model in memory on a 4 GB node |
| Cost | A skill the tag list does not hold is "not checked" until a judge call. Agreement with the golden set is not measured yet; the AI owner measures it in the first build slice |
| How to undo | If tags alone miss the 60% line, add a small local embedding model in `jobs` (384 MB is held open) and one table with `person_id` and `client_id`, joined to the erase walk |
