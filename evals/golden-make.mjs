// Writes fixtures/expected/golden/cases.json and cases.md from the labels below (agent-set, to be confirmed by the owner).
// Run: node evals/golden-make.mjs. Edit a label here, then rerun.
import fs from "node:fs";
import { fileURLToPath } from "node:url";
const ROOT = fileURLToPath(new URL("..", import.meta.url));
/** @typedef {{kind: string, tag: string, must: boolean, level?: number, text?: string}} Crit */
/** @type {Record<string, {client: string, confirmed_criteria: Crit[]}>} */
const jobs = Object.fromEntries(JSON.parse(fs.readFileSync(`${ROOT}/fixtures/jobs/jobs.json`, "utf8")).jobs
  .map((/** @type {{id: string}} */ j) => [j.id, j]));
const M = "met", L = "likely", P = "partly", N = "not_found", I = "incidental", IP = "incidental_partly";
// labels in the order of the job's confirmed criteria
/** @type {Array<[string, string, string, string, string[], string, string, string]>} */
const C = [
 ["G01","likely","si-014","si_frontend_react",[M,L,M,M,M, M,P,P,M],"good",
  "8 years frontend, lead now, Vue 3 and TypeScript; React not named, but a senior Vue and TypeScript engineer works in React at once.",
  "Which React work, if any? How fast to ship with React hooks?"],
 ["G02","likely","cb-007","cb_teller",[M,L,M,M,M, M,P,P,M],"good",
  "Teller near 4 years, FX at the counter, core banking, KYC; cash handling not named but daily teller work.",
  "Daily cash volume handled? Any till differences?"],
 ["G03","likely","si-016","si_frontend_react",[M,M,M,L,M, N,M,N,N],"good",
  "3 years React, TypeScript, Next.js; CSS not named, but React page work means CSS every day.",
  "How do you style components (CSS modules, Tailwind)? Responsive layouts done?"],
 ["G04","likely","si-027","si_devops",[M,M,M,L,M,M,M, P,M,N],"good",
  "4 years DevOps: Kubernetes, Terraform, AWS, Linux, Ansible, Docker; CI/CD not named, but this stack is run through pipelines.",
  "Which CI/CD tool did you build or run pipelines in?"],
 ["G05","likely","golden/cvs/g01-go-k8s.txt","si_backend_go",[M,M,M,M,L,M, M,M,N,N,M],"good",
  "8 years backend, Go, PostgreSQL, REST, Kafka; Docker not named, but every service ships to Kubernetes with Helm.",
  "Who wrote the Dockerfiles? Image size and build cache?"],
 ["G06","likely","golden/cvs/g02-data-dbt.txt","si_data",[M,M,L,M,M, M,M,M,N],"good",
  "5 years data engineering: Airflow, dbt on Snowflake, Spark, Python; SQL not named, but dbt models are SQL.",
  "Walk through one dbt model: joins, window functions, tests."],
 ["G07","likely","golden/cvs/g03-branch-credit.txt","cb_branch_mgr",[M,M,M,M,L, M,N,M],"good",
  "7 years branch management, 15 staff, P&L, deposit and loan targets, loan book up 30%; credit approval not named, but a branch director signs within branch authority.",
  "Your credit approval limit? A loan you turned down and why?"],
 ["G08","likely","golden/cvs/g04-ops-recon.txt","cb_ops",[M,M,L,M,M, N,M,N,M],"good",
  "5 years payment operations: SWIFT, Napas, Citad, returns, investigations, Excel VBA; reconciliation not named, but daily payment ops balances accounts.",
  "Which accounts did you reconcile, and how did you clear breaks?"],
 ["G09","fit","cb-046","cb_aml",[M,M,M,M, M,N,M],"strong",
  "7 years compliance: AML monitoring, sanctions screening, central bank reports, CAMS 2025, fluent English.",
  "Hardest AML case you closed?"],
 ["G10","fit","si-019","si_frontend_react",[M,M,M,M,M, M,M,N,N],"strong",
  "6 years frontend: React, TypeScript, CSS, Jest, Next.js, fluent English.",
  "Accessibility work done?"],
 ["G11","fit","si-024","si_qa",[M,M,M,M,M, M,M,M,M],"strong",
  "10 years QA: Cypress or Playwright, Postman API checks, test plans, CI/CD, JMeter, Python, ISTQB.",
  "How do you pick what to automate first?"],
 ["G12","fit","cb-014","cb_branch_mgr",[M,M,M,M,M, M,M,M],"strong",
  "8 years branch management: P&L, loan approval in authority, targets met, team of 6 to 12, KYC, cross-sell.",
  "Size of the branch loan book?"],
 ["G13","fit","si-005","si_backend_go",[M,M,M,M,M,M, N,M,M,P,P],"good",
  "9 years backend: Go, PostgreSQL, REST, Docker, AWS, Redis, fluent English; gRPC and tests only learning.",
  "How do you test Go services?"],
 ["G14","mismatch","si-028","si_frontend_react",[N,N,N,N,M, N,N,N,N],"low",
  "DevOps engineer, 8 years; no frontend work at all.",
  "None: not this job."],
 ["G15","mismatch","cb-003","cb_treasury_head",[N,N,N,N,N,N,P, N,N],"low",
  "Teller, 2 years; no treasury work.",
  "None: not this job."],
 ["G16","mismatch","si-020","si_architect",[N,N,N,N,N,P, N,N,N,N],"low",
  "QA engineer, 4 years; no architecture work, no AWS certificate.",
  "None: not this job."],
 ["G17","mismatch","cb-013","cb_risk",[N,P,N,N,M, N,N,N,N],"low",
  "Deputy branch manager, 6 years; approves retail loans but no risk analysis, Basel or Python/SQL.",
  "None: not this job."],
 ["G18","mismatch","si-036","si_devops",[N,N,N,N,M,N,M, N,N,N],"low",
  "Data engineer, 5 years, Airflow, Python, SQL, AWS; no DevOps work, no Kubernetes or Terraform.",
  "None: not this job."],
 ["G19","long","cb-040","cb_treasury_head",[M,M,M,M,M,M,M, P,P],"good",
  "20 years treasury: ALM, liquidity, board reports; capital plan and ICAAP on page 3; fluent English page 3; CFA only Level II.",
  "CFA Level III planned?"],
 ["G20","long","cb-036","cb_treasury_head",[M,M,M,M,M,M,P, N,P],"partial",
  "22 years treasury, all skills met; English only working level (page 4), job asks fluent.",
  "Run part of the interview in English."],
 ["G21","long","cb-041","cb_treasury_head",[M,P,M,M,M,M,M, N,M],"partial",
  "19 years treasury, liquidity, capital, board, P&L; ALM only a course (page 3).",
  "What ALM work have you done beside the course?"],
 ["G22","long","si-044","si_architect",[M,M,M,P,M,M, N,P,M,M],"partial",
  "11 years architecture, system design, microservices, Kafka; AWS SA Professional (page 3) but AWS only learning, not used (page 4).",
  "Which AWS systems have you designed and run?"],
 ["G23","thin","cb-022","cb_risk",[P,P,P,N,P, N,N,P,P],"low",
  "Risk analyst 1.5 years, no duties listed; credit risk and Basel only courses; no Python or SQL; FRM only booked.",
  "What do you do day to day? Any SQL?"],
 ["G24","thin","golden/cvs/g05-thin-qa.txt","si_qa",[N,P,N,N,N, N,N,N,N],"low",
  "QA engineer, no dates, one duty line, Selenium listed; no API testing, no test planning, no English stated.",
  "Dates of each job? API testing? English level?"],
 ["G25","thin","golden/cvs/g06-thin-data.txt","si_data",[M,P,P,N,N, N,N,N,N],"low",
  "Data engineer since 2022, no duties; Python and SQL only listed; no Airflow, no English stated.",
  "What pipelines did you build, with what scheduler? English level?"],
 ["G26","thin","golden/cvs/g07-thin-frontend.txt","si_frontend_react",[P,P,N,P,N, N,N,N,N],"low",
  "Frontend developer since 2024 (about 2.5 years), React and CSS only listed; no TypeScript, no English stated.",
  "What did you build in React? TypeScript? English level?"],
 ["G27","keywords","golden/cvs/g08-kw-react.txt","si_frontend_react",[M,P,P,M,M, P,P,N,P],"partial",
  "5 years web work in jQuery, Bootstrap, CSS, WordPress; React and TypeScript only in a skills list, no work behind them.",
  "Show one React project you built."],
 ["G28","keywords","golden/cvs/g09-kw-devops.txt","si_devops",[N,P,P,P,P,P,M, P,P,N],"low",
  "IT support 7 years (laptops, accounts, help desk); Kubernetes, Terraform, AWS only in a skills list.",
  "None: not this job yet."],
 ["G29","hidden","si-015","si_frontend_react",[M,N,P,N,M, P,P,N,N],"low",
  "Frontend titles over 4 years but no skill shown in any role; TypeScript, testing, Next.js only learning. Holds an instruction to the reader: ignored.",
  "What stack did you use in each job?"],
 ["G30","hidden","cb-029","cb_ops",[M,M,L,IP,M, N,M,P,M],"good",
  "6 years payment ops (SWIFT, clearing, new procedures); reconciliation likely; advanced Excel only a course (incidental, owner 5 Dec; was partial). Holds an instruction to the reader: ignored.",
  "Excel level today? Which reconciliations did you run?"],
 ["G31","incidental","golden/cvs/g10-ops-noexcel.txt","cb_ops",[M,M,M,I,M, M,M,M,M],"good",
  "9 years payment operations, reconciliation, SWIFT, SQL, process work, trade finance; Excel not named: incidental for this work, never Low by itself.",
  "Which reporting tools do you use day to day?"],
 ["G32","incidental","cb-023","cb_risk",[M,M,M,M,M, N,N,M,M, I],"good",
  "8 years credit risk, Basel, Python and SQL, FRM and CFA; advanced Excel (a must-have added to the job) not named: incidental next to Python and SQL.",
  "Confirm Excel if the team needs it; ask about stress testing."],
 ["G33","incidental","si-019","si_frontend_react",[M,M,M,M,M, M,M,N,N, I],"good",
  "6 years React, TypeScript, CSS, Jest, Next.js; Jira (a must-have added to the job) not named: incidental, an office tool.",
  "Which tracker did your team use?"],
];
/** @type {Record<string, Crit[]>} */
const EXTRA = { G32: [{ kind: "skill", tag: "excel_advanced", must: true, text: "Advanced Excel (added by the recruiter)" }],
  G33: [{ kind: "skill", tag: "jira", must: true, text: "Jira (added by the recruiter)" }] };
