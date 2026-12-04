// Shared readers for the AI checks. Evidence files are written by the AI owner's runs (no service is reached here):
//   evals/runs/latest-mock.json  the mock evaluation over the 60 expected pairs (evals/run.py)
//   evals/runs/e2e-latest.json   the end-to-end run of the ai part on a throwaway database (evals/e2e.py)
import fs from 'node:fs';

export const read = (p) => { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return null; } };
export const evalRun = () => read('evals/runs/latest-mock.json');
export const e2e = () => read('evals/runs/e2e-latest.json');
export const say = (ok, why) => console.log(`${ok === null ? 'PARKED' : ok ? 'PASS' : 'FAIL'} ${why}`.slice(0, 106));
export const pct = (a, b) => (b ? `${Math.round((1000 * a) / b) / 10}%` : 'n/a');

// The band rule of the AI contract 3.4 (DONE.md default 36), for recomputing stored results.
export const band = (verdicts, niceHalf = 0.5) => {
  const musts = verdicts.filter((v) => v.must); const nices = verdicts.filter((v) => !v.must);
  if (musts.some((v) => v.got === 'not_found')) return 'low';
  if (musts.some((v) => v.got === 'partly')) return 'partial';
  if (musts.some((v) => v.got === 'not_checked')) return null;
  if (!nices.length) return 'strong';
  return nices.filter((v) => v.got === 'met').length >= Math.ceil(niceHalf * nices.length) ? 'strong' : 'good';
};
