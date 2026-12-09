import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, HttpError } from '../../api/client';
import type { AppQuery, ApplicationRow, Band, Criterion, Job } from '../../api/types';
import { useAiTrouble } from '../../ui/aiTrouble';
import { BAND_HINT, BAND_LABEL, DECISION_LABEL, Pager, toast, useLoad, usePoll } from '../../ui/kit';
import { ReadingLine, ReadingStart } from '../../ui/Progress';
import { QuickLookPanel } from './QuickLook';
import { Over, useWide } from './Over';
import { useCvActions } from './actions';
import { JobSteps } from './steps';
import { Num } from '../../ui/motion';
import { JobHead, JobTags, JobText } from './JobHead';
import { TagFilter } from '../../ui/TagPicker';
import { tellApart } from '../../ui/sameName';
import { t, tn } from '../../i18n';
import { ShareBar } from '../share';
import { setShortlist } from '../share/toggle';
import { msg } from '../share/words';
import { Icon } from '../../ui/Icon';
import { CvRow, RowsSkeleton } from './CvRow';

const LIMIT = 50;
const BANDS: Band[] = ['strong', 'good', 'partial', 'low'];

export function Screened({ job, onChange, expect }: { job: Job; onChange: (j: Job) => void; expect?: number }) {
  const [f, setF] = useState<AppQuery>({ sort: 'best_first' });
  const [offset, setOffset] = useState(0);
  const [touched, setTouched] = useState(false);
  const [sel, setSel] = useState<string | null>(null);
  const [filterOpen, setFilterOpen] = useState(false);
  const [critOpen, setCritOpen] = useState(false);
  const [sendReq, setSendReq] = useState(0);
  const [rows, setRows] = useState<ApplicationRow[] | null>(null);
  const [meta, setMeta] = useState<{ total: number; bands: Record<Band, number> } | null>(null);
  const [error, setError] = useState<HttpError | null>(null);
  const [n, setN] = useState(0);
  const docked = useWide(1366);
  const sources = useLoad(() => api.sources(), []);
  const tags = useLoad(() => api.tags().catch(() => ({ items: [], total: 0 })), []);
  const running = useLoad(() => api.runs({ job_id: job.id, status: 'running', limit: 5 }), [job.id, n]);
  const liveRun = running.data?.items[0];
  const trouble = useAiTrouble(!!liveRun, liveRun?.id ?? '');

  // Ask for the running run every 5 seconds while it runs; stops when it ends or the tab is hidden.
  const lastDone = useRef<number>(-1);
  usePoll(!!liveRun, 5000, () => api.runs({ job_id: job.id, status: 'running', limit: 5 }).then(running.set, () => {}));
  useEffect(() => {
    if (!liveRun) {
      if (lastDone.current !== -1) (lastDone.current = -1, setN((x) => x + 1)); // the run ended: read the list again
      return;
    }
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
        setMeta({ total: d.total, bands: { ...d.bands } });
      },
      (e) => live && setError(e),
    );
    return () => {
      live = false;
    };
  }, [job.id, f, offset, n, touched]);

  const set = (p: Partial<AppQuery>) => {
    setTouched(true);
    setOffset(0);
    setF((x) => ({ ...x, ...p }));
  };
  const clear = () => set({ band: undefined, decision: undefined, source_id: undefined, tag: undefined, q: undefined });
  const crit = useMemo(() => new Map(job.criteria.map((c) => [c.id!, c])), [job.criteria]);
  const saved = (r: ApplicationRow) => (setRows((rs) => rs && rs.map((x) => (x.id === r.id ? r : x))), setN((x) => x + 1)); // and again after a decision
  // Step 12: one person on the shortlist or off it; the job's count is read again.
  const jobRead = useRef(0);
  const toggleShortlist = async (r: ApplicationRow) => {
    try {
      const u = await setShortlist(r, !r.shortlisted);
      saved(u);
      if (u.shortlisted) setSel(u.id); // the contact panel opens with the click
      toast(t(u.shortlisted ? 'sh.added' : 'sh.removed', { name: r.card.name }));
      // Only the newest read of the job may set the count: an older answer that arrives late must not undo a newer one.
      const mine = ++jobRead.current;
      void api.job(job.id).then((j) => { if (mine === jobRead.current) onChange(j); }, () => {});
    } catch (e) {
      toast(msg(e));
    }
  };
  const actions = useCvActions(saved, (r) => setSel(r.id), job.unit.id, toggleShortlist);
  // "Send the shortlist" from the panel: close it and ask the bar to open its dialog; the bar is not remounted, so it keeps its level and what it hid.
  const openSend = () => {
    setSel(null);
    setSendReq((k) => k + 1);
  };
  const at = rows ? rows.findIndex((r) => r.id === sel) : -1;
  const selected = at >= 0 && rows ? rows[at] : null;
  const totalCvs = meta ? BANDS.reduce((s, b) => s + meta.bands[b], 0) : 0;
  const filtered = !!(f.band || f.decision || f.source_id || f.tag || f.q);
  const extra = !!(f.decision || f.source_id || f.tag || f.q || f.sort === 'missing_first');
  const empty = !!meta && totalCvs === 0 && !liveRun;
  const apart = useMemo(() => tellApart((rows || []).map((r) => ({ card: r.card, extra: { sources: r.sources } }))), [rows]);

  /** Move the open person (or the focus, with no drawer open) d rows down the list. */
  const listRef = useRef<HTMLUListElement>(null);
  const step = (from: number, d: number) => {
    if (!rows) return;
    const i = Math.min(rows.length - 1, Math.max(0, from + d));
    if (i === from) return;
    const btn = listRef.current?.querySelectorAll<HTMLElement>('.cvrow-main')[i];
    const inList = !!document.activeElement?.closest('.cvlist');
    if (sel || !inList) setSel(rows[i].id);
    if (inList) btn?.focus();
    btn?.scrollIntoView({ block: 'nearest' });
  };

  const rescreen = async () => {
    try {
      const r = await api.rescreen(job.id);
      toast(tn('scr.again', r.ai_calls));
      setN((x) => x + 1);
    } catch (e) {
      toast(msg(e));
    }
  };

  const confirmed = job.status === 'confirmed';
  return (
    <div className={`page wide results${selected && docked ? ' with-drawer' : ''}`}>
      <JobHead
        hideTags
        job={job}
        onChange={onChange}
        sub={job.counts.by_source.length > 0 && <> {'·'} {t('scr.from', { list: job.counts.by_source.map((s) => `${s.name} ${s.count}`).join(', ') })}</>}
      >
        {confirmed && (
          <div className="head-actions">
            <button className={`btn ghost${critOpen ? ' is-on' : ''}`} aria-expanded={critOpen} aria-controls="job-criteria" onClick={() => setCritOpen(!critOpen)}>
              <Icon name="criteria" />
              {t('scr.criteria')}
            </button>
            <Link className={`btn${empty ? ' primary' : ''}`} to={`/jobs/${job.id}/upload`}>
              <Icon name="upload" />
              {t('scr.upload')}
            </Link>
          </div>
        )}
      </JobHead>
      {critOpen && (
        <section id="job-criteria" className="res-crit" aria-label={t('scr.criteria')}>
          <JobAsks criteria={job.criteria} />
          <JobText job={job} onChange={onChange} />
          <JobTags job={job} onChange={onChange} />
        </section>
      )}
      {confirmed && !empty && <ShareBar job={job} openSend={sendReq} quiet={!!selected} />}

      {!running.data && expect ? <div className="liverun"><ReadingStart n={expect} /></div> : null}
      {liveRun && (
        <div className="liverun">
          <ReadingLine run={liveRun} expect={expect} problems={{ to: `/runs/${liveRun.id}` }} />
          <Link to={`/runs/${liveRun.id}`} className="liverun-link">
            {t('scr.seeRun')}
          </Link>
          {trouble && (
            <p className="hint" role="status">
              {t(trouble === 'down' ? 'run.aiDown' : 'run.aiRetry')}
            </p>
          )}
        </div>
      )}

      {error ? (
        <div className="panel state error res-state" role="alert">
          <span className="state-ico" aria-hidden="true"><Icon name="alert" size={22} /></span>
          <h2>{t('scr.failed')}</h2>
          <p>{error.message}</p>
          <button className="btn" onClick={() => setN((x) => x + 1)}>
            <Icon name="refresh" />
            {t('common.retry')}
          </button>
        </div>
      ) : !rows || !meta ? (
        <RowsSkeleton />
      ) : empty ? (
        <div className="panel res-empty">
          <JobSteps now={2} />
          <h2>{t('scr.none')}</h2>
          <p className="hint">{t('scr.noneLong')}</p>
        </div>
      ) : (
        <>
          <div className="res-bar">
            <div className="bandbar" role="group" aria-label={t('scr.showFit')}>
              <button className="all" aria-pressed={!f.band} onClick={() => set({ band: undefined })}>
                <span className="n"><Num value={totalCvs} /></span>
                <span className="l">{t('scr.all')}</span>
              </button>
              {BANDS.map((b) => (
                <button key={b} className={b} aria-pressed={f.band === b} title={BAND_HINT[b]} onClick={() => set({ band: f.band === b ? undefined : b })}>
                  <span className="n"><Num value={meta.bands[b]} /></span>
                  <span className="l">{BAND_LABEL[b]}</span>
                </button>
              ))}
            </div>
            <button className={`btn ghost res-filter${extra ? ' is-on' : ''}`} aria-expanded={filterOpen} aria-controls="job-filters" onClick={() => setFilterOpen(!filterOpen)}>
              <Icon name="filter" />
              {t('scr.filter')}
              {extra && <span className="res-dot" aria-label={t('scr.filterOn')} />}
            </button>
          </div>
          {filterOpen && (
            <div id="job-filters" className="res-filters" role="group" aria-label={t('scr.filters')}>
              <SearchBox value={f.q || ''} onChange={(q) => set({ q: q || undefined })} />
              <select className="input" aria-label={t('scr.decision')} value={f.decision || ''} onChange={(e) => set({ decision: e.target.value || undefined })}>
                <option value="">{t('scr.anyDecision')}</option>
                <option value="none">{t('scr.noDecision')}</option>
                <option value="hold">{DECISION_LABEL.hold}</option>
                <option value="reject">{DECISION_LABEL.reject}</option>
              </select>
              <select className="input" aria-label={t('scr.source')} value={f.source_id || ''} onChange={(e) => set({ source_id: e.target.value || undefined })}>
                <option value="">{t('scr.anySource')}</option>
                {(sources.data?.items || []).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <TagFilter tags={tags.data?.items || []} value={f.tag} onChange={(tag) => set({ tag })} width={200} />
              <div className="seg small" role="group" aria-label={t('scr.order')}>
                <button aria-pressed={f.sort === 'best_first'} onClick={() => set({ sort: 'best_first' })}>
                  {t('scr.best')}
                </button>
                <button aria-pressed={f.sort === 'missing_first'} onClick={() => set({ sort: 'missing_first' })}>
                  {t('scr.missingFirst')}
                </button>
              </div>
              <button className="btn small ghost res-again" onClick={rescreen} title={t('scr.screenAgainHint')}>
                <Icon name="refresh" />
                {t('scr.screenAgain')}
              </button>
            </div>
          )}
          {filtered && rows.length > 0 && (
            <p className="res-status" role="status">
              <span className="num">{t('scr.shown', { n: meta.total, of: totalCvs })}</span>
              <button className="linkbtn" onClick={clear}>
                {t('scr.showAll')}
              </button>
            </p>
          )}

          {rows.length === 0 ? (
            liveRun && !filtered ? (
              <div className="panel state res-state">
                <span className="state-ico" aria-hidden="true"><Icon name="inbox" size={22} /></span>
                <h2>{t('scr.readingEmpty')}</h2>
              </div>
            ) : (
              <div className="panel state res-state">
                <span className="state-ico" aria-hidden="true"><Icon name="filter" size={22} /></span>
                <h2>{t('scr.noMatch')}</h2>
                <button className="btn" onClick={clear}>
                  {t('scr.clear')}
                </button>
              </div>
            )
          ) : (
            <ul className="cvlist" ref={listRef} aria-label={t('scr.list')}>
              {rows.map((r, i) => (
                <CvRow
                  key={r.id}
                  i={i}
                  r={r}
                  crit={crit}
                  apart={apart.get(r.card.cv_id)}
                  on={r.id === sel}
                  onOpen={() => setSel(r.id)}
                  onMenu={(x, y) => actions.open(r, x, y)}
                  onShortlist={() => toggleShortlist(r)}
                  onStep={(d) => step(i, d)}
                />
              ))}
            </ul>
          )}
          <Pager total={meta.total} offset={offset} limit={LIMIT} onPage={setOffset} />
          {selected && rows && (
            <Over docked={docked} onClose={() => setSel(null)} onPrev={at > 0 ? () => step(at, -1) : undefined} onNext={at < rows.length - 1 ? () => step(at, 1) : undefined}>
              <QuickLookPanel
                row={selected}
                job={job}
                crit={crit}
                apart={apart.get(selected.card.cv_id)}
                nav={{ pos: offset + at + 1, total: meta.total, prev: at > 0 ? () => step(at, -1) : undefined, next: at < rows.length - 1 ? () => step(at, 1) : undefined }}
                onSend={openSend}
                onMenu={(x, y) => actions.open(selected, x, y)}
                onClose={() => setSel(null)}
                onShortlist={() => toggleShortlist(selected)}
              />
            </Over>
          )}
        </>
      )}
      {actions.element}
    </div>
  );
}

