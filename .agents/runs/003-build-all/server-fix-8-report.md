# server-fix-8 report

Fail: gate 4 r3, story step 4, Carbon Bank, live 891388e: "identity-hidden events equal CVs read ...: got 28, want 29".

Cause: `cb-012_CV_Trinh_Hoang_Nam.pdf` (5 pages). Page 3 holds only the heading "NGƯỜI THAM CHIẾU" and "Có thể cung cấp người tham chiếu khi được yêu cầu." Page 4 (the English copy) opens with the name, then the title "Regional Branch Director". The mask step runs the referee rules per page and hid nothing wrong. The last scan (`scan` in `app/core/mask.py`) joined all pages into one text and ran the referee rules on it: the heading's window of lines ran across the page break and took "Regional Branch" (two capitalised words) for a referee. `scan_ok` false, the CV stopped as `identity_scan_failed` (`cv.failed` event, no `cv.identity_hidden`), the run page shows it as failed. A real hit of a rule on the wrong text, not a race, not a mask gap.

Fix: the scan checks referees page by page (pages joined with a form feed in `mask_cv`, split in `scan`); a held-back line stays as an empty line so lines keep their places. The mask is not weakened: a referee name left on the same page still fails the scan. Test: `test_a_references_heading_at_the_end_of_a_page_does_not_reach_the_next_page` (synthetic text of that CV's lines).

Proof (local stack `sfix8`, port 8097, AI_MODE=mock): before the fix step 4 failed on Carbon with 48 of 49; after, story steps 1-4 PASS for Carbon (244 CVs read, 244 events) and Silico (244, 244). pytest all pass. run-all and health: see the end of this file.

Final: pytest all pass; `node tests/api/run-all.mjs http://localhost:8097` "all 37 passed" after a reset and `seed-demo.mjs`; `node tests/checks/health.ts` PASS 17 rows. The gate 4 r3 live story had ended (northwind exit logged 06:13) before the push.
