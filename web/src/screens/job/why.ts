import type { ApplicationRow, Criterion } from '../../api/types';
import { t, tn } from '../../i18n';

/** A years result may carry what the job needs and what the CV shows; the API field is being added, so it is optional here. */
type YearsFact = { need: number; cv: number };
type ResultWithYears = ApplicationRow['results'][number] & { years?: YearsFact | null };

const SHOWN = 2; // short items named in the line; the rest are counted

/** The one plain why-line of a row: "Meets 5 of 6 must-haves. Short: 16 or more years in DevOps". Pure. */
export function whyLine(r: { results: ResultWithYears[] }, crit: Map<string, Criterion>): string {
  const must = r.results.filter((x) => crit.get(x.criterion_id)?.must);
  if (must.length === 0) return t('scr.why.none');
  const met = must.filter((x) => x.result === 'met').length;
  const short = must.filter((x) => x.result === 'not_found' || x.result === 'partly');
  const open = must.length - met - short.length; // not stated, likely, or not checked
  const head = met === must.length ? tn('scr.why.all', must.length) : t('scr.why.meets', { n: met, of: must.length });
  const bits: string[] = [];
  if (short.length) {
    const named = short.slice(0, SHOWN).map((x) => {
      const y = x.years;
      return y && Number.isFinite(y.need) && Number.isFinite(y.cv) ? t('scr.why.years', { need: y.need, cv: y.cv }) : crit.get(x.criterion_id)?.text || '';
    });
    const more = short.length - named.length;
    bits.push(t('scr.why.short', { list: named.filter(Boolean).join('; ') }) + (more > 0 ? ' ' + t('scr.why.more', { n: more }) : ''));
  }
  if (open > 0) bits.push(tn('scr.why.open', open));
  return [head, ...bits].join(' ');
}
