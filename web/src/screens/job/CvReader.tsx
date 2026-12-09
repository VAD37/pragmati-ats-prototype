import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { onForget } from '../../api/signout';
import { api } from '../../api/client';
import { calls } from '../../api/calls';
import { cvPagePath, type CvView } from '../../api/pageimg';
import type { CvText, QuickLook } from '../../api/types';
import { t } from '../../i18n';
import { PageImage } from '../../ui/PageImage';
import type { HttpError } from '../../api/client';
import { Icon } from '../../ui/Icon';
import { keyIsFree } from './Over';

// The CV reader (DONE 80, round 004; reworked 9 Dec into a reader). A PDF shows its own pages, one under the other, each
// the width of the drawer at 100%. "Identity hidden" is the same pages the way the AI is sent them; "Text" is what the server
// read, with the quoted lines marked. A file that is not a PDF shows in text only. There is no download and no file link.
// Tools: view, page n of N with previous and next, zoom out, 100% (fit to width), zoom in.
// Keys while it is open: left and right arrows turn the page, + and - zoom, 0 fits the width; Ctrl and the wheel (a pinch) zoom.
type Mode = CvView | 'text';
const VIEW = { original: 'pv.view.original', masked: 'pv.view.masked', text: 'pv.view.text' } as const;
const ZOOM: number[] = [0.5, 0.75, 1, 1.25, 1.5, 2, 2.5];
const MODES: Mode[] = ['original', 'masked', 'text'];
const meta = new Map<string, { page_view: boolean; pages: number }>();
const texts = new Map<string, CvText>();
onForget(() => (meta.clear(), texts.clear()));
// The view and the zoom stay where the recruiter left them while going from one CV to the next.
const kept: { mode: Mode; zoom: number } = { mode: 'original', zoom: 1 };

/** Ask the reader to show page `n` (and the quoted line `line`, in the text view). `k` makes a repeat ask count. */
export type Goto = { n: number; line?: string; k: number };

