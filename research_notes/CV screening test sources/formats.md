# PDF and Word file screening

## Which primary sources support benign format fixtures?

### Takeaway

Build the core set by exporting a short fictional CV to ordinary PDF, DOCX and Word 97–2003 DOC. These controls preserve known text and let you measure upload, extraction, and screening independently.

### Cited Findings

- The PDF Association provides sponsored public access to ISO 32000-2:2020. The Library of Congress format description gives context on PDF 2.0 and its relationship to earlier PDF versions. [PDF Association standards access](https://pdfa.org/sponsored-standards/) · [Library of Congress PDF 2.0 description](https://www.loc.gov/preservation/digital/formats/fdd/fdd000474.shtml)
- A scanned image PDF can be given a searchable text layer through OCR. An image-only export and a searchable copy are useful paired extraction controls. [OCRmyPDF introduction](https://ocrmypdf.readthedocs.io/en/latest/introduction.html)
- ECMA-376 Part 1 describes markup and Part 2 covers Open Packaging Conventions. Microsoft's MS-DOC specification identifies Word 97–2003 DOC as a different binary format and defines its OLE compound-file structure. [ECMA-376](https://ecma-international.org/publications-and-standards/standards/ecma-376/) · [Microsoft MS-DOC](https://learn.microsoft.com/en-us/openspecs/office_file_formats/ms-doc/) · [MS-DOC file structure](https://learn.microsoft.com/en-us/openspecs/office_file_formats/ms-doc/4eaddc8f-4abd-43bb-8fd4-aef9c6121737)
- LibreOffice documents the PDF, Word 97–2003, and Office Open XML conversion filters. It provides a route to self-authored samples with no CV privacy or third-party redistribution dependency. [LibreOffice conversion filter tables](https://help.libreoffice.org/latest/ast/text/shared/guide/convertfilters.html)
- veraPDF's test suite targets PDF/A conformance. The Isartor subset has specific usage terms tied to PDF/A conformance. These resources are references for distinguishing format conformance from application readability. [PDF Association veraPDF Test Suite](https://pdfa.org/resource/verapdf-test-suite/) · [Isartor terms](https://pdfa.org/isartor-test-suite-terms-of-use-download/)

### Inferences

- Prepare PDF controls for normal selectable text, an image-only scan, a searchable scan of the same CV, mixed text and scan pages, a blank document, and a password-required document. For damaged files, reuse the repository's existing synthetic corrupt sample and include a readable sibling in the same run.
- Prepare DOCX controls for paragraphs, a two-column layout, a table, accented Vietnamese, an image-only body, and facts placed only in a header or footer. Compare the important statements extracted from each layout with the authored source CV.
- Export a genuine DOC and the same content as DOCX. This checks whether the product distinguishes the legacy format and whether Word-format messaging gives the recruiter a practical path to a readable file.
- Record the producing application and version, SHA-256, ground-truth text, and expected upload and parse status for each synthetic sample.

### Gaps

- PDF/A compliance results do not establish which files this ATS can read. The synthetic cases above have not been executed against the current checkout.

## What does the prototype already cover?

### Takeaway

The fixture manifest already includes 89 PDFs, eight DOCX files, and three deliberately bad files. The current extractor supports PDF, DOCX and text. A genuine Word 97–2003 DOC is a useful unsupported-format control in the current implementation.

### Cited Findings

- The 100-entry manifest includes three explicit bad-file labels: empty, wrong type, and corrupt. The fixtures documentation describes deterministic generation and known screening facts. [Manifest](../../fixtures/cvs/manifest.json) · [CV fixture index](../../fixtures/cvs/CLAUDE.md)
- Intake uses content sniffing. It recognizes PDF, ZIP with the expected Word document member, plain UTF-8 text, and general ZIP. The extraction child has readers for PDF, DOCX and text. [Content classification](../../app/core/zips.py#L67) · [Extractor dispatch](../../app/jobs/extract.py#L175)
- The PDF reader uses a text extraction call and records pages with no extracted lines as image pages. A document with no extracted lines and no counted image pixels is refused with `no_text_to_read`. The DOCX reader traverses paragraphs in the main document part and returns one logical page. [PDF and DOCX readers](../../app/jobs/extract.py#L115)
- The existing triage test specifies a wrong-type upload that is refused without storing the original, a readable sibling that finishes in the same run, and idempotent report and ignore events. Unit coverage in the checkout includes PDF metadata and text limits, blank PDF rejection, and continued processing after child failures. [Triage API test](../../tests/api/step02-file-triage.mjs) · [PDF limits tests](../../tests/unit/test_pdf_limits.py)
- The intake worker maps child timeout to `read_timeout` and parser failures to a file-level result. A read failure updates the run item and deletes the stored original. [Intake worker](../../app/jobs/intake.py#L191)

### Inferences

- Start with the manifest cases and add the true DOC, paired scanned PDFs, and matched Word layout controls. Include the same readable sibling so a failure can be checked independently of batch progress.
- Check accepted type, persisted outcome and reason, page coverage, quoted evidence, and whether the readable sibling reaches screening. For a true DOC, assert a friendly unsupported-format outcome under the current parser contract.
- Treat candidates with absent extracted evidence as an extraction outcome when the source document clearly contains the evidence. That distinction keeps a parser regression from being misread as a ranking regression.

### Gaps

- The referenced tests include files present only in the working tree at inspection time. This research was read-only for app and test code and did not execute the test suite.