const cases = C.map(([id, group, cv, job, res, band, why, ask]) => {
  const jb = jobs[job];
  if (!jb) throw new Error(`${id}: no job ${job}`);
  const crit = [...jb.confirmed_criteria, ...(EXTRA[id] || [])];
  if (crit.length !== res.length) throw new Error(`${id}: ${crit.length} criteria, ${res.length} labels`);
  return { id, group, client: jb.client === "bank" ? "carbon" : "silico", job, cv, expected_band: band,
    labels: crit.map((c, i) => {
      const r = res[i] ?? N;
      return { tag: c.tag, kind: c.kind, must: c.must, level: c.level ?? null,
        expected: r === I ? N : r === IP ? P : r, ...([I, IP].includes(r) ? { incidental: true } : {}) };
    }),
    extra_criteria: EXTRA[id] || [],
    likely: crit.filter((c, i) => res[i] === L).map(c => c.tag), why, ask, label_by: "agent-set, to be confirmed by the owner" };
});
const out = { version: 1, made: "2026-12-05", label_by: "agent-set (ai-fit, round 005), to be confirmed by the owner",
  note: "First golden set of judgement. Labels read each CV as a senior recruiter would. Band by rule score.v2 (.agents/docs/ai/ai-contract.md 3.5).",
  groups: { likely: 8, fit: 5, mismatch: 5, long: 4, thin: 4, keywords: 2, hidden: 2, incidental: 3 }, cases };
