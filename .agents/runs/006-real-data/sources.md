# Round 006 stage 1: where real job texts and CVs can be had

Agent `real-data`, 5 Dec 2026. Research by four researcher agents (deep-research skill, Sonnet) plus my own checks; licences below were read on the source's own page unless marked.
Sample: `.agents/local/real-data/` (not in git), `manifest.json` there (file, source, URL, licence, fetched at, language, pilot, role). `_raw/stapply_vn/` keeps the 747 Stapply rows located in Vietnam as fetched. Scripts: `.agents/local/real-data-tools/`.
No real person's data is in this file. Nothing fetched was sent to an AI API.

## What I fetched

| Pilot | Job texts | CVs | From |
|---|---|---|---|
| Carbon Bank | 20 | 0 | VietJobs (Vietnamese, real bank ads): teller 3, branch manager 1, operations 2, risk 3, AML 3, treasury 4, corporate RM 3, RM 1 |
| Silico | 28 | 22 | Djinni CVs 22 + Djinni jobs 12 (English, MIT); Stapply jobs located in Vietnam 10 (English, CC0); VietJobs IT 6 (Vietnamese) |

Bank CVs: none fetched. I found no open, lawful source of real bank CVs, Vietnamese or English (see "Not fetched").
Residual personal data check on the 22 CVs (pattern scan, counts only): 0 emails, 0 phones, 0 personal links; year ranges and employer or product sites remain.

## Sources

Fit: A = Carbon Bank (teller, branch manager, operations, risk, AML, treasury; vi and en). B = Silico (frontend, backend, QA, DevOps, data, architect; en and vi).

### Real CVs

