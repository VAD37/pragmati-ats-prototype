import { Link } from 'react-router-dom';
import { api } from '../api/client';
import type { Home as HomeData, Job, Run } from '../api/types';
import { useMe } from '../session';
import { BAND_LABEL, Failed, Loading, Track, ago, useLoad } from '../ui/kit';
import { t, tn } from '../i18n';
import { jobState } from './Jobs';
import { unitsLine } from '../ui/brand';
import { Num as Count } from '../ui/motion';
import { ReadingLine } from '../ui/Progress';
import { AnswersPanel } from './share';
import { useNeeds } from './share/useNeeds';
import { Icon, type IconName } from '../ui/Icon';

export function Home() {
  const me = useMe();
  const home = useLoad(() => api.home(), []);
  const jobs = useLoad(() => api.jobs({ limit: 50 }), []);
  const runs = useLoad(() => api.runs({ limit: 20 }), []);
  const needsNow = useNeeds(null);

  const failed = [home, jobs, runs].find((load) => load.error);
  if (failed?.error) return <div className="page"><Failed error={failed.error} retry={failed.reload} /></div>;
  if (!home.data || !jobs.data || !runs.data || !needsNow.ready) return <div className="page"><Loading rows={6} /></div>;
  const h = home.data;
  const todo = needs(jobs.data.items, runs.data.items);
  const live = runs.data.items.filter((r) => r.status === 'running');
  const recruiter = me.user.role === 'recruiter';

  return (
    <div className="page">
      <div className="head">
        <div className="grow">
          <h1>{me.client.name}</h1>
          <p className="muted">{unitsLine(me.units)}</p>
        </div>
        <Link className="btn primary" to="/jobs/new">
          <Icon name="plus" />
          {t('home.newJob')}
        </Link>
      </div>

      <AnswersPanel items={needsNow.items} extra={todo.map((x, i) => ({ key: `t${i}`, dupOf: x.dupOf, node: todoLine(x, i) }))} />

      {live.length > 0 && (
        <section className="panel" aria-label={t('home.running')} style={{ marginBottom: 16 }}>
          <h2 className="panel-title">{t('home.running')}</h2>
          <ul className="todo">
            {live.slice(0, 3).map((r) => (
              <li key={r.id} style={{ padding: '6px 16px 10px' }}>
                <div className="row" style={{ marginBottom: 6 }}>
                  <Link to={r.job ? `/jobs/${r.job.id}` : '/jobs'} className="clip grow">
                    <b>{r.job?.title || t('home.run')}</b>
                  </Link>
                  <span className="hint nowrap">
                    {r.source ? t('home.startedAgo', { source: r.source.name, ago: ago(r.started_at) }) : t('home.startedAgoNoSource', { ago: ago(r.started_at) })}
                  </span>
                </div>
                {recruiter ? <ReadingLine run={r} problems={{ to: `/runs/${r.id}?view=unread` }} /> : <Track run={r} small />}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Below the list: the numbers behind it, in one quiet strip. A recruiter sees three of them, in their own words. */}
      <section className="homestats" aria-label={t('home.fit.h')}>
        <div className="ledger" style={recruiter ? { gridTemplateColumns: 'repeat(3, auto)' } : {}}>
          <Num label={recruiter ? t('home.cvsLib') : t('home.cvsHeld')} n={h.cvs_held} to="/cvs" />
          <Num label={t('home.jobsOpen')} n={h.jobs_open} to="/jobs" />
          {!recruiter && <Num label={t('home.runsGoing')} n={h.runs_running} to="/runs" />}
          {!recruiter && <Num label={t('home.linksWaiting')} n={h.links_waiting} to="/links" later={t('home.later')} />}
          <Num label={t('home.answers')} n={h.answers_waiting} to={recruiter ? '/shortlists' : '/links'} later={t('home.later')} />
        </div>
        <FitBar b={h.bands} />
      </section>
    </div>
  );
}

function Num({ label, n, to, later }: { label: string; n: number | null; to?: string; later?: string }) {
  const body = (
    <>
      <span className={`n num${n === null ? ' off' : ''}`}>{n === null ? '–' : <Count value={n} />}</span>
      <span className="l">{label}</span>
      {later && n === null && <span className="hint">{later}</span>}
    </>
  );
  return (
    <div className="ledger-i">
      {to ? <Link to={to}>{body}</Link> : <span>{body}</span>}
    </div>
  );
}

type Todo = { what: string; sub: string; act: string; to: string; dupOf?: string; ico?: IconName };
function todoLine(x: Todo, i: number) {
  return (
    <li key={i} className="need">
      <Link to={x.to}>
        <span className="need-ico" aria-hidden="true">
          <Icon name={x.ico || 'briefcase'} />
        </span>
        <span className="grow">
          <b className="clip" style={{ display: 'block' }}>
            {x.what}
          </b>
          <span className="hint clip" style={{ display: 'block' }}>
            {x.sub}
          </span>
        </span>
        <span className="btn small">{x.act}</span>
      </Link>
    </li>
  );
}
function needs(jobs: Job[], runs: Run[]): Todo[] {
  const out: Todo[] = [];
  for (const j of jobs) {
    if (j.status !== 'draft') continue;
    const s = jobState(j);
    if (s.tone === 'todo') out.push({ what: j.title, sub: t('home.todo.drafted'), act: t('home.todo.check'), to: `/jobs/${j.id}`, dupOf: j.title, ico: 'criteria' });
    if (s.tone === 'bad') out.push({ what: j.title, sub: t('home.todo.failed'), act: t('home.todo.write'), to: `/jobs/${j.id}` });
  }
  for (const r of runs) {
    if (!['upload', 'rescreen', 'reapply'].includes(r.kind)) continue;
    const needsReview = r.needs_file_review ?? r.failed;
    if (r.kind === 'upload' && needsReview > 0) out.push({ what: tn('home.todo.notRead', needsReview, { job: r.job?.title || '' }), sub: t('home.todo.askAgain', { source: r.source?.name || t('home.todo.upload'), ago: ago(r.started_at) }), act: t('read.seeWhich'), to: `/runs/${r.id}?view=unread` });
    else if (r.status === 'failed') out.push({ what: t('home.todo.stopped', { job: r.job?.title || t('home.run') }), sub: t('home.todo.finished', { done: r.stages.done, total: r.total, ago: ago(r.started_at) }), act: t('home.todo.openJob'), to: r.job ? `/jobs/${r.job.id}` : `/runs/${r.id}` });
  }
  for (const j of jobs) {
    if (j.status === 'confirmed' && j.counts.by_band.strong > 0) out.push({ what: j.title, sub: tn('home.todo.strong', j.counts.by_band.strong, { cvs: tn('home.cvsN', j.counts.cvs) }), act: t('home.todo.review'), to: `/jobs/${j.id}`, ico: 'star' });
  }
  return out.slice(0, 6);
}

function FitBar({ b }: { b: HomeData['bands'] }) {
  const total = b.strong + b.good + b.partial + b.low;
  const parts = [
    { k: 'strong', label: t('home.fit.short.strong'), full: BAND_LABEL.strong, n: b.strong },
    { k: 'good', label: t('home.fit.short.good'), full: BAND_LABEL.good, n: b.good },
    { k: 'partial', label: t('home.fit.short.partial'), full: BAND_LABEL.partial, n: b.partial },
    { k: 'low', label: t('home.fit.short.low'), full: BAND_LABEL.low, n: b.low },
  ];
  return (
    <div className="homefit">
      <div className="row" style={{ marginBottom: 8 }}>
        <h2 className="grow">{t('home.fit.h')}</h2>
        <span className="muted num">{tn('home.fit.screened', total)}</span>
      </div>
      {total === 0 ? (
        <p className="muted">{t('home.fit.none')}</p>
      ) : (
        <>
          <div className="fitbar" role="img" aria-label={parts.map((p) => `${p.label} ${p.n}`).join(', ')}>
            {parts.map((p) => (p.n ? <i key={p.k} className={p.k} style={{ width: `${(p.n / total) * 100}%` }} title={`${p.full}: ${p.n}`} /> : null))}
          </div>
          <div className="legend">
            {parts.map((p) => (
              <span key={p.k}>
                <i className={p.k} /> {p.full} <b className="num">{p.n}</b>
              </span>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