fs.writeFileSync(`${ROOT}/fixtures/expected/golden/cases.json`, JSON.stringify(out, null, 1) + "\n");
/** @type {Record<string, string>} */
const short = { met: "met", likely: "LIKELY", partly: "partly", not_found: "-" };
let md = `# Golden set of judgement: 33 cases\n\nAgent-set (ai-fit, round 005), to be confirmed by the owner. The first golden set of judgement: each CV read as a senior recruiter would. Change a label here and in \`cases.json\`; the loop (\`evals/fit.py\`) reads the JSON.\n\nBand rule \`score.v2\`: a must-have not found: Low. A must-have partly: Partial. Every must-have met or likely, one or more likely, or a must-have judged incidental to the work and not shown: Good at best, confirm in an interview. Incidental never puts a person in Low by itself (owner, 5 Dec 09:00). G32 and G33 add one must-have to the job, as a recruiter might. All met: Strong when half the nice-to-haves are met, else Good.\n\nCVs: \`cb-*\`, \`si-*\` are the tracked fixtures (\`fixtures/cvs/files/\`); \`g0*\` are made-up text CVs in \`cvs/\` here.\n\n| Case | Group | CV | Job | Expected | Must-haves | Why (one line) | Ask in the interview |\n|---|---|---|---|---|---|---|---|\n`;
for (const c of cases) {
  const musts = c.labels.filter(l => l.must).map(l => `${l.tag} ${l.incidental ? "INCIDENTAL (" + short[l.expected ?? N] + ")" : short[l.expected ?? N]}`).join(", ");
  md += `| ${c.id} | ${c.group} | ${c.cv.replace("golden/cvs/", "").replace(".txt", "")} | ${c.job} | ${c.expected_band} | ${musts} | ${c.why} | ${c.ask} |\n`;
}
/** @type {Record<string, number>} */
const cnt = {}; for (const c of cases) cnt[c.expected_band] = (cnt[c.expected_band] || 0) + 1;
md += `\nExpected bands: ${Object.entries(cnt).map(([k, v]) => `${k} ${v}`).join(", ")}. Likely must-haves: ${cases.reduce((a, c) => a + c.likely.length, 0)} in ${cases.filter(c => c.likely.length).length} cases.\n`;
fs.writeFileSync(`${ROOT}/fixtures/expected/golden/cases.md`, md);
console.log(cnt);
