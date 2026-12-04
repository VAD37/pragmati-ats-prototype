import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, HttpError } from '../api/client';
import { useMe } from '../session';
import { Show, toast, usd, usdSmall, useLoad } from '../ui/kit';
import { t } from '../i18n';
import { AiMode } from '../ui/AiMode';
import { aiRun } from '../api/aicalls';
import { admin } from '../api/admin';

export function CostPage() {
  const me = useMe();
  const cost = useLoad(() => api.cost(), []);
  // The mode and model come with the Operations read (`ai`); the page still draws if that read fails.
  const ops = useLoad(() => admin.ops().catch(() => null), []);
  const [limit, setLimit] = useState('');
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="page">
      <div className="head">
        <div className="grow">
          <h1>{t('cost.h1')}</h1>
          <p className="muted">{t('cost.lede', { client: me.client.name })}</p>
          <p className="row wrap" style={{ marginTop: 6 }}>
            <AiMode ai={aiRun(ops.data?.ai)} label />
            <Link to="/ai-calls">{t('aic.link')}</Link>
          </p>
        </div>
      </div>
      <Show load={cost} rows={6}>
        {(c) => {
          const pct = Math.min(100, (c.spent_usd / c.limit_usd) * 100);
          const warnPct = (c.warn_usd / c.limit_usd) * 100;
          const perRun = c.runs.length ? c.runs.reduce((s, r) => s + r.cost_usd, 0) / c.runs.length : 0;
          const atLimit = c.spent_usd + c.held_usd >= c.limit_usd;
          return (
            <>
              <div className="costgrid">
                <section className="panel panel-pad">
                  <h2>{t('cost.spent')}</h2>
                  <p className="big num">
                    {usd(c.spent_usd, 2)} <span className="muted">{t('cost.of', { limit: usd(c.limit_usd, 2) })}</span>
                  </p>
                  <div className="meter" role="meter" aria-valuemin={0} aria-valuemax={c.limit_usd} aria-valuenow={c.spent_usd} aria-label={t('cost.meterAria')}>
                    <i style={{ width: `${pct}%` }} />
                    <b style={{ left: `${warnPct}%` }} title={t('cost.warnAt', { usd: usd(c.warn_usd) })} />
                  </div>
                  <p className="hint" style={{ marginTop: 6 }}>
                    {t('cost.held', { held: usdSmall(c.held_usd), warn: usd(c.warn_usd) })}
                  </p>
                  {atLimit && (
                    <div className="notice bad" style={{ marginTop: 8 }}>
                      {t('cost.limitReached')}
                    </div>
                  )}
                </section>
                <section className="panel panel-pad">
                  <h2>{t('cost.perCv')}</h2>
                  <p className="big num">{usdSmall(c.per_cv_usd)}</p>
                  <p className="hint">{t('cost.perCvNote', { n: c.runs.reduce((s, r) => s + r.cvs, 0) })}</p>
                </section>
                <section className="panel panel-pad">
                  <h2>{t('cost.perRun')}</h2>
                  <p className="big num">{usdSmall(perRun)}</p>
                  <p className="hint">
                    {t('cost.perRunNote', { usd: usd(c.quoted_old_system.usd_per_run), label: c.quoted_old_system.label })}
                  </p>
                </section>
              </div>

              <h2 style={{ margin: '18px 0 8px' }}>{t('cost.byRun')}</h2>
              {c.runs.length === 0 ? (
                <p className="muted">{t('cost.noRuns')}</p>
              ) : (
                <div className="tablewrap">
                  <table className="t">
                    <thead>
                      <tr>
                        <th>{t('cost.col.job')}</th>
                        <th className="r">{t('cost.col.cvs')}</th>
                        <th className="r">{t('cost.col.calls')}</th>
                        <th className="r">{t('cost.col.cost')}</th>
                        <th className="r">{t('cost.col.perCv')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {c.runs.slice(0, 50).map((r) => (
                        <tr key={r.run_id}>
                          <td>
                            <Link to={`/runs/${r.run_id}`}>{r.job_title}</Link>
                          </td>
                          <td className="r num">{r.cvs}</td>
                          <td className="r num">
                            <Link to={`/ai-calls?run=${r.run_id}`} aria-label={t('aic.linkRun')}>
                              {r.ai_calls}
                            </Link>
                          </td>
                          <td className="r num">{usdSmall(r.cost_usd)}</td>
                          <td className="r num">{r.cvs ? usdSmall(r.per_cv_usd) : ''}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <p className="hint" style={{ marginTop: 8 }}>
                {t('cost.zeroCalls')}
                {c.other_runs && c.other_runs.cost_usd > 0 && ` ${t('cost.other', { calls: c.other_runs.ai_calls, usd: usdSmall(c.other_runs.cost_usd) })}`} 
              </p>
              <p className="num" style={{ marginTop: 8 }}>{t('ops.costOwn')}: <b>{usdSmall(c.own_usd ?? c.spent_usd)}</b></p>
              <p className="num">{t('ops.costOutside')}: <b>{usdSmall(c.outside_product_usd)}</b></p>
              <p className="hint">{t('ops.costOutsideHint')}</p>

              {(
                <form
                  className="panel panel-pad row"
                  style={{ marginTop: 16, gap: 12 }}
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setError(null);
                    const v = Number(limit);
                    if (!limit || Number.isNaN(v) || v < 0) return setError(t('cost.enter'));
                    try {
                      cost.set(await api.setBudget(v));
                      setLimit('');
                      toast(t('cost.limitSet', { usd: usd(v) }));
                    } catch (e) {
                      setError(e instanceof HttpError ? e.message : t('common.notSaved'));
                    }
                  }}
                >
                  <label className="field">
                    <span>{t('cost.newLimit', { max: usd(c.hard_cap_usd) })}</span>
                    <input className={`input${error ? ' bad' : ''}`} style={{ width: 160 }} inputMode="decimal" value={limit} onChange={(e) => setLimit(e.target.value)} />
                  </label>
                  <button className="btn" style={{ alignSelf: 'flex-end' }}>
                    {t('cost.setLimit')}
                  </button>
                  {error && (
                    <span className="field-msg bad" style={{ alignSelf: 'flex-end' }} role="alert">
                      {error}
                    </span>
                  )}
                </form>
              )}
            </>
          );
        }}
      </Show>
    </div>
  );
}
