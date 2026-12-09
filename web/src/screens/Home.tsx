import { Link } from 'react-router-dom';
import { api } from '../api/client';
import type { Home as HomeData, Job, Run } from '../api/types';
import { share, type LinkRow } from '../api/share';
import { stateName } from './share/words';
import { useMe } from '../session';
import { BAND_LABEL, Failed, Loading, MiniBar, Track, ago, useLoad } from '../ui/kit';
import { locale, t, tn } from '../i18n';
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
  // Sent shortlists; a failure here leaves the rest of the page standing.
  const links = useLoad(() => share.links().catch(() => ({ items: [] as LinkRow[] })), []);
  const needsNow = useNeeds(null);

  if (home.error) return <div className="page"><Failed error={home.error} retry={home.reload} /></div>;
  if (!home.data || !jobs.data || !runs.data || !links.data || !needsNow.ready) return <div className="page"><Loading rows={6} /></div>;
  const h = home.data;
  const todo = needs(jobs.data.items, runs.data.items);
  const live = runs.data.items.filter((r) => r.status === 'running');
  const recruiter = me.user.role === 'recruiter';
  const open = jobs.data.items.filter((j) => j.status !== 'closed');
  const out = (links.data?.items ?? []).filter((l) => l.state === 'waiting' || l.state === 'answered').sort((x, y) => y.sent_at.localeCompare(x.sent_at));
  const today = new Date().toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <div className="page home">
      <div className="head">
        <div className="grow">
          <h1>{t('home.h1')}</h1>
          <p className="muted">
            {today} · {unitsLine(me.units)}
          </p>
        </div>
        <Link className="btn primary" to="/jobs/new">
          <Icon name="plus" />
          {t('home.newJob')}
        </Link>
      </div>

      <div className="home-grid">
        <div className="home-col-a">
          <div className="home-needs">
            <AnswersPanel items={needsNow.items} extra={todo.map((x, i) => ({ key: `t${i}`, dupOf: x.dupOf, node: todoLine(x, i) }))} />
          </div>
          <section className="panel home-jobs" aria-labelledby="home-jobs-h">
            <div className="panel-head">
              <h2 id="home-jobs-h">
                {t('home.jobs.h')} <span className="num muted">{open.length}</span>
              </h2>
              <Link to="/jobs" className="panel-link">
                {t('home.jobs.all')}
                <Icon name="chevron-right" />
              </Link>
            </div>
            {open.length === 0 ? (
              <p className="muted panel-empty">{t('home.jobs.none')}</p>
            ) : (
              <ul className="home-joblist">
                {open.slice(0, 8).map((j) => (
                  <li key={j.id}>
                    <Link to={`/jobs/${j.id}`}>
                      <span className="hj-main">
                        <b>{j.title}</b>
                        <span className="hint">
                          {j.unit.name} · {jobState(j).label}
                        </span>
                      </span>
                      <span className="hj-fit">
                        <MiniBar b={j.counts.by_band} />
                      </span>
                      <span className="hj-n">
                        <b className="num">{j.counts.cvs}</b>
                        <span className="hint">{t('home.jobs.cvs')}</span>
                      </span>
                      <span className="hj-n">
                        <b className="num">{j.counts.shortlisted}</b>
                        <span className="hint">{t('home.jobs.sl')}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="home-col-b">
          {live.length > 0 && (
            <section className="panel home-live" aria-labelledby="home-live-h">
              <div className="panel-head">
                <h2 id="home-live-h">
                  {t('home.running')} <span className="num muted">{live.length}</span>
                </h2>
              </div>
              <ul className="todo">
                {live.slice(0, 3).map((r) => (
                  <li key={r.id}>
                    <div className="row">
                      <Link to={r.job ? `/jobs/${r.job.id}` : '/jobs'} className="grow">
                        <b>{r.job?.title || t('home.run')}</b>
                      </Link>
                      <span className="hint nowrap">{ago(r.started_at)}</span>
                    </div>
                    {recruiter ? <ReadingLine run={r} problems={r.job ? { to: `/jobs/${r.job.id}` } : undefined} /> : <Track run={r} small />}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="panel home-sent" aria-labelledby="home-sent-h">
            <div className="panel-head">
              <h2 id="home-sent-h">
                {t('home.sent.h')} <span className="num muted">{out.length}</span>
              </h2>
              <Link to="/shortlists" className="panel-link">
                {t('home.jobs.all')}
                <Icon name="chevron-right" />
              </Link>
            </div>
            {out.length === 0 ? (
              <p className="muted panel-empty">{t('home.sent.none')}</p>
            ) : (
              <ul className="home-sentlist">
                {out.slice(0, 5).map((l) => (
                  <li key={l.id}>
                    <Link to={`/links/${l.id}`}>
                      <span className="hs-main">
                        <b>{l.reviewer.label.split(',')[0]}</b>
                        <span className="hint">{l.job.title}</span>
                      </span>
                      <span className="hs-state">
                        <b className="num">
                          {l.decided}/{l.total}
                        </b>
                        <span className={`chip lk-${l.state}`}>{stateName(l.state)}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="panel home-nums" aria-label={t('home.fit.h')}>
            <div className="ledger">
              <Num label={recruiter ? t('home.cvsLib') : t('home.cvsHeld')} n={h.cvs_held} to="/cvs" />
              <Num label={t('home.jobsOpen')} n={h.jobs_open} to="/jobs" />
              {!recruiter && <Num label={t('home.runsGoing')} n={h.runs_running} to="/runs" />}
              {!recruiter && <Num label={t('home.linksWaiting')} n={h.links_waiting} to="/links" later={t('home.later')} />}
              <Num label={t('home.answers')} n={h.answers_waiting} to={recruiter ? '/shortlists' : '/links'} later={t('home.later')} />
            </div>
            <FitBar b={h.bands} />
          </section>
        </div>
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
          <b className="need-what">{x.what}</b>
          <span className="hint need-sub">{x.sub}</span>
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
    if (r.kind === 'upload' && r.failed > 0) out.push({ what: tn('home.todo.notRead', r.failed, { job: r.job?.title || '' }), sub: t('home.todo.askAgain', { source: r.source?.name || t('home.todo.upload'), ago: ago(r.started_at) }), act: t('home.todo.openJob'), to: r.job ? `/jobs/${r.job.id}` : `/runs/${r.id}` });
    if (r.status === 'failed') out.push({ what: t('home.todo.stopped', { job: r.job?.title || t('home.run') }), sub: t('home.todo.finished', { done: r.stages.done, total: r.total, ago: ago(r.started_at) }), act: t('home.todo.openJob'), to: r.job ? `/jobs/${r.job.id}` : `/runs/${r.id}` });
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
      <div className="row homefit-head">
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
