# CV sources for the test set (research, 2026-12-04)
Rule: licence text below is only what I read on the page. "not checked" = page did not open or showed no text. No personal detail of any real person is copied here.
Main finding: no open source has a long (4-9 page) Vietnamese or bilingual senior CV. No Vietnamese CV dataset found. The long case must be built by us.

## 1. Public CV datasets
| Source | Size / format / language | How collected | Licence as stated |
|---|---|---|---|
| [HF ResumeAtlas](https://huggingface.co/datasets/ahmedheakl/resume-atlas) | 13,389 rows, CSV text only, English, 43 job classes | Page says nothing; links the paper and the noran-mohamed repo (next row) | `License: mit` (tag only) |
| [noran-mohamed/Resume-Classification-Dataset](https://github.com/noran-mohamed/Resume-Classification-Dataset) | 13,389 OCR text rows, CSV | Scraped images from Google Images, Bing Images, LiveCareer; then OCR | "MIT license" link shown; text not shown. Scraped. Avoid |
| [Kaggle snehaanbhawal/resume-dataset](https://www.kaggle.com/datasets/snehaanbhawal/resume-dataset) | Page did not load (title only). Search says 2400+ resumes, text + PDF | Search says scraped from livecareer.com | not checked |
| [HF Saba06huggingface/resume_dataset](https://huggingface.co/datasets/Saba06huggingface/resume_dataset) | Card claims 2400+; viewer shows 3 rows | Card: "taken from livecareer.com", "web scrapping" | `apache-2.0`. Scraped. Avoid |
| [HF d4rk3r/resumes-raw-pdf](https://huggingface.co/datasets/d4rk3r/resumes-raw-pdf) | 1,940 PDFs, 832 MB | README empty. Source unknown | `mit` (tag only). Unclear. Avoid |
| [HF LithiVR/Resumes](https://huggingface.co/datasets/LithiVR/Resumes) | 16 PDFs, 1.15 MB, English | README empty. Source unknown | `apache-2.0` (tag only). Unclear |
| [HF Mehyaar/Annotated_NER_PDF_Resumes](https://huggingface.co/datasets/Mehyaar/Annotated_NER_PDF_Resumes) | 5,029 JSON (text + skill spans), 603 MB, English | Owner says (discussion) he downloaded LinkedIn profile PDFs of several people | `mit` (tag only). Real people. Avoid |
| [Mendeley CareerCorpus](https://data.mendeley.com/datasets/wzzwn37gmd/1) | 302 resumes, one xlsx, 6 roles incl. Banking and Finance | LiveCareer resumes from Kaggle + public LinkedIn; names, emails, phones replaced by placeholders | "Released under CC-BY-4.0 for open research use with appropriate citation." Language not stated |
| [Zenodo OpenResume](https://zenodo.org/records/14726170) | 180.6 MB, English | Anonymised (differential privacy) + synthetic | "Creative Commons Attribution 4.0 International". Files "Restricted": research request + institutional email |
| [HF sumin-yu/PopResume](https://huggingface.co/datasets/sumin-yu/PopResume) | 60,884 synthetic resumes, text + 121,768 rendered images, Parquet, 15.9 GB, English (US) | Rule-based from US census statistics | "Released under **CC BY 4.0**". Gated (contact form) |
| [HF datasetmaster/resumes](https://huggingface.co/datasets/datasetmaster/resumes) | 4,817 JSON rows, 16.3 MB | Mix: Faker synthetic + real CV submissions "anonymized" | `mit` (tag). Real part unclear. Use synthetic part only, if separable |
| [HF ganchengguang/resume_seven_class](https://huggingface.co/datasets/ganchengguang/resume_seven_class) | 78,670 rows of labelled text lines, 5 MB | Built from a Kaggle resume text set | `Apache-2.0` |
| [VietJobs](https://arxiv.org/abs/2603.05262) (repo VinNLP/VietJobs not opened) | 48,092 Vietnamese job ads. Not CVs | Job-ad scrape | Paper: CC BY 4.0 (article rights). Data licence not checked |

## 2. Engineers' own CV repos (shape only; these are real people)
| Repo | Layout | Pages | Licence on page | Covers content? |
|---|---|---|---|---|
| [JasonYao/resume](https://github.com/JasonYao/resume) | Two-column, XeLaTeX, decorative Lua art | not stated | "licensed under the terms of the MIT license" | Whole repo, but it is a real person's identity. Shape only |
| [jakegut/resume](https://github.com/jakegut/resume) | One column, from sb2nov | not stated | MIT | Template. Archived |
| [sb2nov/resume](https://github.com/sb2nov/resume) | One column | 1 | "Format is MIT but all the data is owned by" the author | Template only |
| [dphang/resume](https://github.com/dphang/resume) | One column, Lato | 1 (can grow to 2-3) | MIT | Example PDF looks like a real CV. Template only |
| [deedy/Deedy-Resume](https://github.com/deedy/Deedy-Resume) | Two asymmetric columns | 1 | "Licensed under the Apache License, Version 2.0" | Template. Sample owner unclear |
| [liantze/AltaCV](https://github.com/liantze/AltaCV) | Two columns, round photo | not stated | LPPL link only (text not read) | Sample re-creates a famous person's CV. Avoid sample |
| [posquit0/Awesome-CV](https://github.com/posquit0/Awesome-CV) | One column, coloured | 2 (previews) | "LPPL-1.3c license" | Author asks: "Please don't use my resume for anything else". Template only |
| [dfsmania/latex-resume](https://github.com/dfsmania/latex-resume) | Web + LaTeX, personal | not stated | MIT | Personal content. Shape only |
| [oresttokovenko/resume_templates](https://github.com/oresttokovenko/resume_templates) | 3 templates (junior, pro, non-tech) | not stated | MIT | Template |
| [annaburd/resume-template](https://github.com/annaburd/resume-template) | XeLaTeX, EN + RU | not stated | None shown | No licence. Avoid |
| [aminesayagh/resume-template-latex](https://github.com/aminesayagh/resume-template-latex) | Two-column, Montserrat | not stated | None shown | No licence. Avoid |

## 3. Open templates with fictional content (safest base)
| Template | Fictional content? | Pages | Licence as stated |
|---|---|---|---|
| [thammarith/simple-resume-cv](https://github.com/thammarith/simple-resume-cv) | Not stated; sample is a template | about 3 (3 preview images). Unicode via XeLaTeX | Unlicense: "free and unencumbered software released into the public domain" |
| [RenderCV](https://github.com/rendercv/rendercv) | "John Doe" examples (9 themes, YAML to PDF, `locale` field for any language) | 1-2 | MIT (link only) |
| [Typst modern-cv](https://typst.app/universe/package/modern-cv) | Fictional "John Smith", lorem text | 1-2 | "licensed under the MIT license" |
| [thehale/expressive-resume](https://github.com/thehale/expressive-resume) | "John N. Doe", example.com email, lorem | 1-2 | MIT (link only) |
| [CTAN moderncv](https://ctan.org/pkg/moderncv) | Class only | any | "The LaTeX Project Public License 1.3c" |
| [Reactive-Resume](https://github.com/AmruthPillai/Reactive-Resume) | App with 18 templates. Vietnamese UI not confirmed | any | "MIT — do whatever you want with it." |
| [JSON Resume](https://github.com/jsonresume/jsonresume.org) (+ resume-schema, archived) | Sample files not read | any | "licensed under the MIT License" |
| [VoltLaTeX CV list](https://voltlatex.com/templates/cat/curricula-vitae/) | e.g. two-page Developer CV, Freeman two-column | 1-2 | not stated on the list page (licence pages not read). Check per template |
| [Overleaf CV gallery](https://www.overleaf.com/latex/templates/tagged/cv) | Per template | varies | Gallery page states none. Check per template |
| [Europass](https://europass.europa.eu/en/create-europass-cv) | Online builder. 31 languages, Vietnamese not confirmed | 2+ | Terms not read. not checked |
| [awesome-cv-templates](https://github.com/epidrome/awesome-cv-templates) | A list of links only | n/a | "CC0 1.0" (the list only) |

## 4. Vietnamese sources
| Source | What | Terms |
|---|---|---|
| [Cake: CV ngan hang](https://www.cake.me/resources/cv-ngan-hang) | Sample bank CVs (VIB full sample, teller snippets), partly masked contacts | Page has no licence. Footer links Terms of Service, not read. Reference only |
| TopCV (mau-cv, dieu-khoan-su-dung) | Vietnamese and English dev, bank CV samples | Pages returned 403. not checked |
| ITviec (CV builder, terms) | Vietnamese and English IT CV builder | 403. not checked |
| VietnamWorks bilingual CV guide | Advice on bilingual CVs | Page came back empty. not checked |
| Overleaf Vietnamese tag, [ntnhut/CV](https://github.com/ntnhut/CV) | Templates; ntnhut says it comes from LaTeXTemplates.com | Repo licence not read. Personal CV. Avoid |
| [Nemotron-Personas-Vietnam](https://huggingface.co/datasets/nvidia/Nemotron-Personas-Vietnam) | 1M synthetic Vietnamese personas: occupation, skills, education, region, age, career goals | `cc-by-4.0`. Attribution needed |

## 5. Synthetic identity and CV tools
| Tool | Use | Licence |
|---|---|---|
| [Faker (Python)](https://github.com/joke2k/faker) | A `vi_VN` folder exists under person providers. Address, company, job coverage not checked | "Faker is released under the MIT License." |
| [Faker.js `vi`](https://fakerjs.dev/locales/vi) | Vietnamese full name, address, phone, company name. Job not confirmed | "Released under the MIT License." |
| Nemotron-Personas-Vietnam | Backstories, jobs, skills for 100 mocks | cc-by-4.0 |
| RenderCV / Typst / moderncv | Typeset our own text into real-looking PDFs | MIT / MIT / LPPL |
| PopResume, datasetmaster (synthetic part) | English layout and structure ideas | CC BY 4.0 / mit tag |

## 6. Recommended mix
**25 real-shape CVs.** Layout from real-looking templates; text written by us or an LLM, using real CVs only as a pattern.

| n | Type | Source |
|---|---|---|
| 8 | 1-page English engineer, junior to mid (contrast case) | jakegut, dphang, sb2nov-style layouts redrawn in RenderCV; own text |
| 4 | 2-page English engineer | Awesome-CV style, moderncv, expressive-resume; own text |
| 5 | 1-2 page Vietnamese or bilingual bank CVs (teller, branch, compliance) | Layout from Cake/TopCV samples seen by eye (reference only); own text, typeset in RenderCV |
| 4 | 4-9 page bilingual senior (2 architect 8+ yrs, 1 risk, 1 treasury); key facts on pages 2-4 | simple-resume-cv (3+ pages) or moderncv; text built by us from Nemotron personas |
| 4 | Text pattern only | CareerCorpus (CC BY, already anonymised): re-typeset 4 banking/finance entries |

**100 mock CVs.**

| Client | Role (n) | Total |
|---|---|---|
| Bank | teller 12, risk 10, treasury 8, branch ops 10, compliance 10 | 50 |
| Engineering firm | backend 9, frontend 8, QA automation 8, DevOps 8, data 8, architect 8+ yrs 9 | 50 |

Pages: 1 page = 25, 2 pages = 35, 3 pages = 20, 4-6 pages = 15, 7-9 pages = 5.
Languages: Vietnamese 40, English 35, bilingual VI/EN 25. Put 15 of the 20 CVs of 4+ pages in Vietnamese or bilingual. Seniors (architects, risk, treasury) get the long ones; juniors the 1-page ones.
Identities: Faker `vi_VN` or Nemotron personas. Use a fake employer list, not real firms.

## 7. What to swap or strip, and duties
| Source | Strip or swap | Duty |
|---|---|---|
| MIT templates (jakegut, dphang, RenderCV, expressive, Typst) | Name, email, phone, links, photo, employer, school, repo handle in example fields (one example uses the owner's handle) | Keep the licence notice if we ship template code |
| Unlicense simple-resume-cv | All sample text | None |
| LPPL (moderncv, Awesome-CV) | Author's sample text | Keep class names unchanged, or rename a modified class |
| Apache (Deedy) | Sample text | Keep notice and NOTICE if we ship files |
| CareerCorpus CC BY 4.0 | Check the placeholders; remove any employer that is rare | Cite the dataset |
| Nemotron CC BY 4.0, PopResume CC BY 4.0 | Nothing, but test names against real public figures | Attribution on a credits page |
| Faker (MIT) | Nothing | Notice if bundled |
| Real personal repos (JasonYao etc.) | Never copy text, art, name, links. Count sections and length only | Do not redistribute the PDF |
| Cake / TopCV / ITviec samples | Do not copy. Look only | Terms not read or not checked |

## 8. Avoid
| Source | Reason |
|---|---|
| Kaggle LiveCareer set and mirrors (Saba06, ResumeAtlas, noran-mohamed) | Scraped from a commercial site; terms of that site not read; real people's CVs |
| Mehyaar NER PDFs | Owner says LinkedIn profile PDFs of real people; MIT tag unsupported |
| d4rk3r, LithiVR PDFs | No provenance, empty README, tag-only licence |
| Repos with no licence (annaburd, aminesayagh), personal CV repos (JasonYao, dfsmania) | No licence or real identity. Shape only |
| AltaCV sample (famous person's CV re-creation), Awesome-CV author sample | Real person; author asks no reuse |
| Zenodo OpenResume | Research-only access request; cannot sit in a public repo |
| datasetmaster real part | Real CVs, provenance unclear |
| Job-board samples as source text | Terms unread or blocked |

## Not checked
Kaggle page text and licence; TopCV, ITviec, VietnamWorks terms (403 or empty); Europass terms and Vietnamese support; LICENSE file text in MIT-linked repos; AltaCV licence text; Faker `vi_VN` address/company/job; Reactive-Resume Vietnamese UI; VietJobs data licence; Overleaf and VoltLaTeX per-template licences; HF sets seen only in search snippets (talanAI/resumesamples, jbeiroa/resume-summarization-dataset, adamkarvonen/resumes, Unknown92/Resume_dataset).