export function CvReader({ cvId, marked, goto }: { cvId: string; marked?: Set<string>; goto?: Goto | null }) {
  const [info, setInfo] = useState(meta.get(cvId) || null);
  const [error, setError] = useState<HttpError | null>(null);
  const [n, setN] = useState(0);
  const [mode, setModeRaw] = useState<Mode>(kept.mode);
  const [zoom, setZoomRaw] = useState(kept.zoom);
  const [cur, setCur] = useState(1);
  const root = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const setMode = (m: Mode) => setModeRaw((kept.mode = m));
  const setZoom = (z: number) => setZoomRaw((kept.zoom = z));

  useEffect(() => {
    let live = true;
    setError(null);
    setCur(1);
    const hit = meta.get(cvId);
    setInfo(hit || null);
    if (hit) return;
    api.cv(cvId).then(
      (q: QuickLook) => {
        const m = { page_view: q.page_view === true, pages: q.pages?.length || q.pages_total || 1 };
        meta.set(cvId, m);
        if (live) setInfo(m);
      },
      (e) => live && setError(e),
    );
    return () => {
      live = false;
    };
  }, [cvId, n]);

  const view: Mode = info && !info.page_view ? 'text' : mode;
  const text = useCvText(cvId, view === 'text');
  const total = view === 'text' ? text.data?.pages.length || 0 : info?.pages || 0;

  const scroller = () => root.current?.closest<HTMLElement>('.drawer-body') || null;
  const pageEl = (p: number) => root.current?.querySelector<HTMLElement>(`[data-page="${p}"]`) || null;
  /** Scroll so page `p` (or one line on it) sits just under the tools. */
  const show = useCallback((p: number, line?: string) => {
    const box = scroller();
    const el = (line && root.current?.querySelector<HTMLElement>(`[data-line="${CSS.escape(line)}"]`)) || pageEl(p);
    if (!box || !el) return;
    const gap = (bar.current?.offsetHeight || 0) + (line ? 48 : 8);
    box.scrollTo({ top: box.scrollTop + el.getBoundingClientRect().top - box.getBoundingClientRect().top - gap });
    setCur(p);
  }, []);
  const turn = (d: number) => total && show(Math.min(total, Math.max(1, cur + d)));
  const step = (d: number) => {
    const i = ZOOM.findIndex((z) => z >= zoom - 0.001);
    setZoom(ZOOM[Math.min(ZOOM.length - 1, Math.max(0, (i < 0 ? 2 : i) + d))]);
  };

  // Which page is in view: the last one whose top has passed 40% of the reading area.
  useEffect(() => {
    const box = scroller();
    if (!box || !total) return;
    let raf = 0;
    const on = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const line = box.getBoundingClientRect().top + box.clientHeight * 0.4;
        let p = 1;
        for (let i = 1; i <= total; i++) {
          const el = pageEl(i);
          if (el && el.getBoundingClientRect().top <= line) p = i;
        }
        setCur(p);
      });
    };
    box.addEventListener('scroll', on, { passive: true });
    return () => (box.removeEventListener('scroll', on), cancelAnimationFrame(raf));
  }, [total, view, cvId]);

  // After a zoom or a change of view, stay on the same page.
  const curRef = useRef(cur);
  curRef.current = cur;
  useLayoutEffect(() => {
    if (curRef.current > 1) show(curRef.current);
  }, [zoom, view, show]);

  // A request from the summary: "p. 2" opens the reader there, once per request.
  const done = useRef(-1);
  useEffect(() => {
    if (!goto || !total || done.current === goto.k) return;
    done.current = goto.k;
    const line = view === 'text' ? goto.line : undefined;
    const id = requestAnimationFrame(() => show(Math.min(goto.n, total), line));
    return () => cancelAnimationFrame(id);
  }, [goto, total, view, show]);

  // Keys and the pinch.
  const keys = useRef({ turn, step, fit: () => setZoom(1) });
  keys.current = { turn, step, fit: () => setZoom(1) };
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (!keyIsFree(e)) return;
      const el = e.target instanceof HTMLElement ? e.target : null;
      if (el?.closest('[role=tablist], .seg')) return; // arrows move between tabs there
      const f = keys.current;
      if (e.key === 'ArrowRight') f.turn(1);
      else if (e.key === 'ArrowLeft') f.turn(-1);
      else if (e.key === '+' || e.key === '=') f.step(1);
      else if (e.key === '-' || e.key === '_') f.step(-1);
      else if (e.key === '0') f.fit();
      else return;
      e.preventDefault();
    };
    const el = root.current;
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      keys.current.step(e.deltaY < 0 ? 1 : -1);
    };
    window.addEventListener('keydown', k);
    el?.addEventListener('wheel', wheel, { passive: false });
    return () => (window.removeEventListener('keydown', k), el?.removeEventListener('wheel', wheel));
  }, [info]);

  if (error)
    return (
      <div className="pv-state" role="alert">
        <Icon name="alert" size={22} />
        <b>{t('pv.failedAll')}</b>
        <button className="btn small" onClick={() => setN((x) => x + 1)}>
          {t('common.retry')}
        </button>
      </div>
    );
  if (!info) return <ReaderSkeleton />;

  const pct = `${Math.round(zoom * 100)}%`;
  return (
    <div className="pv" ref={root}>
      <div className="pv-bar" ref={bar} role="toolbar" aria-label={t('pv.tools')}>
        {info.page_view ? (
          <div className="seg small pv-mode" role="group" aria-label={t('pv.view.label')}>
            {MODES.map((m) => (
              <button key={m} aria-pressed={view === m} onClick={() => setMode(m)}>
                {t(VIEW[m])}
              </button>
            ))}
          </div>
        ) : (
          <span className="hint pv-kind">{t('pv.textOnly')}</span>
        )}
        <div className="pv-tools">
          <div className="pv-nav">
            <button className="btn small ghost icon" onClick={() => turn(-1)} disabled={cur <= 1} aria-label={t('pv.prev')} title={t('pv.prevKey')}>
              <Icon name="chevron-left" size={18} />
            </button>
            <span className="pv-pos num" aria-live="polite">{total ? t('pv.pos', { n: cur, total }) : '–'}</span>
            <button className="btn small ghost icon" onClick={() => turn(1)} disabled={!total || cur >= total} aria-label={t('pv.next')} title={t('pv.nextKey')}>
              <Icon name="chevron-right" size={18} />
            </button>
          </div>
          <div className="pv-zoom">
            <button className="btn small ghost icon" onClick={() => step(-1)} disabled={zoom <= ZOOM[0]} aria-label={t('pv.zoomOut')} title={t('pv.zoomOutKey')}>
              <Icon name="zoom-out" size={18} />
            </button>
            <button className="btn small ghost pv-pct num" onClick={() => setZoom(1)} aria-label={t('pv.fit', { pct })} title={t('pv.fitKey')}>
              {pct}
            </button>
            <button className="btn small ghost icon" onClick={() => step(1)} disabled={zoom >= ZOOM[ZOOM.length - 1]} aria-label={t('pv.zoomIn')} title={t('pv.zoomInKey')}>
              <Icon name="zoom-in" size={18} />
            </button>
          </div>
        </div>
      </div>
      {view === 'text' ? (
        <TextPages load={text} marked={marked} zoom={zoom} />
      ) : (
        <div className="pv-pages" aria-label={t('pv.label')}>
          {Array.from({ length: info.pages }, (_, i) => (
            <section key={`${view}${i}`} className="pv-page" style={{ width: `${zoom * 100}%` }} data-page={i + 1} aria-label={t('pv.altOriginal', { n: i + 1, total: info.pages })}>
              <PageImage path={cvPagePath(cvId, i + 1, view)} alt={t(view === 'masked' ? 'pv.altMasked' : 'pv.altOriginal', { n: i + 1, total: info.pages })} held={t('pv.withheldRec')} onText={() => setMode('text')} />
            </section>
          ))}
        </div>
      )}
      <p className="hint pv-note">{t(view === 'text' ? 'pv.noteText' : view === 'masked' ? 'pv.noteMasked' : 'pv.noteOriginal')}</p>
    </div>
  );
}

