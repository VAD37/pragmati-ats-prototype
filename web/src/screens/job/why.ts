import type { ApplicationRow, Criterion } from '../../api/types';
import { t, tn } from '../../i18n';

const SHOWN = 2; // short items named in the line; the rest are counted

/** The one plain why-line of a row: "Meets 5 of 6 must-haves. Short: 16 or more years in DevOps". Pure. */
export function whyLine(r: { results: ApplicationRow['results'] }, crit: Map<string, Criterion>, withHead = true): string {
  const must = r.results.filter((x) => crit.get(x.criterion_id)?.must);
  if (must.length === 0) return t('scr.why.none');
  const met = must.filter((x) => x.result === 'met').length;
  const short = must.filter((x) => x.result === 'not_found' || x.result === 'partly');
  const open = must.length - met - short.length; // not stated, likely, or not checked
  const head = met === must.length ? tn('scr.why.all', must.length) : t('scr.why.meets', { n: met, of: must.length });
  const bits: string[] = [];
  if (short.length) {
    const named = shortNames(short, crit, SHOWN);
    const more = short.length - named.length;
    bits.push(t('scr.why.short', { list: named.filter(Boolean).join('; ') }) + (more > 0 ? ' ' + t('scr.why.more', { n: more }) : ''));
  }
  if (open > 0) bits.push(tn('scr.why.open', open));
  // In a list row the must-have strip already says "Meets n of m": the line then names only what is short.
  if (!withHead && bits.length) return bits.join(' ');
  return [head, ...bits].join(' ');
}

/** Just the head of the why-line: "Meets 5 of 6 must-haves." (the candidate panel, beside the strip). */
export function whyHead(r: { results: ApplicationRow['results'] }, crit: Map<string, Criterion>): string {
  const must = r.results.filter((x) => crit.get(x.criterion_id)?.must);
  if (must.length === 0) return t('scr.why.none');
  const met = must.filter((x) => x.result === 'met').length;
  return met === must.length ? tn('scr.why.all', must.length) : t('scr.why.meets', { n: met, of: must.length });
}

type Res = ApplicationRow['results'][number];
/** Names of short must-haves, years ones with the CV number: "Needs 16 years · CV shows 6.2". */
function shortNames(short: Res[], crit: Map<string, Criterion>, max: number): string[] {
  return short.slice(0, max).map((x) => {
    const y = x.years;
    if (y && Number.isFinite(y.need)) return y.cv != null && Number.isFinite(y.cv) ? t('scr.why.years', { need: y.need, cv: y.cv }) : t('ql.needYears', { need: y.need });
    return crit.get(x.criterion_id)?.text || '';
  });
}

/** Why the band is Low, in plain words, next to the band: "One must-have is not met: Needs 16 years · CV shows 6.2". Null when no must-have is short. */
export function lowWhy(r: { results: ApplicationRow['results'] }, crit: Map<string, Criterion>): string | null {
  const short = r.results.filter((x) => crit.get(x.criterion_id)?.must && (x.result === 'not_found' || x.result === 'partly'));
  if (short.length === 0) return null;
  return t('ql.lowWhy', { n: tn('ql.lowN', short.length), list: shortNames(short, crit, SHOWN).filter(Boolean).join('; ') });
}
