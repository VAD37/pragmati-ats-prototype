import { Link } from 'react-router-dom';
import { admin } from '../../api/admin';
import { BandChip, Failed, Loading, useLoad } from '../../ui/kit';
import { t, tn } from '../../i18n';
import '../admin/admin.css';

/** "Fits": which open jobs this CV suits, from stored facts. No AI call; a criterion no stored fact answers is "not checked". */
export function Fits({ cvId }: { cvId: string }) {
  const fits = useLoad(() => admin.fits(cvId), [cvId]);
  return (
    <>
      <h3 className="ql-sub">{t('fits.title')}</h3>
      {fits.error ? (
        <Failed error={fits.error} retry={fits.reload} />
      ) : !fits.data ? (
        <Loading rows={2} />
      ) : fits.data.items.length === 0 ? (
        <p className="hint">{t('fits.none')}</p>
      ) : (
        <ul className="plain">
          {fits.data.items.slice(0, 8).map((f) => (
            <li key={f.job.id} className="fit-row">
              <BandChip band={f.band ?? null} />
              <Link to={`/jobs/${f.job.id}`} className="clip" style={{ minWidth: 0 }}>
                {f.job.title}
              </Link>
              <span className="hint">
                {f.on_job ? t('fits.onJob') : t('fits.notOnJob')}
                {f.missing_musts > 0 ? `, ${tn('fits.missing', f.missing_musts)}` : ''}
                {f.not_checked > 0 ? `, ${tn('fits.notChecked', f.not_checked)}` : ''}
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