/** A page-shaped grey block while the CV's facts load. */
function ReaderSkeleton() {
  return (
    <div className="pv" aria-busy="true" aria-label={t('common.loading')}>
      <div className="pv-bar">
        <div className="skel" style={{ width: 240, height: 32 }} />
      </div>
      <div className="pv-pages">
        <div className="pv-page">
          <div className="pg-img">
            <div className="skel pg-skel" />
          </div>
        </div>
      </div>
    </div>
  );
}

function useCvText(cvId: string, on: boolean) {
  const [data, setData] = useState<CvText | null>(texts.get(cvId) || null);
  const [error, setError] = useState<HttpError | null>(null);
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!on) return;
    let live = true;
    setError(null);
    const hit = texts.get(cvId);
    setData(hit || null);
    if (hit) return;
    calls.cvText(cvId).then(
      (d) => {
        texts.set(cvId, d);
        if (live) setData(d);
      },
      (e) => live && setError(e),
    );
    return () => {
      live = false;
    };
  }, [cvId, on, n]);
  return { data, error, reload: () => setN((x) => x + 1) };
}

function TextPages({ load, marked, zoom }: { load: ReturnType<typeof useCvText>; marked?: Set<string>; zoom: number }) {
  const { data, error } = load;
  if (error)
    return (
      <div className="pv-state" role="alert">
        <Icon name="alert" size={22} />
        <b>{t('pv.failedText')}</b>
        <button className="btn small" onClick={load.reload}>
          {t('common.retry')}
        </button>
      </div>
    );
  if (!data)
    return (
      <div className="pv-pages" aria-busy="true" aria-label={t('common.loading')}>
        <div className="pv-page pv-text">
          {[92, 70, 84, 64, 88, 58].map((w, i) => (
            <div key={i} className="skel" style={{ width: `${w}%`, marginTop: i ? 12 : 0 }} />
          ))}
        </div>
      </div>
    );
  if (!data.pages.length)
    return (
      <div className="pv-state">
        <Icon name="info" size={22} />
        <b>{t('pv.noText')}</b>
      </div>
    );
  return (
    <div className="pv-pages" aria-label={t('pv.textLabel')} style={{ fontSize: `${Math.round(15 * zoom)}px` }}>
      {data.pages.map((p) => (
        <section key={p.page} className="pv-page pv-text" data-page={p.page} aria-label={t('pv.altOriginal', { n: p.page, total: data.pages.length })}>
          {p.status !== 'text' && <p className="chip pv-chip">{p.status === 'image' ? t('pv.imagePage') : t('pv.unreadable')}</p>}
          {p.lines.length ? (
            p.lines.map((l) => (
              <p key={l.id} data-line={l.id} className={marked?.has(l.id) ? 'ln hit' : 'ln'}>
                {l.text}
              </p>
            ))
          ) : (
            <p className="hint">{p.status === 'image' ? t('pv.imagePageLong') : t('pv.emptyPage')}</p>
          )}
        </section>
      ))}
    </div>
  );
}
