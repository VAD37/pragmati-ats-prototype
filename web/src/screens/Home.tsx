import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import type { Home as HomeData, Job, Run } from '../api/types';
import { useMe } from '../session';
import { BAND_LABEL, Failed, Loading, Track, ago, useLoad } from '../ui/kit';
import { locale, t, tn } from '../i18n';
import { jobState } from './Jobs';
import { Logo, unitsLine } from '../ui/brand';
import { GlowGroup, Num as Count } from '../ui/motion';
import { ReadingLine } from '../ui/Progress';
import { AnswersPanel } from './share';
import { useNeeds } from './share/useNeeds';
import { Icon } from '../ui/Icon';

export function Home() {
  const me = useMe();
  const home = useLoad(() => api.home(), []);
  const jobs = useLoad(() => api.jobs({ limit: 50 }), []);
  const runs = useLoad(() => api.runs({ limit: 20 }), []);
  const needsNow = useNeeds(null);

  if (home.error) return <div className="page"><Failed error={home.error} retry={home.reload} /></div>;
  if (!home.data || !jobs.data || !runs.data || !needsNow.ready) return <div className="page"><Loading rows={6} /></div>;
  const h = home.data;
  const todo = needs(jobs.data.items, runs.data.items);
  const live = runs.data.items.filter((r) => r.status === 'running');
  const recruiter = me.user.role === 'recruiter';

  return (
    <div className="page">
      <div className="head">
        <Logo brand={me.client} name={me.client.name} size={52} />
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
                {recruiter ? <ReadingLine run={r} problems={r.job ? { to: `/jobs/${r.job.id}` } : undefined} /> : <Track run={r} small />}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Below the fold: the numbers behind the list. A recruiter sees three of them, in their own words. */}
      <GlowGroup className="ledger stagger" style={recruiter ? { gridTemplateColumns: 'repeat(3, 1fr)' } : {}}>
        <Num label={recruiter ? t('home.cvsLib') : t('home.cvsHeld')} n={h.cvs_held} to="/cvs" />
        <Num label={t('home.jobsOpen')} n={h.jobs_open} to="/jobs" />
        {!recruiter && <Num label={t('home.runsGoing')} n={h.runs_running} to="/runs" />}
        {!recruiter && <Num label={t('home.linksWaiting')} n={h.links_waiting} to="/links" later={t('home.later')} />}
        <Num label={t('home.answers')} n={h.answers_waiting} to={recruiter ? '/shortlists' : '/links'} later={t('home.later')} />
      </GlowGroup>

      <div className="homegrid">
        <DayChart days={h.cvs_by_day} />
        <FitBar b={h.bands} />
      </div>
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
    <div className="ledger-i glow">
      {to ? <Link to={to}>{body}</Link> : <span>{body}</span>}
    </div>
  );
}

type Todo = { what: string; sub: string; act: string; to: string; dupOf?: string };
function todoLine(x: Todo, i: number) {
  return (
    <li key={i} className="need">
      <Link to={x.to}>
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
    if (s.tone === 'todo') out.push({ what: j.title, sub: t('home.todo.drafted'), act: t('home.todo.check'), to: `/jobs/${j.id}`, dupOf: j.title });
    if (s.tone === 'bad') out.push({ what: j.title, sub: t('home.todo.failed'), act: t('home.todo.write'), to: `/jobs/${j.id}` });
  }
  for (const r of runs) {
    if (!['upload', 'rescreen', 'reapply'].includes(r.kind)) continue;
    if (r.kind === 'upload' && r.failed > 0) out.push({ what: tn('home.todo.notRead', r.failed, { job: r.job?.title || '' }), sub: t('home.todo.askAgain', { source: r.source?.name || t('home.todo.upload'), ago: ago(r.started_at) }), act: t('home.todo.openJob'), to: r.job ? `/jobs/${r.job.id}` : `/runs/${r.id}` });
    if (r.status === 'failed') out.push({ what: t('home.todo.stopped', { job: r.job?.title || t('home.run') }), sub: t('home.todo.finished', { done: r.stages.done, total: r.total, ago: ago(r.started_at) }), act: t('home.todo.openJob'), to: r.job ? `/jobs/${r.job.id}` : `/runs/${r.id}` });
  }
  for (const j of jobs) {
    if (j.status === 'confirmed' && j.counts.by_band.strong > 0) out.push({ what: j.title, sub: tn('home.todo.strong', j.counts.by_band.strong, { cvs: tn('home.cvsN', j.counts.cvs) }), act: t('home.todo.review'), to: `/jobs/${j.id}` });
  }
  return out.slice(0, 6);
}

function DayChart({ days }: { days: HomeData['cvs_by_day'] }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...days.map((d) => d.count));
  const total = days.reduce((s, d) => s + d.count, 0);
  const W = 100 / days.length;
  const label = (iso: string) => new Date(iso).toLocaleDateString(locale(), { day: 'numeric', month: 'short' });
  return (
    <section className="panel panel-pad">
      <div className="row" style={{ marginBottom: 8 }}>
        <h2 className="grow">{t('home.chart.h')}</h2>
        <span className="muted num">{tn('home.cvsN', total)}</span>
      </div>
      <div className="daychart" role="img" aria-label={days.map((d) => `${label(d.day)}: ${d.count}`).join(', ')} onMouseLeave={() => setHover(null)}>
        <span className="gl" style={{ bottom: '100%' }}>
          <span>{max}</span>
        </span>
        <span className="gl" style={{ bottom: '50%' }}>
          <span>{Math.round(max / 2)}</span>
        </span>
        {days.map((d, i) => (
          <div key={d.day} className="col" style={{ width: `${W}%` }} onMouseEnter={() => setHover(i)}>
            {d.count > 0 && <i style={{ height: `${(d.count / max) * 100}%` }} className={hover === i ? 'on' : ''} />}
            {hover === i && (
              <span className="tip" style={{ bottom: `${(d.count / max) * 100}%` }}>
                {label(d.day)}: {tn('home.cvsN', d.count)}
              </span>
            )}
          </div>
        ))}
      </div>
      <div className="row hint" style={{ justifyContent: 'space-between', marginTop: 4 }}>
        <span>{label(days[0].day)}</span>
        <span>{t('home.chart.today')}</span>
      </div>
    </section>
  );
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
    <section className="panel panel-pad">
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
    </section>
  );
}
