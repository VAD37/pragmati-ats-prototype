# fixtures/jobs/ index

Twelve job texts as a recruiter would send them: 6 for Carbon Bank (`cb_*`, Vietnamese and English) and 6 for Silico (`si_*`, English). Formats: txt, md, PDF and Word. Made by `../cvs/generate.mjs`; do not edit by hand.

- `jobs.json`: per job the file, language, level, place, pod or budgeted position, pay band and the criteria a careful recruiter confirms (kind, tag, level, must or nice, text). `not_criteria` lists lines in the text that are not criteria (soft traits, shift work, pay).
- Pay is in the text on purpose. It must never reach the AI (`DONE@d995f05` default 33).
- `cb_treasury_head` is the executive-band job (confidential).
- Carbon Bank jobs name a budgeted position from `../seed/positions.json`. Silico jobs name a pod and no position.
- Formats: `cb_teller.docx`, `si_qa.docx` (Word); `cb_risk.pdf`, `cb_aml.pdf`, `cb_treasury_head.pdf`, `si_backend_go.pdf`, `si_data.pdf`, `si_architect.pdf` (PDF); `cb_ops.txt`, `si_frontend_react.txt` (plain text, as pasted); `cb_branch_mgr.md`, `si_devops.md`.
- `northwind.json`, `nw_platform_engineer.txt`, `nw_test_automation.txt`: Northwind's own two job texts, hand written (not in `jobs.json`, not made by generate.mjs). The first fits the devops people of its upload run, so its bands spread. `scripts/seed-demo.mjs` reads them.
