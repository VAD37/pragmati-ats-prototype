Agent draft.

# Decision 008: items of the data-room security baseline that are not built

4 Dec, architecture owner. Data room 5.4 lists controls for production. No must step in `DONE@d995f05` section 3 needs these. Each is left out, said on the demo sheet, and can be added without changing a table that exists.

| Data-room item | What the demo does instead | How to add it |
|---|---|---|
| A chained hash over audit events (5.4, 3.1) | Events are add-only for every database role | One column and one trigger on `events` |
| A key per client for stored data (5.4, 3.1) | The node's disk as it is. Row filters keep clients apart | Encrypt `cv_files.bytes` and `cv_text.text` in the two put and get functions |
| Storage pinned to Vietnam (5.4, 3.1) | The node is where the owner put it. The AI provider is abroad; identity is hidden first | Move the node. A regional AI endpoint |
| No retention at the AI provider (5.4, 3.2) | Unknown. The AI owner reads the provider's terms. Identity is hidden before any call | A contract term, not code |
| Tokens that can be turned back into the detail (5.4, 3.2) | A marker such as `[NAME]`. The original text stays in `cv_text`, and `mask_spans` says where each detail was | Number the markers from `mask_spans` |
| Signed calls between services (5.4, 2.1) | Services talk only on a Docker network with no way in or out | Not needed on one node |
| Seven years of audit keeping (5.4, 3.1) | Events live until the reset | Keep `events` out of the reset |
| Multi-zone running, 99.9% up (5.4, 4.1) | One node (`docs/deploy.md`, the owner's file) | The owner's choice |
| Search of other pods' people, the bank's two approvers | Left out of the picks (`DONE@d995f05` section 6) | |
