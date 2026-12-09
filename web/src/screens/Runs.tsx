import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import type { Run } from '../api/types';
import { Empty, KIND_LABEL, Pager, Show, ago, duration, usdSmall, useLoad, usePoll, when } from '../ui/kit';
import { readingCounts } from '../ui/Progress';
import { useMe } from '../session';
import { t, tn } from '../i18n';
import './run.css';

// Every set of CVs read for this client, newest first (Owner 2, intake; managers and admins reach it from the rail).
// A row says how many are ready out of how many, and how many could not be read; the whole row opens the file-by-file page.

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
  const admin = useMe().user.role === 'admin';
  const nav = useNavigate();
  const [status, setStatus] = useState('');
  const [kind, setKind] = useState('');
  const [offset, setOffset] = useState(0);
  const runs = useLoad(() => api.runs({ status, kind, limit: 50, offset }), [status, kind, offset]);
  const anyRunning = !!runs.data?.items.some((r) => r.status === 'running');
  // While something is being read, read the list again every 5 seconds. Stops when nothing is.
  usePoll(anyRunning, 5000, () => api.runs({ status, kind, limit: 50, offset }).then(runs.set, () => {}));
  const filtered = !!(status || kind);

  return (
    <div className="page runs-page">
      <div className="head">
        <div className="grow">
          <h1>{t('runs.h1')}</h1>
        </div>
      </div>
      <div className="runs-filters">
        <div className="seg" role="group" aria-label={t('runs.status')}>
          {VIEWS.map((v) => (
            <button key={v.k} aria-pressed={status === v.k} onClick={() => (setStatus(v.k), setOffset(0))}>
              {v.label()}
            </button>
          ))}
        </div>
        <select className="input" aria-label={t('runs.kind')} value={kind} onChange={(e) => (setKind(e.target.value), setOffset(0))}>
          <option value="">{t('runs.anyKind')}</option>
          {Object.entries(KIND_LABEL).map(([k, l]) => (
            <option key={k} value={k}>
              {l}
            </option>
          ))}
        </select>
      </div>
      <Show
        load={runs}
        empty={(d) =>
          d.items.length ? null : (
            <Empty icon={filtered ? 'filter' : 'activity'} title={filtered ? t('runs.noMatch') : t('runs.noneYet')}>
              {filtered ? t('runs.pickOther') : t('runs.whenUpload')}
            </Empty>
          )
        }
      >
        {(d) => (
          <>
            <div className="tablewrap">
              <table className="t stack runs-t">
                <thead>
                  <tr>
                    <th>{t('runs.col.run')}</th>
                    <th>{t('runs.col.progress')}</th>
                    <th>{t('runs.col.started')}</th>
                    {admin && <th className="r">{t('runs.col.cost')}</th>}
                  </tr>
                </thead>
                <tbody>
                  {d.items.map((r) => {
                    const c = readingCounts(r);
                    const pct = c.total ? (c.ready / c.total) * 100 : 0;
                    const bad = c.total ? (c.failed / c.total) * 100 : 0;
                    return (
                      <tr key={r.id} className="click" onClick={() => nav(`/runs/${r.id}`)}>
                        <td className="runs-what">
                          <Link to={`/runs/${r.id}`} onClick={(e) => e.stopPropagation()}>
                            {runTitle(r)}
                          </Link>
                          <span className="hint">
                            {[r.job ? KIND_LABEL[r.kind] : '', r.source?.name, tn('runs.files', r.total)].filter(Boolean).join(' · ')}
                          </span>
                        </td>
                        <td className="runs-prog">
                          <span className="runs-count">
                            {r.status === 'running' && <span className="dot running" aria-hidden="true" />}
                            {c.total > 0 && c.ready === c.total ? tn('read.allN', c.total) : t('runs.ofReady', { ready: c.ready, total: c.total })}
                            {c.failed > 0 && <span className="miss"> · {t('runs.failedN', { n: c.failed })}</span>}
                            {r.status === 'stopped' && <span className="muted"> · {t('read.stoppedShort')}</span>}
                          </span>
                          <span className="readbar mini" aria-hidden="true">
                            <span className="ok" style={{ width: `${pct}%` }} />
                            {c.failed > 0 && <span className="bad" style={{ width: `${bad}%` }} />}
                          </span>
                        </td>
                        <td className="runs-when">
                          <span>{r.by.name}</span>
                          <span className="hint" title={when(r.started_at)}>
                            {ago(r.started_at)}
                            {r.ended_at ? ` · ${t('runs.took', { time: duration(r.started_at, r.ended_at) })}` : ''}
                          </span>
                        </td>
                        {admin && <td className="r num">{usdSmall(r.cost_usd)}</td>}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pager total={d.total} offset={offset} limit={50} onPage={setOffset} />
          </>
        )}
      </Show>
    </div>
  );
}
