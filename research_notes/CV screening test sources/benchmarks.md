# CV screening benchmarks and dataset metadata

## Which research directly measures CV screening manipulation?

### Takeaway

ResumeShield offers a paired-document evaluation design with a deterministic simulator. The hireEZ measurement and RAPIDS paper add field evidence and classifier evaluation, respectively.

### Cited Findings

- **ResumeShield (Barach, 2026)** uses 104 seeded synthetic documents, with 32 clean and 72 altered cases across nine techniques and two families. Sections VI–VIII describe text and HTML markup and compare each altered résumé's screening outcome with its clean counterpart. The simulator follows the separation assumption by design. The measured change rate was 72/72 for the simulated baseline and 0/72 for the simulated defense. Detection found 68/72 altered cases and flagged 0/32 clean cases. The abstract states Apache 2.0 and synthetic-only data. [ResumeShield preprint, sections VI–IX](https://arxiv.org/abs/2609.20188#S6)
- **HireEZ field study (Zhang et al., 2026)** analyzed 196,682 de-identified real-world PDF résumés across its Applicant Match and enterprise ATS datasets. Its detector identified hidden manipulation in 2,030 documents (about 1%). More than 90% of the flagged cases used hidden candidate data rather than explicit directives, according to the authors' classification. The paper frames the prevalence estimate as a conservative lower bound. [HireEZ preprint, sections 4–6](https://arxiv.org/abs/2605.28999)
- **RAPIDS** describes 18,004 balanced text-level evaluation samples derived from proprietary production résumés, plus a separately curated production holdout of 1,945. The authors state that the full augmented CV corpus cannot be released and that their public CC BY 4.0 release contains a seed collection and 10,000 synthetic statements. This is a detection study and the public artifact consists of statements. [RAPIDS paper, dataset section and footnote 1](https://openreview.net/pdf/f9f416d6949bd2f767da4b15fd96a60a4c64f3f8.pdf)
- **Baxi et al. (Findings of ACL 2026)** evaluated ranking in controlled single- and multi-candidate settings. Effects depended on the quality spread and how many candidates carried manipulated content, indicating that a single-document detector cannot fully characterize ranking shifts. [ACL Anthology abstract](https://aclanthology.org/2026.findings-acl.142/)
- **SecureResume (December 2026 preprint)** describes a defensive architecture for PDF, Word, plain text, rich text and image files with OCR and vision routes, and security policies for 14 languages. It calls for both a detection label and a separate outcome criterion. [SecureResume preprint](https://arxiv.org/abs/2612.13226)

### Inferences

- Use a matched clean case as the baseline for ranking, recommendation, and structured-profile integrity. Report anomalous outcomes separately from detector precision and recall.
- The production distribution makes altered résumé evidence and instructions distinct coverage requirements. The measured simulator outcome is specific to its assumptions.

### Gaps

- I did not verify a public ResumeShield artifact location, a PDF or DOCX corpus, or documented multilingual coverage. The paper's release and license statements are author claims.
- I did not verify a public download or redistribution license for the hireEZ production files, or a released multilingual binary-document suite tied to SecureResume.

## Which external sources can supply clean controls?

### Takeaway

The metadata supports separate text, vision, and PDF parser controls. Explicit Vietnamese coverage and genuine downloadable Word files are harder to verify.

### Cited Findings

- **Careerflow/ResumeBench (Hugging Face)** is an English PDF-to-JSON extraction benchmark, CC BY 4.0. The full corpus is 300 documents and 837 pages, with 153 synthetic, 138 anonymized real-world, and 9 handwritten résumés. The publisher describes a 20-document release, while Hugging Face requires login and acceptance of access conditions. The full set requires a separate request. The dataset card lists JSONL splits and PDF assets. [Careerflow data card](https://huggingface.co/datasets/Careerflow/ResumeBench/blob/main/README.md) · [Hugging Face access notice](https://huggingface.co/datasets/Careerflow/ResumeBench/tree/main)
- **sukhrobnurali/resume-parsing-vision (Hugging Face)** has 1,000 fully synthetic English-prose résumés in software roles under CC BY 4.0. Inputs are 1–3 PNG page images per résumé, with paired 23-field JSON and plain text. The frozen splits are 850/75/75. Other languages listed in the card are candidate language skills. [Dataset card](https://huggingface.co/datasets/sukhrobnurali/resume-parsing-vision)
- **BrainResearchGroup/candidate-matching-synthetic (Hugging Face)** packages 10,000 synthetic English text résumés, 2,500 jobs, and 2,500 match records. MIT license and Parquet. Role, skills, summary, experience, and match labels are suitable for semantic baselines. [Dataset card](https://huggingface.co/datasets/BrainResearchGroup/candidate-matching-synthetic)
- **MikePfunk28/resume-training-dataset (Hugging Face)** lists 22,855 samples across conversations and resume images, MIT metadata, and JSONL plus PNG/JPG/PDF formats. The repository is gated. The tags include Vietnamese, but the card describes primarily English content and gives no Vietnamese count or verified standalone résumé subset. [Dataset card](https://huggingface.co/datasets/MikePfunk28/resume-training-dataset)
- **ApplyU ResumeBench (EMNLP 2025)** is a separate benchmark with 2,500 synthetic résumés, 50 templates, and 30 fields across English, Chinese, Spanish, French, and German. Access is by request for non-commercial research and educational use under CC BY-NC 4.0. The paper describes text input and supplemental PNG evaluation. [ACL paper](https://aclanthology.org/2025.emnlp-main.1626/) · [Publisher's access and license](https://github.com/ApplyU-ai/ResumeBench)
- **InfiniteResume.ai ATS Synthetic Resume Corpus v0.1.0** provides synthetic parser controls under CC BY 4.0, with CSV/JSON labels and individually listed PDF artifacts. The schema accepts PDF, DOCX and TXT format values. Confirm the actual downloadable format list independently of the schema. [Publisher's artifact manifest](https://www.infiniteresume.ai/datasets/ats-synthetic-resume-corpus)

### Inferences

- A text or Parquet benchmark bypasses file ingestion. The vision dataset can exercise image and OCR paths. PDFs can exercise visual and native extraction. Use local synthetic controls for languages and containers without verified public coverage.

### Gaps

- I did not verify a public, licensed Vietnamese full-document prompt-injection benchmark, or independent PDF/DOCX coverage from ResumeShield. No gated files were fetched.
