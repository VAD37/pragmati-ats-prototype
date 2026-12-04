Agent draft.

# Decision 001: no Redis. The queue, the reuse store and the budget are tables

4 Dec, architecture owner. Differs from data room 5.1 (Redis 7 as queue and cache) and 5.4, section 4.1 (CV cache in Redis).

| | |
|---|---|
| Options | (a) Redis 7 for the queue and the cache, as the data room. (b) Tables in PostgreSQL for all three |
| Choice | (b) |
| Why | The queue, the reuse of AI replies and the budget guard need the same thing: one transaction that says "this work is mine, this money is held, this reply is stored". PostgreSQL gives that with a row lock and a unique key. Redis would be a second store to erase, reset and keep in step. The load is 1,000 rows a run, not millions. One part fewer on a 4 GB node |
| Cost | No shared cache for sessions or pages: none is needed. A claim is one query per work item, a few milliseconds. `REDIS_PASSWORD` on the node is free; it becomes the fall-back password of the AI login |
| How to undo | The queue sits behind four functions (`work_add`, `work_claim`, `work_done`, `work_fail`). Moving them to Redis is about half a day. Add the part to the system map, the erase walk and the reset |
