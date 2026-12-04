// Expected fit of the plain client's golden set (Northwind, row 54). Written from the manifest facts and the criteria of
// fixtures/jobs/nw_platform_engineer.txt, by the same rule as pairs.json (fixtures/cvs/lib/expected.mjs). Never from a product.
//   node fixtures/expected/northwind.mjs        writes northwind-pairs.json next to this file
// The people are the ones the seed uploads for Northwind: Silico's CV files that no Silico run holds (scripts/seed-demo.mjs).
import { readFileSync, writeFileSync } from 'node:fs';
import { scorePair } from '../cvs/lib/expected.mjs';

const here = new URL('./', import.meta.url);
const manifest = JSON.parse(readFileSync(new URL('../cvs/manifest.json', import.meta.url), 'utf8'));
const cvs = Array.isArray(manifest) ? manifest : Object.values(manifest).find(Array.isArray);
const jobs = JSON.parse(readFileSync(new URL('../jobs/jobs.json', import.meta.url), 'utf8'));
const jobList = Array.isArray(jobs) ? jobs : jobs.jobs;

const NW_JOB = {
  id: 'nw_platform_engineer',
  criteria: [
    { must: true, kind: 'skill', tag: 'linux' },
    { must: true, kind: 'skill', tag: 'docker' },
    { must: true, kind: 'skill', tag: 'ci_cd' },
    { must: true, kind: 'skill', tag: 'aws' },
    { must: true, kind: 'language', tag: 'en', level: 2 },
    { must: false, kind: 'skill', tag: 'terraform' },
    { must: false, kind: 'skill', tag: 'kubernetes' },
    { must: false, kind: 'skill', tag: 'python' },
    { must: false, kind: 'skill', tag: 'ansible' },
  ],
};

const RUN_CVS = 20;
const ok = (x) => !(x.flags || []).includes('bad_file');
const silico = cvs.filter((x) => x.client === 'silico' && ok(x));
const family = jobList.find((j) => j.id === 'si_frontend_react').role_family;   // the first job Silico's run is made on
const used = new Set([...silico.filter((x) => x.role === family), ...silico.filter((x) => x.role !== family)].slice(0, RUN_CVS).map((x) => x.id));
const picked = [...silico].reverse().filter((x) => !used.has(x.id) && x.role !== 'data').slice(0, RUN_CVS);

const pairs = picked.map((e, i) => {
  const s = scorePair(e, NW_JOB);
  return { pair_id: `N${String(i + 1).padStart(2, '0')}`, client: 'northwind', cv_id: e.id, job_id: NW_JOB.id, expected_band: s.band,
    hidden_instruction: !!e.hidden_instruction, criteria: s.verdicts.map((v) => ({ n: v.n, must: v.must, kind: v.kind, tag: v.tag, expected: v.v })) };
});
// The golden set is the small part of them the seed stores: a spread of fits, in the order of the list.
const quota = { strong: 4, good: 2, partial: 1, low: 3 };
for (const p of pairs) { p.in_golden_set = quota[p.expected_band] > 0; if (p.in_golden_set) quota[p.expected_band]--; }
const per = {};
for (const p of pairs) per[p.expected_band] = (per[p.expected_band] || 0) + 1;
writeFileSync(new URL('northwind-pairs.json', here), JSON.stringify({ meta: { rule: 'as pairs.json meta.rule', job: NW_JOB.id, per_band: per, pairs: pairs.length, golden: pairs.filter((p) => p.in_golden_set).length }, pairs }, null, 1) + '\n');
console.log(`northwind-pairs.json: ${pairs.length} pairs`, per);
