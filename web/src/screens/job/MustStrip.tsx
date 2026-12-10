import type { ApplicationRow, Criterion } from '../../api/types';
import { BandChip } from '../../ui/kit';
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

/** Human decisions, AI fit and term coverage are distinct assessments. */
export function CandidateFit({ row }: { row: ApplicationRow }) {
  const completed = row.ai_status === 'completed' || (!row.ai_status && row.screened_by === 'ai');
  const aiBand = row.ai_band === undefined ? row.band : row.ai_band;
  return (
    <>
      {row.person_band && (
        <span className="who-band"><span className="hint">{t('scr.you')}</span><BandChip band={row.person_band} person /></span>
      )}
      {completed ? (
        <span className="who-band"><span className="hint">{t('scr.aiAssisted')}</span><BandChip band={aiBand} /></span>
      ) : (
        <span className="hint">
          {t(row.ai_status === 'unavailable' ? 'scr.aiIncomplete' : row.ai_status === 'unknown' ? 'scr.unknownReview'
            : row.screened_by === 'needs_person' ? (row.person_band ? 'scr.manualReview' : 'scr.checkByHand') : 'scr.noAiReview')}
        </span>
      )}
    </>
  );
}
