import { jobRef } from '../ui/brand';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import type { Job } from '../api/types';
import { Empty, MiniBar, Pager, Show, ago, useLoad } from '../ui/kit';
import { isNew } from './job/steps';

export function jobState(j: Job): { label: string; tone: 'todo' | 'wait' | 'open' | 'closed' | 'bad' } {
  if (j.status === 'closed') return { label: 'Closed', tone: 'closed' };
  if (j.status === 'confirmed') return { label: 'Open', tone: 'open' };
  if (j.criteria_state === 'drafting') return { label: 'Drafting criteria', tone: 'wait' };
  if (j.criteria_state === 'failed') return { label: 'Write the criteria', tone: 'bad' };
  if (j.criteria_state === 'none') return { label: 'Waiting for the job text', tone: 'wait' };
  return { label: 'Check and confirm criteria', tone: 'todo' };
}

const FILTERS = [
  { key: 'open', label: 'Open', status: 'confirmed' },
  { key: 'draft', label: 'Drafts', status: 'draft' },
  { key: 'closed', label: 'Closed', status: 'closed' },
  { key: 'all', label: 'All', status: '' },
];

export function Jobs() {
  const nav = useNavigate();
  const [f, setF] = useState('all');
  const [q, setQ] = useState('');
  const [offset, setOffset] = useState(0);
  const status = FILTERS.find((x) => x.key === f)!.status;
  const jobs = useLoad(() => api.jobs({ status, q, limit: 50, offset }), [status, q, offset]);

  return (
    <div className="page">
      <div className="head">
        <div className="grow">
          <h1>Jobs</h1>
        </div>
        <Link className="btn primary" to="/jobs/new">
          New job
        </Link>
      </div>
      <div className="row" style={{ marginBottom: 12 }}>
        <div className="seg" role="group" aria-label="Show">
          {FILTERS.map((x) => (
            <button key={x.key} aria-pressed={f === x.key} onClick={() => (setF(x.key), setOffset(0))}>
              {x.label}
            </button>
          ))}
        </div>
        <input className="input" style={{ width: 260, marginLeft: 'auto' }} type="search" placeholder="Search job titles" aria-label="Search job titles" value={q} onChange={(e) => (setQ(e.target.value), setOffset(0))} />
      </div>
      <Show
        load={jobs}
        empty={(d) =>
          d.items.length ? null : q ? (
            <Empty title="No jobs match.">Check the spelling, or clear the search.</Empty>
          ) : (
            <Empty title="No jobs here yet." action={<Link className="btn primary" to="/jobs/new">New job</Link>}>
              Make a job from a template, pasted text or a file.
            </Empty>
          )
        }
      >
        {(d) => (
          <>
            <div className="tablewrap">
              <table className="t">
                <thead>
                  <tr>
                    <th>Job</th>
                    <th>State</th>
                    <th className="r">CVs</th>
                    <th>Fit</th>
                    <th className="r">Strong fits</th>
                    <th>Confirmed</th>
                  </tr>
                </thead>
                <tbody className="stagger">
                  {d.items.map((j) => {
                    const s = jobState(j);
                    const fresh = isNew(j.id);
                    return (
                      <tr key={j.id} className={`click${fresh ? ' is-new' : ''}`} onClick={() => nav(`/jobs/${j.id}`)}>
                        <td style={{ maxWidth: 380 }}>
                          <Link to={`/jobs/${j.id}`} onClick={(e) => e.stopPropagation()}>
                            <b className="clip" style={{ display: 'block' }}>
                              {j.title}
                              {fresh && <span className="badge-new">New</span>}
                            </b>
                          </Link>
                          <span className="hint clip" style={{ display: 'block' }}>
                            {j.unit.name}
                            {jobRef(j) ? `, position ${jobRef(j)}` : ''}
                          </span>
                        </td>
                        <td>
                          <span className={`jstate ${s.tone}`}>{s.label}</span>
                        </td>
                        <td className="r num">{j.counts.cvs || ''}</td>
                        <td>{j.status === 'draft' ? <span className="hint">Not screened</span> : <MiniBar b={j.counts.by_band} />}</td>
                        <td className="r num">{j.status === 'draft' ? '' : j.counts.by_band.strong}</td>
                        <td className="hint nowrap">{j.confirmed ? ago(j.confirmed.at) : ''}</td>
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
