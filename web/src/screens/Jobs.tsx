import { jobRefText } from '../ui/brand';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import type { Job } from '../api/types';
import { Empty, MiniBar, Pager, Show, ago, useLoad } from '../ui/kit';
import { isNew } from './job/steps';
import { EntryButton } from '../ui/Entry';
import { useMe } from '../session';
import { t } from '../i18n';
import type { Key } from '../i18n';
import { Icon } from '../ui/Icon';

export function jobState(j: Job): { label: string; tone: 'todo' | 'wait' | 'open' | 'closed' | 'bad' } {
  if (j.status === 'closed') return { label: t('jobs.state.closed'), tone: 'closed' };
  if (j.status === 'confirmed') return { label: t('jobs.state.open'), tone: 'open' };
  if (j.criteria_state === 'drafting') return { label: t('jobs.state.drafting'), tone: 'wait' };
  if (j.criteria_state === 'failed') return { label: t('jobs.state.failed'), tone: 'bad' };
  if (j.criteria_state === 'none') return { label: t('posting.draft'), tone: 'todo' };
  return { label: t('jobs.state.check'), tone: 'todo' };
}

const FILTERS: { key: string; label: Key; status: string }[] = [
  { key: 'open', label: 'jobs.f.open', status: 'confirmed' },
  { key: 'draft', label: 'jobs.f.draft', status: 'draft' },
  { key: 'closed', label: 'jobs.f.closed', status: 'closed' },
  { key: 'all', label: 'jobs.f.all', status: '' },
];

export function Jobs() {
  const me = useMe();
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
          <h1>{t('nav.jobs')}</h1>
        </div>
        <Link className="btn primary" to="/jobs/new">
          <Icon name="plus" />
          {t('jobs.new')}
        </Link>
      </div>
      <div className="row" style={{ marginBottom: 12 }}>
        <div className="seg" role="group" aria-label={t('jobs.show')}>
          {FILTERS.map((x) => (
            <button key={x.key} aria-pressed={f === x.key} onClick={() => (setF(x.key), setOffset(0))}>
              {t(x.label)}
            </button>
          ))}
        </div>
        <input className="input" style={{ width: 260, marginLeft: 'auto' }} type="search" placeholder={t('jobs.search')} aria-label={t('jobs.search')} value={q} onChange={(e) => (setQ(e.target.value), setOffset(0))} />
      </div>
      <Show
        load={jobs}
        empty={(d) =>
          d.items.length ? null : q ? (
            <Empty title={t('jobs.noMatch')}>{t('jobs.noMatchLong')}</Empty>
          ) : (
            <Empty title={t('jobs.none')} action={<Link className="btn primary" to="/jobs/new"><Icon name="plus" />{t('jobs.new')}</Link>}>
              {t('jobs.noneLong')}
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
                    <th>{t('jobs.th.job')}</th>
                    <th>{t('jobs.th.state')}</th>
                    <th className="r">{t('jobs.th.cvs')}</th>
                    <th>{t('jobs.th.fit')}</th>
                    <th className="r">{t('jobs.th.strong')}</th>
                    <th>{t('jobs.th.confirmed')}</th>
                    <th className="r">
                      <span className="sr">{t('jobs.th.actions')}</span>
                    </th>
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
                              {fresh && <span className="badge-new">{t('jobs.newMark')}</span>}
                            </b>
                          </Link>
                          <span className="hint clip" style={{ display: 'block' }}>
                            {j.unit.name}
                            {jobRefText(j, me.client.job_ref?.label) ? `, ${jobRefText(j, me.client.job_ref?.label)}` : ''}
                          </span>
                        </td>
                        <td>
                          <span className={`jstate ${s.tone}`}>{s.label}</span>
                        </td>
                        <td className="r num">{j.counts.cvs || ''}</td>
                        <td>{j.status === 'draft' ? <span className="hint">{t('jobs.notScreened')}</span> : <MiniBar b={j.counts.by_band} />}</td>
                        <td className="r num">{j.status === 'draft' ? '' : j.counts.by_band.strong}</td>
                        <td className="hint nowrap">{j.confirmed ? ago(j.confirmed.at) : ''}</td>
                        <td className="r actions" onClick={(e) => e.stopPropagation()}>
                          {/* DONE 89: the two common actions are on the row, one click each */}
                          {j.status === 'draft' && (
                            <Link className="btn small" to={`/jobs/${j.id}`}>
                              {t(j.criteria_state === 'drafting' ? 'posting.viewDraft' : j.criteria_state === 'drafted' ? 'crit.confirm' : 'posting.reviewCriteria')}
                            </Link>
                          )}
                          {j.status === 'confirmed' && (
                            <Link className="btn small" to={`/jobs/${j.id}/upload`} aria-label={`${t('jobs.upload')}: ${j.title}`}>
                              {t('jobs.upload')}
                            </Link>
                          )}{' '}
                          {j.status !== 'draft' && (
                            <Link className="btn small ghost" to={`/jobs/${j.id}`} aria-label={`${t('jobs.openList')}: ${j.title}`}>
                              {t('jobs.openList')}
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
      </Show>
    </div>
  );
}
