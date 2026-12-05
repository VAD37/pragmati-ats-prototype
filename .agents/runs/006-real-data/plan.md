# Round 006: real roles and real CVs for the test data

Owner, 5 Dec, in session (rank 1):

> datamock, data fixture of CV is super bad quality. can we have real role and CV sources from somewhere? to me it just a list of fake CV trying to fit fake job template (which wasn't even good job template). give agent abilities to /deep-research

Why the owner is right (orchestrator's look): `fixtures/cvs/lib/data.mjs` builds every CV from the same phrase list the job criteria are built from (one sentence per skill tag), so a CV either carries a job's exact phrase or does not. Nothing in the set reads like a person wrote it, and nothing tests judgement.

Already decided by the owner (4 Dec, `INBOX.md` answered): real public CVs are used as they are, so the anonymizer is tested on real data; the files stay outside git and enter through the upload screen.

## `real-data` (one agent, with the deep-research skill)

Stage 1, by 09:55: research and a sample.
- Where real job texts and real CVs can be had for the two pilots: a Vietnamese commercial bank (teller, branch manager, operations, risk, AML, treasury; Vietnamese and English) and an IT outsourcing firm (frontend, backend, QA, DevOps, data, architect; English and Vietnamese).
- For each source: what it holds, how many, language, format (PDF, text, JSON), licence or terms, whether real personal data is in it, how to fetch it, and how well it fits each pilot.
- A sample fetched into `.agents/local/real-data/` (not in git): at least 10 job texts and 20 CVs per pilot where a source allows it, with a manifest (source, licence, fetched at).
- A recommendation: which sources become the job templates and which the CV pool, what stays generated, and how the pairs for the golden set of judgement (round 005) are picked from them.

Stage 2, on the orchestrator's word: the import path (job texts into `fixtures/jobs/`, CVs through the upload route or the sample-import module), the seed, the expected results.

Rules: nothing with real personal data goes into git or into an AI call unmasked; a source whose terms forbid this use is listed and not fetched; report in `.agents/runs/006-real-data/sources.md`.
