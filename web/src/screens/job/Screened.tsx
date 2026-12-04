import { jobRef } from '../../ui/brand';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, HttpError } from '../../api/client';
import type { AppQuery, ApplicationRow, Band, Criterion, Job } from '../../api/types';
import { BAND_HINT, BandChip, DECISION_LABEL, Empty, Failed, Loading, Mark, Pager, Track, ago, plural, toast, useLoad, usePoll, usdSmall } from '../../ui/kit';
import { QuickLookPanel } from './QuickLook';
import { useCvActions } from './actions';
import { JobSteps } from './steps';
import { Num, stagger, useChanged } from '../../ui/motion';

const LIMIT = 50;
const BANDS: Band[] = ['strong', 'good', 'partial', 'low'];

export function Screened({ job }: { job: Job }) {
  const [f, setF] = useState<AppQuery>({ sort: 'best_first' });
  const [offset, setOffset] = useState(0);
  const [touched, setTouched] = useState(false);
  const [sel, setSel] = useState<string | null>(null);
  const [rows, setRows] = useState<ApplicationRow[] | null>(null);
  const [meta, setMeta] = useState<{ total: number; bands: Record<Band, number>; ai: { calls_added: number; cost_added_usd: number } } | null>(null);
  const [error, setError] = useState<HttpError | null>(null);
  const [n, setN] = useState(0);
  const sources = useLoad(() => api.sources(), []);
  const tags = useLoad(() => api.tags().catch(() => ({ items: [], total: 0 })), []);
  const running = useLoad(() => api.runs({ job_id: job.id, status: 'running', limit: 5 }), [job.id, n]);
  const liveRun = running.data?.items[0];

  // Ask for the running run every 5 seconds while it runs; stops when it ends or the tab is hidden.
  const lastDone = useRef<number>(-1);
  usePoll(!!liveRun, 5000, () => api.runs({ job_id: job.id, status: 'running', limit: 5 }).then(running.set, () => {}));
  useEffect(() => {
    if (!liveRun) return;
    if (lastDone.current !== -1 && liveRun.stages.done !== lastDone.current) setN((x) => x + 1);
    lastDone.current = liveRun.stages.done;
  }, [liveRun]);

  useEffect(() => {
    let live = true;
    setError(null);
    api.applications(job.id, { ...f, limit: LIMIT, offset, track: touched ? 'filter' : undefined }).then(
      (d) => {
        if (!live) return;
        setRows(d.items);
        setMeta({ total: d.total, bands: { ...d.bands }, ai: d.ai });
      },
      (e) => live && setError(e),
    );
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [job.id, f, offset, n]);

  const set = (p: Partial<AppQuery>) => {
    setTouched(true);
    setOffset(0);
    setF((x) => ({ ...x, ...p }));
  };
  const crit = useMemo(() => new Map(job.criteria.map((c) => [c.id!, c])), [job.criteria]);
  const saved = (r: ApplicationRow) => setRows((rs) => rs && rs.map((x) => (x.id === r.id ? r : x)));
  const actions = useCvActions(saved, (r) => setSel(r.id));
  const selected = rows?.find((r) => r.id === sel) || null;
  const totalCvs = meta ? BANDS.reduce((s, b) => s + meta.bands[b], 0) : 0;
  const filtered = !!(f.band || f.decision || f.source_id || f.tag || f.q);

  const rescreen = async () => {
    try {
      const r = await api.rescreen(job.id);
      toast(`Screened again: ${plural(r.ai_calls, 'new AI call')}, ${usdSmall(r.cost_usd)} added.`);
      setN((x) => x + 1);
    } catch (e) {
      toast((e as Error).message);
    }
  };

  return (
    <div className="page wide">
      <div className="head" style={{ marginBottom: 10 }}>
        <div className="grow">
          <Link className="crumb" to="/jobs">
            Jobs
          </Link>
          <h1 className="clip">{job.title}</h1>
          <p className="muted clip">
            {job.unit.name}
            {jobRef(job) ? `, position ${jobRef(job)}` : ''}
            {job.counts.by_source.length > 0 && <>. From {job.counts.by_source.map((s) => `${s.name} ${s.count}`).join(', ')}</>}
          </p>
        </div>
        {job.status === 'confirmed' && (
          <Link className={`btn${totalCvs ? '' : ' primary'}`} to={`/jobs/${job.id}/upload`}>
            Upload CVs
          </Link>
        )}
      </div>

      {liveRun && (
        <div className="liverun">
          <div className="row" style={{ marginBottom: 6 }}>
            <span className="dot running" />
            <b>
              New CVs from {liveRun.source?.name || 'an upload'}: {liveRun.stages.done} of {liveRun.total - liveRun.failed} done
            </b>
            <span className="hint">Started {ago(liveRun.started_at)}. New results join the list as they finish.</span>
            <Link to={`/runs/${liveRun.id}`} style={{ marginLeft: 'auto' }} className="nowrap">
              See the run
            </Link>
          </div>
          <Track run={liveRun} small />
        </div>
      )}

      {error ? (
        <Failed error={error} retry={() => setN((x) => x + 1)} />
      ) : !rows || !meta ? (
        <Loading rows={8} />
      ) : totalCvs === 0 && !liveRun ? (
        <>
          <JobSteps now={2} />
          <div className="nextline" role="status">
            <span>
              <b>Next: upload CVs.</b> Each CV is read, its identity hidden, then screened against the {plural(job.criteria.length, 'criterion', 'criteria')} you confirmed.
            </span>
          </div>
          <Empty title="No CVs on this job yet." action={<Link className="btn primary" to={`/jobs/${job.id}/upload`}>Upload CVs</Link>}>
            Upload CV files or a ZIP, from one source at a time.
          </Empty>
        </>
      ) : (
        <>
          <div className="row" style={{ marginBottom: 8, alignItems: 'stretch' }}>
            <div className="bandbar" role="group" aria-label="Show fit">
              <button className="all" aria-pressed={!f.band} onClick={() => set({ band: undefined })}>
                <span className="n"><Num value={totalCvs} /></span>
                <span className="l">All CVs</span>
              </button>
              {BANDS.map((b) => (
                <button key={b} className={b} aria-pressed={f.band === b} title={BAND_HINT[b]} onClick={() => set({ band: f.band === b ? undefined : b })}>
                  <span className="n"><Num value={meta.bands[b]} /></span>
                  <span className="l">{b === 'strong' ? 'Strong fit' : b === 'good' ? 'Good fit' : b === 'partial' ? 'Partial fit' : 'Low fit'}</span>
                </button>
              ))}
            </div>
            <div className="aicost" title="Filters and repeat runs use stored results, so they make no AI calls.">
              <span className="l">AI cost added</span>
              <span className="n num">{usdSmall(meta.ai.cost_added_usd)}</span>
            </div>
            <button className="btn small ghost" style={{ alignSelf: 'center' }} onClick={rescreen}>
              Screen again
            </button>
          </div>
          <div className="filters row wrap" role="group" aria-label="Filters">
            <select className="input" aria-label="Decision" value={f.decision || ''} onChange={(e) => set({ decision: e.target.value || undefined })}>
              <option value="">Any decision</option>
              <option value="none">No decision yet</option>
              <option value="hold">On hold</option>
              <option value="reject">Rejected</option>
            </select>
            <select className="input" aria-label="Source" value={f.source_id || ''} onChange={(e) => set({ source_id: e.target.value || undefined })}>
              <option value="">Any source</option>
              {(sources.data?.items || []).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <select className="input" aria-label="Tag" value={f.tag || ''} onChange={(e) => set({ tag: e.target.value || undefined })}>
              <option value="">Any tag</option>
              {(tags.data?.items || []).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <SearchBox value={f.q || ''} onChange={(q) => set({ q: q || undefined })} />
            <div className="seg" role="group" aria-label="Order" style={{ marginLeft: 'auto' }}>
              <button aria-pressed={f.sort === 'best_first'} onClick={() => set({ sort: 'best_first' })}>
                Best fit first
              </button>
              <button aria-pressed={f.sort === 'missing_first'} onClick={() => set({ sort: 'missing_first' })}>
                Missing must-haves first
              </button>
            </div>
          </div>

          <div className="split">
            <div className="split-list">
              {rows.length === 0 ? (
                <Empty title="No CVs match these filters.">
                  <button className="linkbtn" onClick={() => set({ band: undefined, decision: undefined, source_id: undefined, tag: undefined, q: undefined })}>
                    Clear the filters
                  </button>
                </Empty>
              ) : (
                <ul className="cvlist stagger" aria-label="Screened CVs">
                  {rows.map((r, i) => (
                    <CvRow
                      key={r.id}
                      i={i}
                      r={r}
                      crit={crit}
                      on={r.id === sel}
                      onOpen={() => setSel(r.id)}
                      onMenu={(x, y) => actions.open(r, x, y)}
                    />
                  ))}
                </ul>
              )}
              <Pager total={meta.total} offset={offset} limit={LIMIT} onPage={setOffset} />
              {!filtered && f.sort === 'best_first' && rows.length > 0 && <p className="hint" style={{ padding: '4px 2px' }}>Inside each fit: more nice-to-haves met first, then more years.</p>}
            </div>
            <aside className="split-side" aria-label="Quick look">
              {selected ? (
                <QuickLookPanel row={selected} job={job} crit={crit} onMenu={(x, y) => actions.open(selected, x, y)} onClose={() => setSel(null)} />
              ) : (
                <JobAsks criteria={job.criteria} />
              )}
            </aside>
          </div>
        </>
      )}
      {actions.element}
    </div>
  );
}

function SearchBox({ value, onChange }: { value: string; onChange: (s: string) => void }) {
  const [v, setV] = useState(value);
  useEffect(() => setV(value), [value]);
  useEffect(() => {
    if (v === value) return;
    const t = setTimeout(() => onChange(v), 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v]);
  return <input className="input" type="search" style={{ width: 200 }} placeholder="Name or title" aria-label="Search name or title" value={v} onChange={(e) => setV(e.target.value)} />;
}

export function summary(r: ApplicationRow, crit: Map<string, Criterion>) {
  const name = (id: string) => crit.get(id)?.text || '';
  const must = r.results.filter((x) => crit.get(x.criterion_id)?.must);
  const nice = r.results.filter((x) => !crit.get(x.criterion_id)?.must);
  const missing = must.filter((x) => x.result === 'not_found').map((x) => name(x.criterion_id));
  const partly = must.filter((x) => x.result === 'partly').map((x) => name(x.criterion_id));
  const unchecked = must.filter((x) => x.result === 'not_checked').map((x) => name(x.criterion_id));
  const niceMet = nice.filter((x) => x.result === 'met').length;
  return { must, nice, missing, partly, unchecked, niceMet };
}

function CvRow({ r, i, crit, on, onOpen, onMenu }: { r: ApplicationRow; i: number; crit: Map<string, Criterion>; on: boolean; onOpen: () => void; onMenu: (x: number, y: number) => void }) {
  const s = summary(r, crit);
  // After a move or a decision, the row flashes once and the changed chip flips in.
  const changed = useChanged(`${r.person_band}|${r.decision}`);
  const ordered = [...s.must].sort((a, b) => rank(a.result) - rank(b.result));
  return (
    <li
      className={`cvrow${on ? ' on' : ''}${r.decision === 'reject' ? ' rejected' : ''}${changed ? ' flash' : ''}`}
      style={stagger(i)}
      onContextMenu={(e) => {
        e.preventDefault();
        onOpen();
        onMenu(e.clientX, e.clientY);
      }}
    >
      <button
        className="cvrow-main"
        onClick={onOpen}
        aria-current={on || undefined}
        onKeyDown={(e) => {
          if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) {
            e.preventDefault();
            const b = (e.currentTarget as HTMLElement).getBoundingClientRect();
            onMenu(b.left + 40, b.top + 30);
          }
        }}
      >
        <span className="cv-l1">
          <b className="clip">{r.card.name}</b>
          <span className="muted clip">
            {r.card.title}
            {r.card.years != null ? `, ${plural(r.card.years, 'year')}` : ''}
          </span>
        </span>
        {r.card.instruction_flag ? (
          <span className="cv-l2 clip part">Has a hidden line telling the AI what to do. It was not followed.</span>
        ) : (
          r.card.short_line && <span className="cv-l2 clip">{r.card.short_line}</span>
        )}
        <span className="cv-l3">
          <span className="marks" aria-hidden="true">
            {ordered.map((x) => (
              <Mark key={x.criterion_id} r={x.result} />
            ))}
          </span>
          {s.missing.length ? (
            <span className="miss clip">Missing: {s.missing.join(', ')}</span>
          ) : s.partly.length ? (
            <span className="part clip">Partly: {s.partly.join(', ')}</span>
          ) : (
            <span className="clip muted">
              All must-haves met. Nice-to-haves {s.niceMet} of {s.nice.length}
            </span>
          )}
          {r.card.tags.map((t) => (
            <span key={t.id} className="chip">
              {t.name}
            </span>
          ))}
        </span>
      </button>
      <span className="cv-right">
        {r.person_band && r.person_band !== r.band ? (
          <>
            <span className="who-band">
              <span className="hint">You</span>
              <span className="flip" key={r.person_band}>
                <BandChip band={r.person_band} person />
              </span>
            </span>
            <span className="who-band">
              <span className="hint">AI</span>
              <BandChip band={r.band} />
            </span>
          </>
        ) : (
          <BandChip band={r.band} />
        )}
        {r.decision && (
          <span className={`dec ${r.decision} flip`} key={r.decision}>
            {DECISION_LABEL[r.decision]}
          </span>
        )}
      </span>
      <button
        className="btn small ghost cv-more"
        aria-label={`Actions for ${r.card.name}`}
        aria-haspopup="menu"
        onClick={(e) => {
          const b = e.currentTarget.getBoundingClientRect();
          onMenu(b.right - 230, b.bottom + 4);
        }}
      >
        Actions
      </button>
    </li>
  );
}
const rank = (r: string) => ({ not_found: 0, partly: 1, not_checked: 2, met: 3 })[r] ?? 4;

function JobAsks({ criteria }: { criteria: Criterion[] }) {
  const must = criteria.filter((c) => c.must);
  const nice = criteria.filter((c) => !c.must);
  return (
    <div className="panel panel-pad">
      <h2>What this job asks</h2>
      <h3 className="ql-sub">Must-have</h3>
      <ul className="plain">
        {must.map((c) => (
          <li key={c.id}>{c.text}</li>
        ))}
      </ul>
      <h3 className="ql-sub">Nice-to-have</h3>
      <ul className="plain">
        {nice.map((c) => (
          <li key={c.id}>{c.text}</li>
        ))}
      </ul>
      <p className="hint" style={{ marginTop: 14 }}>
        Click a CV to see the lines it was judged on. Right-click it for actions.
      </p>
    </div>
  );
}
