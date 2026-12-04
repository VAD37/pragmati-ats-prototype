import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api/client';
import { aiCalls, type AiCall } from '../api/aicalls';
import { Empty, Pager, Show, usdSmall, useLoad, when } from '../ui/kit';
import { EntryDialog } from '../ui/Entry';
import { AiMode } from '../ui/AiMode';
import { isKey, t } from '../i18n';

const PAGE = 50;
const kindWord = (k: string) => {
  const key = `aic.kind.${k}`;
  return isKey(key) ? t(key) : k.replace(/_/g, ' ');
};
const outcomeWord = (o: string) => {
  const key = `aic.out.${o}`;
  return isKey(key) ? t(key) : o.replace(/_/g, ' ');
};
const failWord = (c: string) => {
  const key = `aic.fail.${c}`;
  return isKey(key) ? t(key) : c.replace(/_/g, ' ');
};
const n = (x: number) => x.toLocaleString();

/** Every AI call the product made, newest first: when, for which run and CV, which model, mock or real, tokens, cost, time and what came of it. */
export function AiCallsPage() {
  const [sp, setSp] = useSearchParams();
  const runId = sp.get('run') || '';
  const jobId = sp.get('job') || '';
  const [offset, setOffset] = useState(0);
  const [open, setOpen] = useState<AiCall | null>(null);
  const jobs = useLoad(() => api.jobs({ limit: 200 }), []);
  const titles = useMemo(() => new Map((jobs.data?.items || []).map((j) => [j.id, j.title])), [jobs.data]);
  const calls = useLoad(() => aiCalls.list({ run_id: runId || undefined, job_id: jobId || undefined, limit: PAGE, offset }), [runId, jobId, offset]);
  const set = (k: 'run' | 'job', v: string) => {
    if (v) sp.set(k, v);
    else sp.delete(k);
    setSp(sp, { replace: true });
    setOffset(0);
  };

  return (
    <div className="page wide" style={{ maxWidth: 1180 }}>
      <div className="head">
        <div className="grow">
          <h1>{t('aic.h1')}</h1>
          <p className="muted">{t('aic.lede')}</p>
        </div>
        <Link className="btn" to="/cost">
          {t('aic.toCost')}
        </Link>
      </div>
      <div className="row" style={{ marginBottom: 12 }}>
        <label className="field-label sr" htmlFor="aic-job">
          {t('aic.job')}
        </label>
        <select id="aic-job" className="input" style={{ width: 280 }} value={jobId} onChange={(e) => set('job', e.target.value)}>
          <option value="">{t('aic.allJobs')}</option>
          {(jobs.data?.items || []).map((j) => (
            <option key={j.id} value={j.id}>
              {j.title}
            </option>
          ))}
        </select>
        {runId && (
          <span className="chip" style={{ height: 28 }}>
            {t('aic.oneRun')}
            <button className="linkbtn" style={{ marginLeft: 8 }} onClick={() => set('run', '')}>
              {t('aic.allRuns')}
            </button>
          </span>
        )}
      </div>
      <Show load={calls} empty={(d) => (d.items.length ? null : <Empty title={t('aic.none')}>{runId || jobId ? t('aic.noneTry') : t('aic.noneFirst')}</Empty>)}>
        {(d) => (
          <>
            <p className="row wrap" style={{ marginBottom: 6 }}>
              <AiMode ai={d.ai} label />
              {d.ai.mode === 'mock' && <span className="hint">{t('aic.mockNote')}</span>}
            </p>
            {runId && d.runs[0] && (
              <p className="hint" style={{ marginBottom: 6 }}>
                {t('aic.runLine', { calls: n(d.runs[0].calls), reused: n(d.runs[0].reused), failed: n(d.runs[0].failed), cost: usdSmall(d.runs[0].cost_usd) })}
              </p>
            )}
            {d.totals && (
              <p className="hint" style={{ marginBottom: 8 }} role="status">
                {t('aic.totals', { calls: n(d.totals.calls), cost: usdSmall(d.totals.cost_usd), inn: n(d.totals.input_tokens), out: n(d.totals.output_tokens), cached: n(d.totals.cached_tokens) })}
              </p>
            )}
            <div className="tablewrap">
              <table className="t log aic">
                <thead>
                  <tr>
                    <th>{t('aic.col.time')}</th>
                    <th>{t('aic.col.what')}</th>
                    <th>{t('aic.col.for')}</th>
                    <th>{t('aic.col.model')}</th>
                    <th className="r">{t('aic.col.tokens')}</th>
                    <th className="r">{t('aic.col.cost')}</th>
                    <th className="r">{t('aic.col.ms')}</th>
                    <th>{t('aic.col.out')}</th>
                  </tr>
                </thead>
                <tbody>
                  {d.items.map((c) => {
                    const title = c.job_id ? titles.get(c.job_id) || '' : '';
                    return (
                      <tr key={c.id} className="click" onClick={() => setOpen(c)}>
                        <td className="nowrap hint num">{c.at ? when(c.at) : ''}</td>
                        <td>
                          <button className="linkbtn rowopen" aria-label={t('aic.open', { what: kindWord(c.kind) })} onClick={(e) => (e.stopPropagation(), setOpen(c))}>
                            {kindWord(c.kind)}
                          </button>
                        </td>
                        <td>
                          <div>{c.cv ? t('aic.cv', { ref: c.cv.ref.slice(0, 8) }) : <span className="hint">{t(c.kind === 'draft' ? 'aic.noCv' : 'aic.cvHidden')}</span>}</div>
                          <div className="hint">
                            {title}
                            {c.run_id && (
                              <>
                                {title && ' '}
                                <Link to={`/runs/${c.run_id}`} onClick={(e) => e.stopPropagation()}>
                                  {t('aic.run')}
                                </Link>
                              </>
                            )}
                          </div>
                        </td>
                        <td className="nowrap">
                          <AiMode ai={{ mode: c.mode, model: c.model }} />
                        </td>
                        <td className="r num nowrap">{t('aic.tok', { inn: n(c.input_tokens), out: n(c.output_tokens), cached: n(c.cached_tokens) })}</td>
                        <td className="r num">{usdSmall(c.cost_usd)}</td>
                        <td className="r num">{c.ms === null ? '' : n(c.ms)}</td>
                        <td>
                          {outcomeWord(c.outcome)}
                          {c.fail_code && <span className="hint"> ({failWord(c.fail_code)})</span>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pager total={d.total} offset={offset} limit={PAGE} onPage={setOffset} />
          </>
        )}
      </Show>
      {open && <EntryDialog title={t('aic.entry', { what: kindWord(open.kind) })} initial={{ ...open }} onClose={() => setOpen(null)} />}
    </div>
  );
}