| Source | Holds | Lang, format | Licence or terms (where read) | Personal data | Fetch | A | B |
|---|---|---|---|---|---|---|---|
| Djinni Recruitment Dataset, candidate profiles (HF `lang-uk/recruitment-dataset-candidate-profiles-english`) | 210,250 IT candidate profiles, 2020-23, Ukrainian IT market | en; parquet (profile text, title, years, English level, keyword) | MIT on the [HF card](https://huggingface.co/datasets/lang-uk/recruitment-dataset-candidate-profiles-english); code repo Apache-2.0 ([LICENSE](https://github.com/Stereotypes-in-LLMs/recruitment-dataset)) | real people, anonymised by the publisher (no names or contacts; method not documented); free text keeps employers, products, schools | HF datasets-server `/filter` by `Primary Keyword`, no account; or the 237 MB parquet | none: IT platform, no finance keyword (I checked: 0 rows for Finance, Banking, Accounting) | high: real developer profiles for every Silico role, with years and English level |
| Same, Ukrainian part (`...-candidate-profiles-ukrainian`) | 10k-100k profiles | uk; parquet | MIT (HF tag, per researcher) | as above | as above | none | some: only for mixed-language tests |
| LiveCareer resume scrape: Kaggle `snehaanbhawal/resume-dataset`; HF copies `opensporks/resumes` (tagged CC0), `Meghdad-DTU/Resume_classification` | 2,484 US resumes in 24 categories incl. BANKING, FINANCE, IT; PDF + CSV | en | uploader licences over scraped content; LiveCareer's own terms not confirmed (site did not answer); Kaggle needs login | real people, names mostly removed by LiveCareer | not fetched: terms | some: the only real bank CVs found, US retail banking | some |
| ResumeAtlas (HF `ahmedheakl/resume-atlas`) | 13,389 resumes, 43 categories | en; CSV | MIT tag on [HF](https://huggingface.co/datasets/ahmedheakl/resume-atlas) over LiveCareer and image-search scrapes; PII not removed (per paper, researcher) | real people, identifiable | not fetched: terms and PII | some | some |
| `datasetmaster/resumes` | about 1-10k JSON resumes, real and Faker-made mixed, tech | en; JSONL | MIT on [HF card](https://huggingface.co/datasets/datasetmaster/resumes); origin of the "real" part not stated | unknown | not fetched: provenance | none | some |
| `Nma/resume_dataset` | 805k rows, vi and en profiles | text | no licence, no source (researcher) | identifiers present | not fetched: no licence, PII | some | some |
| Avature JobResQA (`Avature/jobresqa-benchmark`) | 105 resume and job pairs, 5 languages (no vi) | TSV | CC BY-SA per README (researcher); HF page asked for login when I tried, licence not confirmed by me | synthetic, built from real resumes, PII replaced | not fetched | some | some: a format model for judged pairs |
| `NataliaVanetik/vacancy-resume-matching-dataset` | 65 CVs, 5 vacancies, two annotators' rankings | en; docx, csv | GPL-3.0 (researcher) | anonymised | not fetched (time) | none | some: the only human-ranked pairs found |
| OpenResume (Zenodo 14726170) | anonymised + synthetic resumes, 180 MB | en | CC BY 4.0, access by request form | anonymised | not fetched: request form | some | some |
| `nonameee12233/job-resume-matching` | 9,544 CVs, 1,167 jobs, 122,560 scored pairs | en; CSV | MIT tag, card says licence to be updated: not confirmed | unknown | not fetched | some | some |

### Sample CVs published for reuse (fictional)

| Source | Holds | Licence | Personal data | A | B |
|---|---|---|---|---|---|
| TRU Resume Catalogue, Thompson Rivers University ([book](https://resumecatalogue.pressbooks.tru.ca/)) | about 2 student resumes per sector, incl. Business and Finance, Science and Technology; written by career staff | CC BY-NC-SA 4.0, read on the book's own page | fictional | some: entry-level finance, Canadian | some |
| JSON Resume sample ([repo](https://github.com/jsonresume/resume-schema)) | 1 fictional IT resume (JSON) | MIT (researcher) | fictional | none | some: a schema, one persona |
| RenderCV examples | 9 themes of one "John Doe" | MIT (researcher) | fictional | none | some |
| JSON Resume registry (people's gists) | real people's resumes | no content licence; terms bar building profiles people did not agree to (researcher) | real | not fetched: terms | not fetched: terms |
| University career-service samples (Baltimore, Penn State) | real students' finance resumes | no reuse licence found (researcher) | real | not fetched: terms | none |

The TRU resumes sit inside an H5P widget with no file link; not fetched (no download route without a browser).

### Real job texts

| Source | Holds | Lang, format | Licence or terms (where read) | Personal data | Fetch | A | B |
|---|---|---|---|---|---|---|---|
| VietJobs, VinUniversity, LREC 2026 (HF `dinhieufam/VietJobs`, [repo](https://github.com/VinNLP/VietJobs)) | 48,092 Vietnamese ads, Jul-Oct 2025; 5,530 finance, accounting, banking, insurance; 1,906 IT (paper) | vi with English terms; one CSV, 18 columns (title, description, requirements, benefits, salary, category) | MIT, [LICENSE](https://github.com/VinNLP/VietJobs/blob/main/LICENSE) and README of the repo; the HF card has no licence tag; ads were scraped from TopCV (paper), whose terms I could not read (403): upstream not confirmed | none per paper; employer names appear in text | datasets-server `/search`, or `resolve/main/VietJobs.csv`, no account | high: real Vietnamese bank ads for AML, risk, treasury, RM, operations | high: Vietnamese IT ads |
| Tinix Vietnam Job Description (HF `tinixai/vietnamese-job-descriptions`) | 606,878 Vietnamese ads 2022-26 with company names | vi; parquet | CC BY-NC 4.0 on the [HF card](https://huggingface.co/datasets/tinixai/vietnamese-job-descriptions) | none expected | not fetched: non-commercial licence, pilot work is commercial | high | high |
| Djinni Recruitment Dataset, jobs (HF `lang-uk/recruitment-dataset-job-descriptions-english`) | 141,897 IT postings 2020-23 | en; parquet | MIT on the [HF card](https://huggingface.co/datasets/lang-uk/recruitment-dataset-job-descriptions-english) | company names, no people | datasets-server `/filter`, no account | none | high: same source as the CVs, so pairs are coherent |
| Stapply job postings (HF `stapply/job-postings`) | 8.76M open jobs from ATS and career sites, weekly; 747 with `country_iso` VN (mostly multinationals and tech firms; no Vietnamese bank seen) | en and others; parquet | CC0 1.0 on the [HF card](https://huggingface.co/datasets/stapply/job-postings); posting text stays the employers' copyright | none expected | datasets-server `/filter` on `country_iso` | none (VN slice); some for English bank roles elsewhere | high: real English IT ads located in Vietnam |
| NextGig multi-ATS snapshot (HF `NextGig-Rocks/global-job-postings-multi-ats`) | 112,816 postings | en | CC BY 4.0 on the HF card | none | not fetched: `job_description` is an LLM summary, not the ad | none | none |
| LinkedIn postings (Kaggle `arshkon/linkedin-job-postings`; HF mirror `xanderios/linkedin-job-postings`) | 124k / 33k postings | en; CSV | Kaggle licence not confirmed (login); mirror tagged MIT over LinkedIn scrape | none | not fetched: terms | some | some |
| USAJOBS ([terms](https://developer.usajobs.gov/guides/terms-of-service)) | US federal postings (incl. bank examiners) | en; JSON API | public data, commercial reuse allowed (researcher read the page) | none | full text needs a free API key requested by form; not fetched | some | some |
| VietnamWorks ([terms](https://www.vietnamworks.com/terms-of-use)) | bank and IT ads | vi, en | copying and reproduction barred | none in ads | not fetched: terms | high | high |
| CareerViet ([terms](https://careerviet.vn/vi/jobseekers/use)) | bank ads incl. Sacombank, TPBank AML | vi | crawlers and bots barred | none in ads | not fetched: terms | high | some |
| CareerLink ([terms](https://www.careerlink.vn/thoa-thuan-su-dung)) | ads | vi | copying without written consent barred; robots.txt blocks Anthropic bots | none in ads | not fetched: terms | some | some |
| TopCV, ITviec, TopDev, Vieclam24h, JobsGO | ads; ITviec and TopDev IT-only | vi, en | terms not confirmed (403, 404 or unread) | none in ads | not fetched: terms not confirmed | some | high (ITviec, TopDev) |
| Bank career sites: Vietcombank, BIDV, VietinBank (PDF job descriptions) | the banks' own role texts | vi | no terms page seen: terms not confirmed | none | not fetched; listings load by script | high | none |
| IT outsourcing career sites: KMS (SmartRecruiters), NashTech, FPT Software | own role texts | en | not confirmed | none | not fetched (no QA/backend/DevOps text found; 403s) | none | high |
| State Bank of Vietnam recruitment notices (sbv.gov.vn) | civil-service exam notices | vi; PDF | official documents are outside copyright under IP Law Art. 15 (consolidated text not read: not confirmed) | names of successful candidates may appear | not fetched: wrong roles | some | none |

### Role and skill taxonomies

| Source | Holds | Licence | Fetch | A | B |
|---|---|---|---|---|---|
| O*NET 31.0 ([licence](https://www.onetcenter.org/license_db.html)) | 1,016 occupations with tasks, skills, tools | CC BY 4.0, credit "O*NET 31.0 Database", USDOL/ETA | `https://www.onetcenter.org/dl_files/database/db_31_0_excel.zip`, no account | some: Tellers 43-3071.00, Loan Officers 13-2072.00, Financial Managers 11-3031.00, Compliance Officers 13-1041.00, Financial Risk Specialists 13-2054.00, Treasurers 11-3031.01; no AML code | some: 15-1252.00, 15-1254.00, 15-1253.00, 15-1299.08; no DevOps or data engineer code |
| VSCO, Decision 34/2020/QĐ-TTg (NSO: [page](https://www.nso.gov.vn/phuong-phap-luan-thong-ke/danh-muc/nghe-nghiep/)) | Vietnam's official occupation list and descriptions (XLSX, DOCX) | a legal document, outside copyright (Art. 15, 2005 text); NSO asks for credit | direct files on nso.gov.vn | some: official Vietnamese role names | some |
| ESCO v1.2.1 ([FAQ](https://esco.ec.europa.eu/en/about-esco/faq)) | 3,000 occupations, 13,000 skills, 28 languages, no Vietnamese | free reuse with attribution (Decision 2011/833/EU) | download needs an e-mail address: not fetched | some | some |
| ISCO-08 (ILO) | 4-level occupation classes | free to use per ILO FAQ (search summary): not confirmed | ILO site | some | some |
| SFIA | IT skills framework | personal or small internal use only; no distribution | not for this repo | none | some |
| HKQF banking competency standards (Hong Kong) | retail, corporate, private banking roles incl. RM, compliance | not confirmed | PDFs on hkqf.gov.hk | some | none |

## What is unreal in the generated set (compared with the sample)

1. Length: generated job texts are 108-190 words; real ones run 245-800 (VietJobs bank 275-807, median 438; Djinni 650, Stapply 700, one at 3,400). Generated CVs reach about 480 words by padding with "Currently learning" and "Project Lotus-74" lines.
2. Wording: each CV skill line is the job's own criterion phrase from one table (`TAGS` in `fixtures/cvs/lib/data.mjs`), so a match is a string lookup. Real CVs describe work in their own words, with products, client domains and numbers, and real ads mix duties, company pitch, benefits and legal lines.
3. Structure: every generated CV has the same headings in the same order (Summary, Experience, Education, Languages, Currently learning, Interests, References). Real Djinni profiles are free text with no headings; real Vietnamese ads follow "Mô tả / Yêu cầu / Quyền lợi" with long benefit lists.
4. Gaps and noise: generated noise is planted (typos like "Experiance", a degree dated 2028, dates that float apart from roles in the PDF text). Real profiles have vague dates, overlapping freelance work, career switches and missing years.
5. Language and format: real Vietnamese ads are Vietnamese with English terms inside (KPI, AML, ALM, core banking); real Silico-type profiles are English written by non-native speakers. The generated set keeps one language per file and names Vietnamese employers that do not exist; real sources come as plain text, not as designed PDFs.

## Recommendation

**Job templates.**
- Carbon Bank: VietJobs bank ads (Vietnamese) as the model for the six job templates: rewrite each in Carbon Bank's name, keep the real structure, length and mixed terms, and do not copy text verbatim into git (upstream TopCV terms unread). Add the official VSCO title and the O*NET task list for the English version. Replace with Carbon Bank's own texts when the pilot sends them.
- Silico: Djinni job texts (MIT, may go into git with attribution) plus Stapply postings located in Vietnam (CC0) as the English templates; VietJobs IT ads for the Vietnamese ones.

**CV pool.**
- Silico: Djinni candidate profiles (English), used as they are, as `.txt` files through the upload route; a second copy rendered to a plain PDF tests the parser without changing the words.
- Carbon Bank: no lawful real source. Keep generated bank CVs, but rebuild the generator from the real bank ads' vocabulary instead of the criteria phrases, and add the owner's 25 real CVs. Ask Carbon Bank for 20-30 consented, masked CVs under the pilot's data agreement.

**Stays generated.** All bank CVs, all Vietnamese-language CVs, every CV with planted contact data (Djinni profiles are already anonymised, so they do not test the anonymizer: only the owner's 25 do), format cases (scans, Word, broken files, duplicates), the volume sets.

**About 30 pairs for the judgement set (round 005).**
- 24 Silico pairs: 6 jobs (one per role, Djinni or Stapply), 4 Djinni CVs each, drawn by `Primary Keyword` and years so each job gets 1 clear yes, 1 clear no and 2 borderline (adjacent stack such as Java CV for a Kotlin job, manual QA for automation, SRE for DevOps, years just under the bar, English level under the bar).
- 6 Carbon Bank pairs: 3 real VietJobs ads (AML, risk, RM) with 2 of the owner's real CVs or rebuilt generated CVs each.
- The owner (or one recruiter) labels blind to any model output: verdict per criterion plus the quote; a second pass a day later on 10 pairs to measure agreement. Labels are keyed by `row_id` only, so the label file can sit in git without the text.

**Import path (stage 2).**
1. `.agents/local/real-data-tools/` scripts re-fetch by `row_id` from the pinned HF revision, so the sample can be rebuilt on any machine and never needs to be in git.
2. Job templates: rewritten texts go into `fixtures/jobs/` with criteria in `jobs.json`; a source line names the dataset and licence.
3. CVs: `node scripts/seed-volume.ts <url> --folder .agents/local/real-data/silico/cvs --client silico` (the existing upload route; prints counts only).
4. Expected results: `fixtures/expected/golden/` holds row ids, labels and criteria, never CV text.

**Risks.**
- Licence chains: VietJobs (MIT repo over TopCV ads) and Stapply (CC0 over employers' text) license what they do not own; keep verbatim texts out of git and out of anything published.
- Non-commercial sets (Tinix CC BY-NC, TRU CC BY-NC-SA) are excluded; do not let them in later by mistake.
- Re-identification: anonymised profiles still name employers, projects and years; mask before any AI call (house rule) and never quote them in reports.
- Market fit: Djinni is the Ukrainian IT market (pay, English levels, stacks differ from Vietnam); no real Vietnamese CV of any kind was found.
- Untrusted text: ads and profiles can carry instructions aimed at an AI screener; that is a useful test case, but it means the files are data only.
- Drift: HF datasets change; pin the revision sha in the manifest before stage 2.

## Not fetched, and why

- Terms forbid it: VietnamWorks, CareerViet, CareerLink, JSON Resume registry, LinkedIn mirrors.
- Terms not confirmed: TopCV, ITviec, TopDev, Vieclam24h, JobsGO, bank and outsourcing career sites, LiveCareer-derived resume sets, ResumeAtlas, university samples.
- Needs an account, key or form: Kaggle, USAJOBS search (free key by form), ESCO (e-mail), OpenResume (request form), Avature JobResQA (login prompt).
- Non-commercial: Tinix Vietnamese job descriptions, TRU Resume Catalogue.
