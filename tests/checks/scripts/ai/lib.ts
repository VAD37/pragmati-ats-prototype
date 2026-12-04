// Shared readers for the AI checks. Evidence files are written by the AI owner's runs (no service is reached here):
//   evals/runs/latest-mock.json  the mock evaluation over the 60 expected pairs (evals/run.py)
//   evals/runs/e2e-latest.json   the end-to-end run of the ai part on a throwaway database (evals/e2e.py)
import fs from 'node:fs';

export type Verdict = { must: boolean; got: string; lines: string[] };
export type Pair = { verdicts: Verdict[]; got: string; rule_version?: string };

// Stored evidence is free-form JSON written by Python: JSON.parse gives it untyped, each script reads its own fields.
export const read = (p: string) => { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return null; } };
export const evalRun = () => read('evals/runs/latest-mock.json');
export const e2e = () => read('evals/runs/e2e-latest.json');
export const say = (ok: boolean | null, why: string): void => console.log(`${ok === null ? 'PARKED' : ok ? 'PASS' : 'FAIL'} ${why}`.slice(0, 106));
export const pct = (a: number, b: number): string => (b ? `${Math.round((1000 * a) / b) / 10}%` : 'n/a');

// The band rule of the AI contract 3.4 (DONE.md default 36), for recomputing stored results.
export const band = (verdicts: Verdict[], niceHalf = 0.5): string | null => {
  const musts = verdicts.filter((v) => v.must); const nices = verdicts.filter((v) => !v.must);
  if (musts.some((v) => v.got === 'not_found')) return 'low';
  if (musts.some((v) => v.got === 'partly')) return 'partial';
  if (musts.some((v) => v.got === 'not_checked')) return null;
  if (!nices.length) return 'strong';
  return nices.filter((v) => v.got === 'met').length >= Math.ceil(niceHalf * nices.length) ? 'strong' : 'good';
};
