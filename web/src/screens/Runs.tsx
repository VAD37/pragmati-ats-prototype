import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import type { Run } from '../api/types';
import { Empty, KIND_LABEL, Pager, RunDot, STAGES, Show, StageCells, ago, duration, plural, usdSmall, useLoad, usePoll, when } from '../ui/kit';

const VIEWS = [
  { k: '', label: 'All' },
  { k: 'running', label: 'Running' },
  { k: 'done', label: 'Done' },
  { k: 'failed', label: 'Failed' },
];

export function runTitle(r: Run) {
  return r.job ? r.job.title : KIND_LABEL[r.kind];
}

export function Runs() {
  const nav = useNavigate();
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
          <h1>Runs</h1>
          <p className="muted">Every background job: uploads, screening, AI checks. Newest first.</p>
        </div>
      </div>
      <div className="row" style={{ marginBottom: 12 }}>
        <div className="seg" role="group" aria-label="Status">
          {VIEWS.map((v) => (
            <button key={v.k} aria-pressed={status === v.k} onClick={() => (setStatus(v.k), setOffset(0))}>
              {v.label}
            </button>
          ))}
        </div>
        <select className="input" style={{ width: 210 }} aria-label="Kind" value={kind} onChange={(e) => (setKind(e.target.value), setOffset(0))}>
          <option value="">Any kind</option>
          {Object.entries(KIND_LABEL).map(([k, l]) => (
            <option key={k} value={k}>
              {l}
            </option>
          ))}
        </select>
      </div>
      <Show load={runs} empty={(d) => (d.items.length ? null : <Empty title={status || kind ? 'No runs match.' : 'No runs yet.'}>{status || kind ? 'Pick another status or kind.' : 'Runs show here when you upload CVs to a job.'}</Empty>)}>
        {(d) => (
          <>
            <div className="tablewrap">
              <table className="t runs">
                <thead>
                  <tr>
                    <th>Run</th>
                    <th>Started</th>
                    {STAGES.map((s) => (
                      <th key={s.key} className="stcell">
                        {s.label}
                      </th>
                    ))}
                    <th>Status</th>
                    <th className="r">Problems</th>
                    <th className="r">AI cost</th>
                  </tr>
                </thead>
                <tbody>
                  {d.items.map((r) => (
                    <tr key={r.id} className="click" onClick={() => nav(`/runs/${r.id}`)}>
                      <td style={{ maxWidth: 230 }}>
                        <Link to={`/runs/${r.id}`} onClick={(e) => e.stopPropagation()} className="clip" style={{ display: 'block', fontWeight: 600 }}>
                          {runTitle(r)}
                        </Link>
                        <span className="hint clip" style={{ display: 'block' }}>
                          {r.job ? `${KIND_LABEL[r.kind]}, ` : ''}
                          {r.source ? `${r.source.name}, ` : ''}
                          {r.kind === 'golden' || r.kind === 'eval' ? plural(r.total, 'CV and job pair') : r.kind === 'upload' ? plural(r.total, 'file') : plural(r.total, 'CV')}
                        </span>
                      </td>
                      <td className="nowrap">
                        <span style={{ display: 'block' }}>{r.by.name}</span>
                        <span className="hint" title={when(r.started_at)}>
                          {ago(r.started_at)}
                          {r.ended_at ? `, took ${duration(r.started_at, r.ended_at)}` : ''}
                        </span>
                      </td>
                      <StageCells run={r} />
                      <td>
                        <RunDot status={r.status} />
                      </td>
                      <td className="r num">
                        {r.failed ? <span className="miss">{r.failed} failed</span> : null}
                        {r.failed && r.skipped ? <br /> : null}
                        {r.skipped ? <span className="muted">{plural(r.skipped, "repeat")}</span> : null}
                        {!r.failed && !r.skipped ? <span className="hint">None</span> : null}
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
    </div>
  );
}
