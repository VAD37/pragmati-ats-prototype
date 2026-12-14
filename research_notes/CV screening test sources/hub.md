# Hugging Face résumé test sources

## English difficult résumé parsing

### Takeaway

Careerflow ResumeBench is the strongest native PDF lead. For immediate access, the synthetic vision dataset offers labeled English page images that can be wrapped in image-only PDFs.

### Cited Findings

- **Careerflow ResumeBench** is an English extraction benchmark pairing native PDFs with a 14-section schema, JSONL records, and difficulty/layout tags. The complete 300-document collection includes 138 anonymized Careerflow CVs, 153 synthetic or expert-built CVs, and 9 handwritten CVs. Document challenges include columns, sidebars, scans, rotation, and unusual sections. Careerflow describes a 20-document public test subset and requires a request for the full benchmark. The Hub file tree explicitly gates its files behind account sign-in and sharing Hugging Face information, even for the public split. The Hub lists CC BY 4.0. [Dataset card](https://huggingface.co/datasets/Careerflow/ResumeBench) · [File tree and access terms](https://huggingface.co/datasets/Careerflow/ResumeBench/tree/main)
- **Resume Parsing (Vision, Synthetic)** exposes 1,000 English synthetic CVs through ungated Parquet files. Each has one to three PNG page images, plain text, structured JSON with 23 fields, and distribution metadata including template and page count. Employer-disjoint splits include a 75-example test set. Attribution is required under CC BY 4.0. [Dataset card](https://huggingface.co/datasets/sukhrobnurali/resume-parsing-vision) · [File tree](https://huggingface.co/datasets/sukhrobnurali/resume-parsing-vision/tree/main)
- **AuraATS Synthetic Resume NER 12K v2** provides synthetic English plain-text CVs in JSONL with spans, tokens and BIO labels. The card reports no declared reuse license. The release omits rendered layout and OCR. [Dataset card](https://huggingface.co/datasets/sanaullah7964/AuraATS-Synthetic-Resume-NER-12K-v2)
- **d4rk3r/resumes-raw-pdf** exposes 1,940 PDF records and a two-class category label under an MIT tag. The card is empty, so underlying collection provenance, candidate privacy, and extraction labels remain unsubstantiated. [Dataset card](https://huggingface.co/datasets/d4rk3r/resumes-raw-pdf)

### Inferences

- ResumeBench supports extraction checks against ground truth. Résumé-to-job scoring needs a separate role-specific oracle.
- Converting the synthetic page images into image-only PDFs can exercise visual ingestion and scan behavior. The resulting fixtures represent raster inputs and cannot establish correctness of born-digital text-layer extraction.

### Gaps

- The installed Hugging Face CLI hit a DNS error on both auth status and dataset listing. Access and format were checked against public web metadata and file listings. No file was downloaded or tested.
- I found no comparably documented native English DOCX résumé benchmark on the Hub.

## Vietnamese and bilingual coverage

### Takeaway

I found Vietnamese-containing and Vietnamese OCR repositories, with gaps in native CV files, ground truth or reuse rights. Local synthetic CVs remain the most direct option for a Vietnamese ATS acceptance test.

### Cited Findings

- **MikePfunk28 resume-training-dataset** advertises 22,855 English, Vietnamese and Chinese samples with an MIT tag. Its file tree lists a 143 MB JSONL of résumé-help conversations and gates access behind a contact-information agreement. It cannot cover native-document extraction. [Dataset card](https://huggingface.co/datasets/MikePfunk28/resume-training-dataset) · [Gated files](https://huggingface.co/datasets/MikePfunk28/resume-training-dataset/tree/main)
- **MinhND2301 TalentAcquisitionPlatformDataset** exposes document and text records and repository metadata with no declared license. The presence of CV PDFs associated with Vietnamese candidates does not establish document language or informed permission to reuse them as fixtures. [Dataset card](https://huggingface.co/datasets/MinhND2301/TalentAcquisitionPlatformDataset)
- **GreenNode GreenOCR-Dataset** has synthetic Vietnamese and English document images with exact block polygons and text, including degraded scan-like examples. Its documented types exclude résumés. The card describes restricted internal use and pending terms. [Dataset card](https://huggingface.co/datasets/GreenNode/GreenOCR-Dataset)
- **Vietnamese document OCR v2** from nrl-ai is a supplementary non-Hub source. The maintainers document roughly 155 single-page examples for PDF/image to DOCX evaluation and report CC0 or public-domain terms. This corpus covers Vietnamese OCR, without résumé-domain labels. [Source README](https://github.com/nrl-ai/nom-vn/blob/main/benchmarks/data/vn_documents_ocr_v2/README.md)

### Inferences

- A bilingual fixture should preserve Vietnamese Unicode spelling and English technical terms in structured expected output, using a fictional candidate and the same facts in PDF and DOCX to isolate formatting effects.

### Gaps

- The Hub sources I reviewed did not establish an accessible, clearly licensed Vietnamese native résumé collection with field-level ground truth.
- A search snippet for the Vietnamese ProCV graduation project reported synthetic CVs exported through TopCV. The original ML README and files could not be opened, and the public repository listing did not show a license. Treat this as an unverified lead. [GitHub project](https://github.com/VanhauDAU/ai-recruitment-platform)

## Labeled security evaluation coverage

### Takeaway

The Hub surfaced resources advertised as labeled CV text or PDF security datasets. Their presence establishes that this defensive evaluation niche exists.

### Cited Findings

- The documented extraction ground truth in the recommended English benchmarks covers document fields. Use that ground truth for parsing evaluation. [Careerflow ResumeBench](https://huggingface.co/datasets/Careerflow/ResumeBench) · [Resume Parsing (Vision, Synthetic)](https://huggingface.co/datasets/sukhrobnurali/resume-parsing-vision)

### Inferences

- An inert local document marker, with expected rank and structured extraction fixed by the fixture, can measure application-level evidence handling without a reusable attack sample. Label the resulting score according to the behavior actually exercised.

### Gaps

- No safe-to-import Vietnamese CV security evaluation corpus was verified.