function SearchBox({ value, onChange }: { value: string; onChange: (s: string) => void }) {
  const [v, setV] = useState(value);
  const live = useRef(onChange);
  live.current = onChange;
  useEffect(() => setV(value), [value]);
  useEffect(() => {
    if (v === value) return;
    const id = setTimeout(() => live.current(v), 350);
    return () => clearTimeout(id);
  }, [v, value]);
  return (
    <span className="res-search">
      <Icon name="search" />
      <input className="input" type="search" placeholder={t('scr.searchPh')} aria-label={t('scr.search')} value={v} onChange={(e) => setV(e.target.value)} />
    </span>
  );
}

function JobAsks({ criteria }: { criteria: Criterion[] }) {
  const must = criteria.filter((c) => c.must);
  const nice = criteria.filter((c) => !c.must);
  return (
    <div className="panel panel-pad res-asks">
      <div>
        <h3 className="ql-sub">
          {t('crit.must')} <span className="num">{must.length}</span>
        </h3>
        <ul className="plain">
          {must.map((c) => (
            <li key={c.id}>{c.text}</li>
          ))}
        </ul>
      </div>
      <div>
        <h3 className="ql-sub">
          {t('crit.nice')} <span className="num">{nice.length}</span>
        </h3>
        <ul className="plain">
          {nice.map((c) => (
            <li key={c.id}>{c.text}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
