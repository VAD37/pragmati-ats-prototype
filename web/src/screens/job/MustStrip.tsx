import type { ApplicationRow, Criterion } from '../../api/types';
import { t } from '../../i18n';

/** The must-have strip: one cell per must-have, in the job's order, filled by what the CV shows.
 * Met is a full jade cell, short a half cell in clay, not found an empty cell with a clay rim, not checked a grey rim.
 * The recruiter reads the pattern down the list before reading a word; the count beside it is the same fact in figures. */
export function MustStrip({ results, crit, big = false }: { results: ApplicationRow['results']; crit: Map<string, Criterion>; big?: boolean }) {
  const must = results.filter((x) => crit.get(x.criterion_id)?.must).sort((a, b) => (crit.get(a.criterion_id)?.position || 0) - (crit.get(b.criterion_id)?.position || 0));
  if (must.length === 0) return null;
  const met = must.filter((x) => x.result === 'met').length;
  return (
    <span className={`strip${big ? ' big' : ''}`} role="img" aria-label={t('scr.why.meets', { n: met, of: must.length })}>
      <span className="strip-cells" aria-hidden="true">
        {must.map((x) => (
          <i key={x.criterion_id} className={x.result} title={`${crit.get(x.criterion_id)?.text || ''}: ${t(`ql.res.${x.result}`)}`} />
        ))}
      </span>
      <span className="strip-n fig" aria-hidden="true">
        {met}
        <small>/{must.length}</small>
      </span>
    </span>
  );
}
