Agent draft.

# Decision 003: one codebase and one image, started as api, jobs and ai. No LangChain

4 Dec, architecture owner. Differs from data room 5.1 (separate workflow, extractor and matcher services; LangChain in the matcher).

| | |
|---|---|
| Options | (a) One process for everything. (b) The data room's separate services, each with its own image. (c) One image, three start commands, plus the mocks as a fourth |
| Choice | (c) |
| Why | The split is by what each part may touch, not by team. `api` answers people and never calls the AI or opens a file. `jobs` opens untrusted files and has no way out and no AI key. `ai` holds the key and the way out, and its own database login cannot read raw CV text, identity, files or notes. So "what is sent to the AI" is a database grant that SQL can test. One image means one build inside 768 MB on the node |
| No LangChain | The AI contract has three calls with fixed shapes. The provider's own client does them. A framework would add weight to the arm64 build and hide the request we must scan |
| Cost | Three processes of the same code in memory: planned 992 MB of limits |
| How to undo | To merge: start one process with all three roles. To split further: give `jobs` its own login (one new secret) |
