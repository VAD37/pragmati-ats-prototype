import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client';
import { admin, type HeldPrice } from '../../api/admin';
import type { ApplicationList, Run } from '../../api/types';
import { BandChip, Failed, Loading, Track, usdSmall, useLoad, usePoll } from '../../ui/kit';
import { useSave } from '../settings/parts';
import { SaveNote } from '../settings/parts';
import { t, tn } from '../../i18n';
import '../admin/admin.css';

// Default 76: "Check held CVs against this job". Pick a job, see the price, run it, see who fits.
// The CVs held are scored from stored facts; the AI is asked only about criteria no stored fact answers, and only after the price is accepted.

export function HeldCheck({ jobId: fixedJob }: { jobId?: string }) {
  const jobs = useLoad(() => api.jobs({ status: 'confirmed', limit: 200 }), []);
  const [jobId, setJobId] = useState(fixedJob || '');
  const [older, setOlder] = useState<'hide' | 'show'>('hide');
  const [price, setPrice] = useState<HeldPrice | null>(null);
  const [priceErr, setPriceErr] = useState<string | null>(null);
  const [accept, setAccept] = useState(false);
  const [run, setRun] = useState<Run | null>(null);
  const [fits, setFits] = useState<ApplicationList | null>(null);
  const start = useSave();

  // The price is read when a job is picked and when the age choice changes: nothing runs yet.
  useEffect(() => {
    setPrice(null);
    setPriceErr(null);
    setAccept(false);
    setRun(null);
    setFits(null);
    if (!jobId) return;
    let live = true;
    admin.heldPrice(jobId).then(
      (p) => live && setPrice(p),
      (e) => live && setPriceErr(e instanceof Error ? e.message : t('common.notSaved')),
    );
    return () => {
      live = false;
    };
  }, [jobId, older]);

  const running = run?.status === 'running';
  usePoll(!!run && running, 1500, () => void api.run(run!.id).then(setRun, () => undefined));
  useEffect(() => {
    // When the run ends: who fits, best first.
    if (run && run.status !== 'running' && !fits) void api.applications(run.job?.id || jobId, { sort: 'best_first', limit: 8 }).then(setFits, () => undefined);
  }, [run?.status]); // eslint-disable-line react-hooks/exhaustive-deps

  const needsAccept = !!price && price.ai_calls_estimated > 0;
  return (
    <div className="stack">
      <p className="set-lede" style={{ margin: 0 }}>{t('held.lede')}</p>
      {!fixedJob && (
        <div className="rowline">
          <label htmlFor="held-job" className="field-label" style={{ margin: 0 }}>{t('held.pickJob')}</label>
          <select id="held-job" className="sel" style={{ minWidth: 320 }} value={jobId} onChange={(e) => setJobId(e.target.value)}>
            <option value="">{t('held.pickPh')}</option>
            {(jobs.data?.items || []).map((j) => (
              <option key={j.id} value={j.id}>
                {j.title}
              </option>
            ))}
          </select>
          {jobs.error && <span className="field-msg bad">{jobs.error.message}</span>}
        </div>
      )}
      {jobId && !price && !priceErr && <Loading rows={2} />}
      {priceErr && <p className="field-msg bad" role="alert">{priceErr}</p>}
      {price && !run && (
        <div className="resultbox">
          <p>
            <b>{tn('held.cvs', price.cvs)}</b> {t('held.notOn')}
          </p>
          {price.hidden_old > 0 && (
            <p className="hint">
              {tn('held.hiddenOld', price.hidden_old, { months: price.max_age_months ?? 0 })}{' '}
              <button className="linkbtn" onClick={() => setOlder(older === 'hide' ? 'show' : 'hide')}>
                {older === 'hide' ? t('held.includeOld') : t('held.skipOld')}
              </button>
            </p>
          )}
          <p>{needsAccept ? t('held.price', { calls: price.ai_calls_estimated, cost: usdSmall(price.cost_estimated_usd) }) : t('held.free')}</p>
          {needsAccept && (
            <label className="chk" style={{ display: 'inline-flex', gap: 8, alignItems: 'center', margin: '6px 0' }}>
              <input type="checkbox" checked={accept} onChange={(e) => setAccept(e.target.checked)} />
              {t('held.accept', { cost: usdSmall(price.cost_estimated_usd) })}
            </label>
          )}
          <div className="rowline">
            <button
              className="btn primary"
              disabled={price.cvs === 0 || (needsAccept && !accept) || start.st.s === 'saving'}
              onClick={async () => {
                const r = await start.run(() => admin.applyHeld(jobId, { accept_price: accept, older }));
                if (r) setRun(r);
              }}
            >
              {t('held.run')}
            </button>
            <SaveNote st={start.st} />
          </div>
        </div>
      )}
      {run && (
        <div className="resultbox">
          <h3>{running ? t('held.running') : t('held.done')}</h3>
          <Track run={run} />
          {run.status !== 'running' && (
            <p style={{ marginTop: 8 }}>
              {t('held.summary', { n: run.total, calls: run.ai_calls, cost: usdSmall(run.cost_usd) })}{' '}
              <Link to={`/runs/${run.id}`}>{t('held.openRun')}</Link>
            </p>
          )}
          {fits && (
            <>
              <h3 style={{ marginTop: 12 }}>{t('held.who')}</h3>
              {fits.items.length === 0 ? (
                <p className="hint">{t('held.nobody')}</p>
              ) : (
                <ul className="plain">
                  {fits.items.map((r) => (
                    <li key={r.id} className="fit-row">
                      <BandChip band={r.band} />
                      <span>{r.card.name}</span>
                      <span className="hint">{r.card.title}</span>
                    </li>
                  ))}
                </ul>
              )}
              <Link className="btn small" to={`/jobs/${run.job?.id || jobId}`}>
                {t('held.openJob')}
              </Link>
            </>
          )}
        </div>
      )}
      {jobs.error && !jobs.data && <Failed error={jobs.error} retry={jobs.reload} />}
    </div>
  );
}
