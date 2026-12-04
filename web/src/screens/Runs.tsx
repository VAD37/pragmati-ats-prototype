import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import type { Run } from '../api/types';
import { Empty, KIND_LABEL, Pager, RunDot, STAGES, Show, StageCells, ago, duration, usdSmall, useLoad, usePoll, when } from '../ui/kit';
import { EntryDialog } from '../ui/Entry';
import { t, tn } from '../i18n';

const VIEWS = [
  { k: '', label: () => t('runs.view.all') },
  { k: 'running', label: () => t('runs.view.running') },
  { k: 'done', label: () => t('runs.view.done') },
  { k: 'failed', label: () => t('runs.view.failed') },
];

export function runTitle(r: Run) {
  return r.job ? r.job.title : KIND_LABEL[r.kind];
}

export function Runs() {
  const [open, setOpen] = useState<Run | null>(null);
  const [status, setStatus] = useState('');
  const [kind, setKind] = useState('');
  const [offset, setOffset] = useState(0);
  const runs = useLoad(() => api.runs({ status, kind, limit: 50, offset }), [status, kind, offset]);
  const anyRunning = !!runs.data?.items.some((r) => r.status === 'running');
  // While something runs, read the list again every 5 seconds. Stops when nothing runs.
  usePoll(anyRunning, 5000, () => api.runs({ status, kind, limit: 50, offset }).then(runs.set, () => {}));

  return (
    <div className="page wide">
      <div className="head">
        <div className="grow">
          <h1>{t('runs.h1')}</h1>
          <p className="muted">{t('runs.lede')}</p>
        </div>
      </div>
      <div className="row" style={{ marginBottom: 12 }}>
        <div className="seg" role="group" aria-label={t('runs.status')}>
          {VIEWS.map((v) => (
            <button key={v.k} aria-pressed={status === v.k} onClick={() => (setStatus(v.k), setOffset(0))}>
              {v.label()}
            </button>
          ))}
        </div>
        <select className="input" style={{ width: 210 }} aria-label={t('runs.kind')} value={kind} onChange={(e) => (setKind(e.target.value), setOffset(0))}>
          <option value="">{t('runs.anyKind')}</option>
          {Object.entries(KIND_LABEL).map(([k, l]) => (
            <option key={k} value={k}>
              {l}
            </option>
          ))}
        </select>
      </div>
      <Show load={runs} empty={(d) => (d.items.length ? null : <Empty title={status || kind ? t('runs.noMatch') : t('runs.noneYet')}>{status || kind ? t('runs.pickOther') : t('runs.whenUpload')}</Empty>)}>
        {(d) => (
          <>
            <div className="tablewrap">
              <table className="t runs">
                <thead>
                  <tr>
                    <th>{t('runs.col.run')}</th>
                    <th>{t('runs.col.started')}</th>
                    {STAGES.map((s) => (
                      <th key={s.key} className="stcell">
                        {s.label}
                      </th>
                    ))}
                    <th>{t('runs.col.status')}</th>
                    <th className="r">{t('runs.col.problems')}</th>
                    <th className="r">{t('runs.col.cost')}</th>
                  </tr>
                </thead>
                <tbody>
                  {d.items.map((r) => (
                    <tr key={r.id} className="click" onClick={() => setOpen(r)}>
                      <td style={{ maxWidth: 230 }}>
                        <Link to={`/runs/${r.id}`} onClick={(e) => e.stopPropagation()} className="clip" style={{ display: 'block', fontWeight: 600 }}>
                          {runTitle(r)}
                        </Link>
                        <span className="hint clip" style={{ display: 'block' }}>
                          {r.job ? `${KIND_LABEL[r.kind]}, ` : ''}
                          {r.source ? `${r.source.name}, ` : ''}
                          {r.kind === 'golden' || r.kind === 'eval' ? tn('runs.pairs', r.total) : r.kind === 'upload' ? tn('runs.files', r.total) : tn('runs.cvs', r.total)}
                        </span>
                      </td>
                      <td className="nowrap">
                        <span style={{ display: 'block' }}>{r.by.name}</span>
                        <span className="hint" title={when(r.started_at)}>
                          {ago(r.started_at)}
                          {r.ended_at ? `, ${t('runs.took', { time: duration(r.started_at, r.ended_at) })}` : ''}
                        </span>
                      </td>
                      <StageCells run={r} />
                      <td>
                        <RunDot status={r.status} />
                      </td>
                      <td className="r num">
                        {r.failed ? <span className="miss">{t('runs.failedN', { n: r.failed })}</span> : null}
                        {r.failed && r.skipped ? <br /> : null}
                        {r.skipped ? <span className="muted">{tn('runs.repeats', r.skipped)}</span> : null}
                        {!r.failed && !r.skipped ? <span className="hint">{t('runs.none')}</span> : null}
                      </td>
                      <td className="r num">{usdSmall(r.cost_usd)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pager total={d.total} offset={offset} limit={50} onPage={setOffset} />
          </>
        )}
      </Show>
      {open && <EntryDialog title={t('runs.entryTitle', { title: runTitle(open) })} path={`/api/runs/${open.id}`} initial={{ ...open }} onClose={() => setOpen(null)} />}
    </div>
  );
}
