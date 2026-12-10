import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, HttpError } from '../../api/client';
import type { AppQuery, ApplicationList, ApplicationRow, Band, Criterion, Job } from '../../api/types';
import { useAiStatus } from '../../ui/aiTrouble';
import { BAND_HINT, BAND_LABEL, DECISION_LABEL, Empty, Failed, Loading, Pager, ago, toast, useLoad, usePoll } from '../../ui/kit';
import { readingCounts, ReadingLine, ReadingStart } from '../../ui/Progress';
import { QuickLookPanel } from './QuickLook';
import { Over } from './Over';
import { useCvActions } from './actions';
import { JobSteps } from './steps';
import { Num, stagger, useChanged } from '../../ui/motion';
import { ExportList, JobHead, JobTags, JobText } from './JobHead';
import { whyLine } from './why';
import { TagFilter } from '../../ui/TagPicker';
import { tellApart } from '../../ui/sameName';
import { t, tn } from '../../i18n';
import { ShareBar } from '../share';
import { setShortlist } from '../share/toggle';
import { msg } from '../share/words';
import { Icon } from '../../ui/Icon';
import { track } from '../../telemetry';
import { CandidateFit, MustStrip } from './MustStrip';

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
  const [submitting, setSubmitting] = useState(false);
  const [rows, setRows] = useState<ApplicationRow[] | null>(null);
  const [meta, setMeta] = useState<Pick<ApplicationList, 'total' | 'by_screened' | 'bands'> | null>(null);
  const [error, setError] = useState<HttpError | null>(null);
  const [n, setN] = useState(0);
  const sources = useLoad(() => api.sources(), []);
  const tags = useLoad(() => api.tags().catch(() => ({ items: [], total: 0 })), []);
  const running = useLoad(() => api.runs({ job_id: job.id, status: 'running', limit: 5 }), [job.id, n]);
  const liveRun = running.data?.items[0];
  const latest = useLoad(() => api.runs({ job_id: job.id, limit: 1 }), [job.id, liveRun?.id]);
  const finished = latest.data?.items[0];
  const keywordCount = meta?.by_screened.rules_only ?? 0;
  const manualCount = meta?.by_screened.needs_person ?? 0;
  const screenedCount = meta ? Object.values(meta.by_screened).reduce((sum, count) => sum + count, 0) : 0;
  const filtered = !!(f.band || f.screened_by || f.decision || f.source_id || f.tag || f.q);
  const totalCvs = Math.max(job.counts.cvs, screenedCount, filtered ? 0 : meta?.total ?? 0);
  const neverCount = Math.max(0, totalCvs - screenedCount);
  const hasFallback = keywordCount + manualCount + neverCount > 0;
  const { trouble, available } = useAiStatus(!!liveRun || hasFallback, liveRun?.id ?? '');
  const troubleText = trouble === 'budget_blocked' ? t('scr.aiStopped') : trouble === 'off' || trouble === 'budget_off' ? t('scr.aiPaused')
    : trouble === 'fault_low_conf' ? t('scr.aiUnsure') : trouble ? t('scr.aiUnanswered') : '';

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
        setMeta({ total: d.total, bands: d.bands, by_screened: d.by_screened });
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
  const selected = rows?.find((r) => r.id === sel) || null;
  const starting = !running.data && !!expect;

  const apart = useMemo(() => tellApart((rows || []).map((r) => ({ card: r.card, extra: { sources: r.sources } }))), [rows]);

  const rescreen = async () => {
    if (submitting || liveRun) return;
    setSubmitting(true);
    try {
      const r = await api.rescreen(job.id);
      running.set({ items: [r], total: 1 });
      latest.set({ items: [r], total: 1 });
      toast(t('scr.reviewQueued'));
      setN((x) => x + 1);
    } catch (e) {
      toast(msg(e));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="page wide">
      <JobHead
        hideTags
        job={job}
        onChange={onChange}
        sub={job.counts.by_source.length > 0 && <>. {t('scr.from', { list: job.counts.by_source.map((s) => `${s.name} ${s.count}`).join(', ') })}</>}
      >
        {job.status === 'confirmed' && (
          <div className="row" style={{ alignSelf: 'flex-start' }}>
            {(job.counts.cvs > 0 || totalCvs > 0) && ( // the job already knows its CV count: the button must not appear later and widen the row
              <button className={`btn ghost${filtered ? ' is-on' : ''}`} aria-expanded={filterOpen} aria-controls="job-filters" onClick={() => setFilterOpen(!filterOpen)}>
                <Icon name="filter" />
                {t('scr.filter')}
                {filtered ? ' \u2022' : ''}
              </button>
            )}
            <button className="btn ghost" aria-expanded={critOpen} aria-controls="job-criteria" onClick={() => setCritOpen(!critOpen)}>
              <Icon name="criteria" />
              {t('scr.criteria')}
            </button>
            <Link className="btn" to={`/jobs/${job.id}/upload`}>
              <Icon name="upload" />
              {t('scr.upload')}
            </Link>
            {screenedCount > 0 && <ExportList jobId={job.id} count={screenedCount} still={liveRun ? readingCounts(liveRun).still : 0} />}
          </div>
        )}
        {job.status === 'closed' && screenedCount > 0 && <ExportList jobId={job.id} count={screenedCount} still={0} />}
      </JobHead>
      {critOpen && (
        <section id="job-criteria" className="stack" aria-label={t('scr.criteria')} style={{ marginBottom: 10 }}>
          <JobText job={job} onChange={onChange} open />
          <JobAsks criteria={job.criteria} />
          <JobTags job={job} onChange={onChange} />
        </section>
      )}
      {job.status === 'confirmed' && <ShareBar job={job} openSend={sendReq} quiet={!!selected} />}

      {starting && expect ? <div className="liverun"><ReadingStart n={expect} leave /></div> : null}
      {liveRun && (
        <div className="liverun">
          <ReadingLine run={liveRun} expect={expect} leave problems={{ to: `/runs/${liveRun.id}?view=unread` }} />
          <div className="row" style={{ marginTop: 6 }}>
            <Link to={`/runs/${liveRun.id}`} className="nowrap">
              {t('scr.seeRun')}
            </Link>
          </div>
          {trouble && (
            <p className="hint" role="status" style={{ marginTop: 6 }}>
              {troubleText}
            </p>
          )}
        </div>
      )}

      {!liveRun && !starting && hasFallback && (
        <p className="hint" role="status">
          {keywordCount > 0 && t('scr.keywordCount', { n: keywordCount })}{' '}
          {manualCount > 0 && t('scr.manualCount', { n: manualCount })}{' '}
          {troubleText || (available && t('scr.aiAvailable'))}{' '}
          {neverCount > 0 && t('scr.neverCount', { n: neverCount })}{' '}
          {t('scr.canReview')}{' '}
          {job.status === 'confirmed' && <button className="linkbtn" disabled={submitting || !available} onClick={rescreen}>
            {t('scr.retryAi')}
          </button>}
        </p>
      )}
      {!liveRun && !starting && finished && finished.status !== 'running' && finished.failed > 0 && (
        <p className="hint" role="status">
          {t('scr.latestUnread', { n: finished.failed })}{' '}
          <Link to={`/runs/${finished.id}?view=unread`}>{t('read.seeWhich')}</Link>
        </p>
      )}

      {(liveRun || finished) && (
        <p className="hint"><Link to={`/activity?run=${(liveRun || finished)?.id}`}>{t('scr.batchActivity')}</Link></p>
      )}
      {error ? (
        <Failed error={error} retry={() => setN((x) => x + 1)} />
      ) : !rows || !meta ? (
        <Loading rows={8} />
      ) : totalCvs === 0 && !liveRun && !starting ? (
        <>
          {job.status === 'confirmed' ? (
            <>
              {!finished && <JobSteps now={2} />}
              <Empty title={t(finished?.failed ? 'scr.noneReady' : 'scr.none')} action={<Link className="btn primary" to={`/jobs/${job.id}/upload`}><Icon name="upload" />{t('scr.upload')}</Link>}>
                {t('scr.noneLong')}
              </Empty>
            </>
          ) : <Empty title={t('scr.none')} />}
        </>
      ) : (
        <>
          <div className="row" style={{ marginBottom: 8, alignItems: 'stretch' }}>
            <div className="bandbar" role="group" aria-label={t('scr.showFit')}>
              <button className="all" aria-pressed={!f.band && !f.screened_by} onClick={() => set({ band: undefined, screened_by: undefined })}>
                <span className="n"><Num value={totalCvs} /></span>
                <span className="l">{t('scr.all')}</span>
              </button>
              {BANDS.map((b) => (
                <button key={b} className={b} aria-pressed={f.band === b} title={BAND_HINT[b]} onClick={() => set({ band: f.band === b ? undefined : b, screened_by: undefined })}>
                  <span className="n"><Num value={meta.bands[b]} /></span>
                  <span className="l">{BAND_LABEL[b]}</span>
                </button>
              ))}
              {meta.by_screened.needs_person > 0 && (
                <button aria-pressed={f.screened_by === 'needs_person'} onClick={() => set({ band: undefined, screened_by: f.screened_by ? undefined : 'needs_person' })}>
                  <span className="n"><Num value={meta.by_screened.needs_person} /></span>
                  <span className="l">{t('scr.manualReview')}</span>
                </button>
              )}
            </div>
          </div>
          {filterOpen && (
          <div id="job-filters" className="filters row wrap" role="group" aria-label={t('scr.filters')}>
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
            <SearchBox value={f.q || ''} onChange={(q) => set({ q: q || undefined })} />
            <div className="seg" role="group" aria-label={t('scr.order')} style={{ marginLeft: 'auto' }}>
              <button aria-pressed={f.sort === 'best_first'} onClick={() => set({ sort: 'best_first' })}>
                {t('scr.best')}
              </button>
              <button aria-pressed={f.sort === 'missing_first'} onClick={() => set({ sort: 'missing_first' })}>
                {t('scr.missingFirst')}
              </button>
            </div>
            {job.status === 'confirmed' && <button className="btn small ghost" disabled={submitting || !!liveRun} onClick={rescreen}>
              {t('scr.screenAgain')}
            </button>}
          </div>
          )}

          <div>
            <div className="split-list">
              {rows.length === 0 ? (
                (liveRun || starting) && !filtered ? (
                  <Empty title={t('scr.readingEmpty')} />
                ) : (
                <Empty title={t('scr.noMatch')}>
                  <button className="linkbtn" onClick={() => set({ band: undefined, screened_by: undefined, decision: undefined, source_id: undefined, tag: undefined, q: undefined })}>
                    {t('scr.clear')}
                  </button>
                </Empty>
                )
              ) : (
                <ul className="cvlist" aria-label={t('scr.list')}>
                  {rows.map((r, i) => (
                    <CvRow
                      niceHalf={job.nice_half}
                      rank={!filtered && f.sort === 'best_first' && (r.person_band || (r.screened_by === 'ai' && r.band)) ? offset + i + 1 : undefined}
                      key={r.id}
                      i={i}
                      r={r}
                      crit={crit}
                      apart={apart.get(r.card.cv_id)}
                      on={r.id === sel}
                      onOpen={() => {
                        if (sel !== r.id) track('band.viewed', {
                          job_id: job.id, band: r.person_band || r.ai_band || (r.screened_by === 'ai' && r.band) || 'none', position: offset + i + 1,
                        });
                        setSel(r.id);
                      }}
                      onMenu={(x, y) => actions.open(r, x, y)}
                      onShortlist={() => toggleShortlist(r)}
                    />
                  ))}
                </ul>
              )}
              <Pager total={meta.total} offset={offset} limit={LIMIT} onPage={setOffset} />
            </div>
            {selected && (
              <Over onClose={() => setSel(null)}>
                <QuickLookPanel key={selected.id} row={selected} job={job} crit={crit} apart={apart.get(selected.card.cv_id)} onSend={openSend} onMenu={(x, y) => actions.open(selected, x, y)} onClose={() => setSel(null)} onShortlist={() => toggleShortlist(selected)} />
              </Over>
            )}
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
  return <input className="input" type="search" style={{ width: 200 }} placeholder={t('scr.searchPh')} aria-label={t('scr.search')} value={v} onChange={(e) => setV(e.target.value)} />;
}

export function summary(r: ApplicationRow, crit: Map<string, Criterion>) {
  const name = (id: string) => crit.get(id)?.text || '';
  const must = r.results.filter((x) => crit.get(x.criterion_id)?.must);
  const nice = r.results.filter((x) => !crit.get(x.criterion_id)?.must);
  const missing = must.filter((x) => x.result === 'not_found').map((x) => name(x.criterion_id));
  const partly = must.filter((x) => x.result === 'partly').map((x) => name(x.criterion_id));
  const unchecked = must.filter((x) => x.result === 'not_checked').map((x) => name(x.criterion_id));
  const niceMet = nice.filter((x) => x.result === 'met').length;
  const likely = must.filter((x) => x.result === 'likely').map((x) => likelyLine(name(x.criterion_id), x.likely));
  return { must, nice, missing, partly, unchecked, niceMet, likely };
}

/** score.v2: "React not stated, likely: Vue for 8 years. Confirm in an interview." */
export function likelyLine(c: string, l?: { name: string; years: number } | null) {
  return l ? t('scr.likely', { c, via: l.name, n: l.years }) : `${c}: ${t('result.likely')}`;
}

function CvRow({ r, i, rank, niceHalf, crit, apart, on, onOpen, onMenu, onShortlist }: { r: ApplicationRow; i: number; rank?: number; niceHalf: number; crit: Map<string, Criterion>; apart?: string; on: boolean; onOpen: () => void; onMenu: (x: number, y: number) => void; onShortlist: () => void }) {
  // After a move or a decision, the row flashes once and the changed chip flips in.
  const changed = useChanged(`${r.person_band}|${r.decision}`);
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
      <span className="cv-strip" onClick={onOpen}>
        {r.screened_by === 'ai' && <MustStrip results={r.results} crit={crit} />}
      </span>
      <button
        className="cvrow-main"
        onClick={onOpen}
        aria-current={on || undefined}
        onKeyDown={(e) => {
          if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) {
            e.preventDefault();
            const b = e.currentTarget.getBoundingClientRect();
            onMenu(b.left + 40, b.top + 30);
          }
        }}
      >
        <span className="cv-l1">
          {rank && <span className="hint" aria-label={t('scr.rank', { n: rank })}>#{rank}</span>}
          <b className="clip">{r.card.name}</b>
          <span className="muted clip">
            {r.card.title}
            {r.card.years != null ? `, ${tn('cv.years', r.card.years)}` : ''}
          </span>
        </span>
        {apart && <span className="cv-apart clip">{apart}</span>}
        {r.card.instruction_flag ? (
          <span className="cv-l2 clip part">{t('scr.flag')}</span>
        ) : (
          <span className="cv-l2">{r.screened_by === 'ai' ? whyLine(r, crit, niceHalf, false) :
            r.ats_advisory?.coverage_pct != null ? t('scr.atsPercent', { n: r.ats_advisory.coverage_pct }) : t('scr.readManually')}</span>
        )}
      </button>
      <span className="cv-right">
        <CandidateFit row={r} />
        {r.decision && (
          <span className={`dec ${r.decision} flip`} key={r.decision}>
            {DECISION_LABEL[r.decision]}
          </span>
        )}
        <button className={`btn small cv-sl${r.shortlisted ? ' on' : ''}`} aria-pressed={r.shortlisted} aria-label={t(r.shortlisted ? 'sh.removeFor' : 'sh.addFor', { name: r.card.name })} onClick={onShortlist}>
          <Icon name={r.shortlisted ? 'star-filled' : 'star'} />
          {r.shortlisted ? t('sh.on') : t('sh.add')}
        </button>
      </span>
      <button
        className="btn small ghost icon cv-more"
        aria-label={t('act.for', { name: r.card.name })}
        title={t('act.for', { name: r.card.name })}
        aria-haspopup="menu"
        onClick={(e) => {
          const b = e.currentTarget.getBoundingClientRect();
          onMenu(b.right - 230, b.bottom + 4);
        }}
      >
        <Icon name="more" size={18} />
      </button>
    </li>
  );
}

function JobAsks({ criteria }: { criteria: Criterion[] }) {
  const must = criteria.filter((c) => c.must);
  const nice = criteria.filter((c) => !c.must);
  return (
    <div className="panel panel-pad">
      <h2>{t('scr.asks')}</h2>
      <h3 className="ql-sub">{t('crit.must')}</h3>
      <ul className="plain">
        {must.map((c) => (
          <li key={c.id}>{c.text}</li>
        ))}
      </ul>
      <h3 className="ql-sub">{t('crit.nice')}</h3>
      <ul className="plain">
        {nice.map((c) => (
          <li key={c.id}>{c.text}</li>
        ))}
      </ul>
    </div>
  );
}
