import { jobRefText } from '../ui/brand';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import type { Job } from '../api/types';
import { Empty, Failed, MiniBar, Pager, ago, useLoad } from '../ui/kit';
import { isNew } from './job/steps';
import { EntryButton } from '../ui/Entry';
import { useMe } from '../session';
import { t, tn } from '../i18n';
import type { Key } from '../i18n';
import { Icon } from '../ui/Icon';
import './jobs.css';

export function jobState(j: Job): { label: string; tone: 'todo' | 'wait' | 'open' | 'closed' | 'bad' } {
  if (j.status === 'closed') return { label: t('jobs.state.closed'), tone: 'closed' };
  if (j.status === 'confirmed') return { label: t('jobs.state.open'), tone: 'open' };
  if (j.criteria_state === 'drafting') return { label: t('jobs.state.drafting'), tone: 'wait' };
  if (j.criteria_state === 'failed') return { label: t('jobs.state.failed'), tone: 'bad' };
  if (j.criteria_state === 'none') return { label: t('jobs.state.waiting'), tone: 'wait' };
  return { label: t('jobs.state.check'), tone: 'todo' };
}

const FILTERS: { key: string; label: Key; status: string }[] = [
  { key: 'open', label: 'jobs.f.open', status: 'confirmed' },
  { key: 'draft', label: 'jobs.f.draft', status: 'draft' },
  { key: 'closed', label: 'jobs.f.closed', status: 'closed' },
  { key: 'all', label: 'jobs.f.all', status: '' },
];

/** The jobs list. A table from 700 px of room; under that each job is a block of three lines (jobs.css). */
export function Jobs() {
  const me = useMe();
  const nav = useNavigate();
  const [f, setF] = useState('all');
  const [q, setQ] = useState('');
  const [offset, setOffset] = useState(0);
  const status = FILTERS.find((x) => x.key === f)!.status;
  const jobs = useLoad(() => api.jobs({ status, q, limit: 50, offset }), [status, q, offset]);
  const d = jobs.data;

  return (
    <div className="page jobs-page">
      <div className="head">
        <div className="grow">
          <h1>{t('nav.jobs')}</h1>
        </div>
        <Link className="btn primary" to="/jobs/new">
          <Icon name="plus" />
          {t('jobs.new')}
        </Link>
      </div>
      <div className="jobs-bar">
        <div className="seg" role="group" aria-label={t('jobs.show')}>
          {FILTERS.map((x) => (
            <button key={x.key} aria-pressed={f === x.key} onClick={() => (setF(x.key), setOffset(0))}>
              {t(x.label)}
            </button>
          ))}
        </div>
        <span className="jobs-search">
          <Icon name="search" />
          <input className="input" type="search" placeholder={t('jobs.search')} aria-label={t('jobs.search')} value={q} onChange={(e) => (setQ(e.target.value), setOffset(0))} />
        </span>
      </div>
      {jobs.error ? (
        <Failed error={jobs.error} retry={jobs.reload} />
      ) : !d ? (
        <JobsSkeleton />
      ) : !d.items.length ? (
        q || f !== 'all' ? (
          <Empty title={t('jobs.noMatch')} icon="search">
            <button className="linkbtn" onClick={() => (setQ(''), setF('all'), setOffset(0))}>
              {t('jobs.clear')}
            </button>
          </Empty>
        ) : (
          <Empty title={t('jobs.none')} icon="briefcase">
            {t('jobs.noneLong')}
          </Empty>
        )
      ) : (
        <>
          <div className="tablewrap jobs-wrap">
            <table className="t jobs-t">
              <thead>
                <tr>
                  <th>{t('jobs.th.job')}</th>
                  <th>{t('jobs.th.state')}</th>
                  <th className="r">{t('jobs.th.cvs')}</th>
                  <th>{t('jobs.th.fit')}</th>
                  <th className="j-when">{t('jobs.th.confirmed')}</th>
                  <th className="r">
                    <span className="sr">{t('jobs.th.actions')}</span>
                  </th>
                </tr>
              </thead>
              <tbody className="stagger">
                {d.items.map((j) => {
                  const s = jobState(j);
                  const fresh = isNew(j.id);
                  const ref = jobRefText(j, me.client.job_ref?.label);
                  const read = j.status !== 'draft';
                  return (
                    <tr key={j.id} className={`click${fresh ? ' is-new' : ''}`} onClick={() => nav(`/jobs/${j.id}`)}>
                      <td className="j-job">
                        <Link to={`/jobs/${j.id}`} onClick={(e) => e.stopPropagation()} className="j-title">
                          {j.title}
                        </Link>
                        {fresh && <span className="badge-new">{t('jobs.newMark')}</span>}
                        <span className="j-unit">
                          {j.unit.name}
                          {ref ? `, ${ref}` : ''}
                        </span>
                      </td>
                      <td className="j-state">
                        <span className={`jstate ${s.tone}`}>{s.label}</span>
                      </td>
                      <td className="r num j-cvs">{read && j.counts.cvs ? <><span className="j-n">{j.counts.cvs}</span><span className="j-cvs-l">{tn('jobs.cvsN', j.counts.cvs)}</span></> : ''}</td>
                      <td className="j-fit">
                        {!read ? (
                          <span className="hint">{t('jobs.notScreened')}</span>
                        ) : (
                          <span className="j-fitline">
                            <MiniBar b={j.counts.by_band} />
                            {j.counts.cvs > 0 && <span className="num j-strong">{t('jobs.strongN', { n: j.counts.by_band.strong })}</span>}
                          </span>
                        )}
                      </td>
                      <td className="hint j-when">{j.confirmed ? ago(j.confirmed.at) : ''}</td>
                      <td className="r j-act" onClick={(e) => e.stopPropagation()}>
                        {j.status === 'confirmed' && (
                          <Link className="btn small" to={`/jobs/${j.id}/upload`} aria-label={`${t('jobs.upload')}: ${j.title}`} title={t('jobs.upload')}>
                            <Icon name="upload" />
                            <span className="j-act-l">{t('jobs.upload')}</span>
                          </Link>
                        )}
                        <EntryButton title={j.title} path={`/api/jobs/${j.id}`} initial={{ ...j }} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pager total={d.total} offset={offset} limit={50} onPage={setOffset} />
        </>
      )}
    </div>
  );
}

/** Five grey rows in the table's frame while the jobs load. */
function JobsSkeleton() {
  return (
    <div className="tablewrap jobs-wrap" aria-busy="true" aria-label={t('common.loading')}>
      <ul className="jobs-skel">
        {[64, 48, 72, 56, 40].map((w, i) => (
          <li key={i}>
            <span className="skel" style={{ width: `${w}%`, height: 16 }} />
            <span className="skel" style={{ width: `${w - 18}%` }} />
          </li>
        ))}
      </ul>
    </div>
  );
}
