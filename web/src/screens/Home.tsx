import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import type { Home as HomeData, Job, Run } from '../api/types';
import { useMe } from '../session';
import { Failed, Loading, Track, ago, plural, useLoad } from '../ui/kit';
import { jobState } from './Jobs';
import { Logo, unitsLine } from '../ui/brand';
import { GlowGroup, Num as Count } from '../ui/motion';
import { AnswersPanel } from './share';

export function Home() {
  const me = useMe();
  const home = useLoad(() => api.home(), []);
  const jobs = useLoad(() => api.jobs({ limit: 50 }), []);
  const runs = useLoad(() => api.runs({ limit: 20 }), []);

  if (home.error) return <div className="page"><Failed error={home.error} retry={home.reload} /></div>;
  if (!home.data || !jobs.data || !runs.data) return <div className="page"><Loading rows={6} /></div>;
  const h = home.data;
  const todo = needs(jobs.data.items, runs.data.items);
  const live = runs.data.items.filter((r) => r.status === 'running');

  return (
    <div className="page">
      <div className="head">
        <Logo brand={me.client} name={me.client.name} size={52} />
        <div className="grow">
          <h1>{me.client.name}</h1>
          <p className="muted">{unitsLine(me.units)}</p>
        </div>
        <Link className="btn primary" to="/jobs/new">
          New job
        </Link>
      </div>

      <GlowGroup className="ledger stagger" style={{}}>
        <Num label="CVs held" n={h.cvs_held} to="/cvs" />
        <Num label="Jobs open" n={h.jobs_open} to="/jobs" />
        <Num label="Runs in progress" n={h.runs_running} to="/runs" />
        <Num label="Links waiting" n={h.links_waiting} to="/links" later="Comes with sharing" />
        <Num label="Answers for you" n={h.answers_waiting} to="/links" later="Comes with sharing" />
      </GlowGroup>

      <AnswersPanel />

      <div className="homegrid">
        <section className="panel">
          <h2 className="panel-title">Needs you</h2>
          {todo.length === 0 ? (
            <p className="muted" style={{ padding: '0 16px 16px' }}>
              Nothing waits for you. New CVs show on their job when they are screened.
            </p>
          ) : (
            <ul className="todo stagger">
              {todo.map((t, i) => (
                <li key={i}>
                  <Link to={t.to}>
                    <span className="grow">
                      <b className="clip" style={{ display: 'block' }}>
                        {t.what}
                      </b>
                      <span className="hint clip" style={{ display: 'block' }}>
                        {t.sub}
                      </span>
                    </span>
                    <span className="btn small">{t.act}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {live.length > 0 && (
            <>
              <h2 className="panel-title" style={{ paddingTop: 4 }}>
                Running now
              </h2>
              <ul className="todo">
                {live.slice(0, 3).map((r) => (
                  <li key={r.id} style={{ padding: '6px 16px 10px' }}>
                    <div className="row" style={{ marginBottom: 6 }}>
                      <Link to={`/runs/${r.id}`} className="clip grow">
                        <b>{r.job?.title || 'Run'}</b>
                      </Link>
                      <span className="hint nowrap">
                        {r.source?.name}, started {ago(r.started_at)}
                      </span>
                    </div>
                    <Track run={r} small />
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
        <div className="stack" style={{ minWidth: 0 }}>
          <DayChart days={h.cvs_by_day} />
          <FitBar b={h.bands} />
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
    <div className="ledger-i glow">
      {to ? <Link to={to}>{body}</Link> : <span>{body}</span>}
    </div>
  );
}

type Todo = { what: string; sub: string; act: string; to: string };
function needs(jobs: Job[], runs: Run[]): Todo[] {
  const out: Todo[] = [];
  for (const j of jobs) {
    if (j.status !== 'draft') continue;
    const s = jobState(j);
    if (s.tone === 'todo') out.push({ what: j.title, sub: 'Criteria drafted by the AI. Nothing is screened until you confirm.', act: 'Check criteria', to: `/jobs/${j.id}` });
    if (s.tone === 'bad') out.push({ what: j.title, sub: 'The AI could not draft criteria. Write them by hand.', act: 'Write criteria', to: `/jobs/${j.id}` });
  }
  for (const r of runs) {
    if (!['upload', 'rescreen', 'reapply'].includes(r.kind)) continue;
    if (r.kind === 'upload' && r.failed > 0) out.push({ what: `${plural(r.failed, 'file')} not read: ${r.job?.title || ''}`, sub: `${r.source?.name || 'Upload'}, ${ago(r.started_at)}. Ask for these files again.`, act: 'See files', to: `/runs/${r.id}` });
    if (r.status === 'failed') out.push({ what: `A run stopped: ${r.job?.title || 'run'}`, sub: `${r.stages.done} of ${r.total} finished, ${ago(r.started_at)}.`, act: 'Open', to: `/runs/${r.id}` });
  }
  for (const j of jobs) {
    if (j.status === 'confirmed' && j.counts.by_band.strong > 0) out.push({ what: j.title, sub: `${plural(j.counts.by_band.strong, 'strong fit')} of ${plural(j.counts.cvs, 'CV')}.`, act: 'Review', to: `/jobs/${j.id}` });
  }
  return out.slice(0, 6);
}

function DayChart({ days }: { days: HomeData['cvs_by_day'] }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...days.map((d) => d.count));
  const total = days.reduce((s, d) => s + d.count, 0);
  const W = 100 / days.length;
  const label = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  return (
    <section className="panel panel-pad">
      <div className="row" style={{ marginBottom: 8 }}>
        <h2 className="grow">CVs received, last 14 days</h2>
        <span className="muted num">{plural(total, 'CV')}</span>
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
                {label(d.day)}: {plural(d.count, 'CV')}
              </span>
            )}
          </div>
        ))}
      </div>
      <div className="row hint" style={{ justifyContent: 'space-between', marginTop: 4 }}>
        <span>{label(days[0].day)}</span>
        <span>Today</span>
      </div>
    </section>
  );
}

function FitBar({ b }: { b: HomeData['bands'] }) {
  const t = b.strong + b.good + b.partial + b.low;
  const parts = [
    { k: 'strong', label: 'Strong', n: b.strong },
    { k: 'good', label: 'Good', n: b.good },
    { k: 'partial', label: 'Partial', n: b.partial },
    { k: 'low', label: 'Low', n: b.low },
  ];
  return (
    <section className="panel panel-pad">
      <div className="row" style={{ marginBottom: 8 }}>
        <h2 className="grow">Fit across your jobs</h2>
        <span className="muted num">{plural(t, 'CV')} screened</span>
      </div>
      {t === 0 ? (
        <p className="muted">No CV screened yet.</p>
      ) : (
        <>
          <div className="fitbar" role="img" aria-label={parts.map((p) => `${p.label} ${p.n}`).join(', ')}>
            {parts.map((p) => (p.n ? <i key={p.k} className={p.k} style={{ width: `${(p.n / t) * 100}%` }} title={`${p.label} fit: ${p.n}`} /> : null))}
          </div>
          <div className="legend">
            {parts.map((p) => (
              <span key={p.k}>
                <i className={p.k} /> {p.label} fit <b className="num">{p.n}</b>
              </span>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
