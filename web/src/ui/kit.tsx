import { Link } from 'react-router-dom';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import type { Band, Result, Run, Stage } from '../api/types';
import { HttpError, inBackground } from '../api/client';
import { Num } from './motion';

// ---------- words: one name for one thing ----------
export const BAND_LABEL: Record<Band, string> = { strong: 'Strong fit', good: 'Good fit', partial: 'Partial fit', low: 'Low fit' };
export const BAND_HINT: Record<Band, string> = {
  strong: 'All must-haves met, and half or more of the nice-to-haves',
  good: 'All must-haves met, fewer nice-to-haves',
  partial: 'A must-have only partly met',
  low: 'A must-have not found in the CV',
};
export const RESULT_LABEL: Record<Result, string> = { met: 'Met', partly: 'Partly met', not_found: 'Not found', not_checked: 'Not checked' };
export const STAGES: { key: keyof Run['stages']; label: string }[] = [
  { key: 'received', label: 'Received' },
  { key: 'read', label: 'Read' },
  { key: 'identity_hidden', label: 'Identity hidden' },
  { key: 'screened', label: 'Screened' },
  { key: 'done', label: 'Done' },
];
export const STAGE_LABEL: Record<Stage, string> = { receiving: 'Receiving files', received: 'Received', read: 'Reading', identity_hidden: 'Hiding identity', screened: 'Screening', done: 'Done' };
export const KIND_LABEL: Record<Run['kind'], string> = {
  upload: 'CV upload',
  rescreen: 'Screen again',
  reapply: 'Held CVs on a new job',
  golden: 'AI check: golden set',
  eval: 'AI check round',
};
export const STATUS_LABEL: Record<Run['status'], string> = { running: 'Running', done: 'Done', failed: 'Failed', stopped: 'Stopped' };
export const DECISION_LABEL: Record<string, string> = { pass: 'Passed', hold: 'On hold', reject: 'Rejected' };

// ---------- formatters ----------
const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
export function ago(isoTime: string | null | undefined, now = Date.now()) {
  if (!isoTime) return '';
  const s = (Date.parse(isoTime) - now) / 1000;
  const a = Math.abs(s);
  if (a < 45) return 'just now';
  if (a < 3600) return rtf.format(Math.round(s / 60), 'minute');
  if (a < 86400) return rtf.format(Math.round(s / 3600), 'hour');
  return rtf.format(Math.round(s / 86400), 'day');
}
export const when = (t: string) => new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
export const day = (t: string) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
export const usd = (n: number, digits = 2) => `$${n.toFixed(digits)}`;
export const usdSmall = (n: number) => (n === 0 ? '$0.00' : n < 1 ? `$${n.toFixed(4)}` : `$${n.toFixed(2)}`);
export const duration = (a: string, b: string | null) => {
  if (!b) return '';
  const s = Math.max(0, Math.round((Date.parse(b) - Date.parse(a)) / 1000));
  return s < 60 ? `${s} s` : s < 3600 ? `${Math.floor(s / 60)} min ${s % 60} s` : `${Math.floor(s / 3600)} h ${Math.round((s % 3600) / 60)} min`;
};
export const mb = (b: number) => (b < 1024 * 1024 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1024 / 1024).toFixed(1)} MB`);
export const plural = (n: number, one: string, many = one + 's') => `${n.toLocaleString('en')} ${n === 1 ? one : many}`;

// ---------- data loading: the four states ----------
export type Load<T> = { data: T | null; error: HttpError | null; loading: boolean; reload: () => void; set: (t: T) => void };
export function useLoad<T>(fn: () => Promise<T>, deps: unknown[]): Load<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<HttpError | null>(null);
  const [loading, setLoading] = useState(true);
  const [n, setN] = useState(0);
  useEffect(() => {
    let live = true;
    setLoading(true);
    setError(null);
    fn().then(
      (d) => live && (setData(d), setLoading(false)),
      (e) => live && (setError(e instanceof HttpError ? e : new HttpError(0, 'client', String(e))), setLoading(false)),
    );
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, n]);
  return { data, error, loading, reload: useCallback(() => setN((x) => x + 1), []), set: setData };
}

/** Polls while `on` is true, every `ms`. Stops when the tab is hidden. Never loops on errors. */
export function usePoll(on: boolean, ms: number, fn: () => void) {
  const f = useRef(fn);
  f.current = fn;
  useEffect(() => {
    if (!on) return;
    const t = setInterval(() => {
      if (document.visibilityState === 'visible') inBackground(() => f.current());
    }, ms);
    return () => clearInterval(t);
  }, [on, ms]);
}

export function Loading({ rows = 4 }: { rows?: number }) {
  return (
    <div className="panel panel-pad" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="skel" style={{ width: `${90 - i * 12}%`, marginTop: i ? 12 : 0 }} />
      ))}
    </div>
  );
}
export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="panel state">
      <h2>{title}</h2>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}
export function Failed({ error, retry, back }: { error: HttpError; retry?: () => void; back?: { to: string; label: string } }) {
  return (
    <div className="panel state error" role="alert">
      <h2>{error.status === 404 ? 'Nothing found.' : 'This did not load.'}</h2>
      <p>{error.status === 404 ? 'It may have been removed, or it is outside what you can see.' : error.message}</p>
      {error.status === 404 && (
        <Link className="btn" to={back?.to || '/'}>
          {back?.label || 'Go to Home'}
        </Link>
      )}
      {retry && error.status !== 404 && (
        <button className="btn" onClick={retry}>
          Try again
        </button>
      )}
    </div>
  );
}
/** Renders the four states for one load. */
export function Show<T>({ load, empty, children, rows }: { load: Load<T>; empty?: (d: T) => ReactNode | null; children: (d: T) => ReactNode; rows?: number }) {
  if (load.error) return <Failed error={load.error} retry={load.reload} />;
  if (load.data === null) return <Loading rows={rows} />;
  const e = empty?.(load.data);
  if (e) return <>{e}</>;
  return <>{children(load.data)}</>;
}

// ---------- small parts ----------
export function BandChip({ band, person }: { band: Band | null; person?: boolean }) {
  if (!band) return <span className="band none">Not checked</span>;
  return (
    <span className={`band ${band}${person ? ' person' : ''}`} title={BAND_HINT[band]}>
      {BAND_LABEL[band]}
    </span>
  );
}
export function Mark({ r }: { r: Result }) {
  const sym = r === 'met' ? '✓' : r === 'partly' ? '½' : r === 'not_found' ? '✕' : '?';
  return (
    <span className={`mark ${r}`} aria-label={RESULT_LABEL[r]} title={RESULT_LABEL[r]}>
      {sym}
    </span>
  );
}
export function MiniBar({ b }: { b: { strong: number; good: number; partial: number; low: number } }) {
  const t = b.strong + b.good + b.partial + b.low;
  if (!t) return <span className="hint">No CVs yet</span>;
  return (
    <span className="mini" title={`${b.strong} strong, ${b.good} good, ${b.partial} partial, ${b.low} low`}>
      {(['strong', 'good', 'partial', 'low'] as const).map((k) => (b[k] ? <i key={k} className={k} style={{ width: `${(b[k] / t) * 100}%` }} /> : null))}
    </span>
  );
}
export function RunDot({ status }: { status: Run['status'] }) {
  return (
    <span className="pill-run">
      <span className={`dot ${status}`} />
      {STATUS_LABEL[status]}
    </span>
  );
}
export function Track({ run, small }: { run: Run; small?: boolean }) {
  const total = Math.max(1, run.total);
  // While a run runs, the first stage not yet full is the one moving: it is marked and its bar is striped.
  const now = run.status === 'running' ? STAGES.find((s) => run.stages[s.key] < run.total)?.key : undefined;
  return (
    <div className={`track${small ? ' small' : ''}`} role="list" aria-label="Stages">
      {STAGES.map((s) => (
        <div key={s.key} className={`st${s.key === now ? ' now' : ''}`} role="listitem">
          <span className="l">{s.label}</span>
          <span className="n num">
            <Num value={run.stages[s.key]} />
            <span className="muted" style={{ fontWeight: 400 }}>
              {' '}
              of {total}
            </span>
          </span>
          <span className="fill" style={{ width: `${(run.stages[s.key] / total) * 100}%` }} />
        </div>
      ))}
    </div>
  );
}

/** The five stages as table cells: CVs that passed each, of all files in the run. */
export function StageCells({ run }: { run: Run }) {
  const total = Math.max(1, run.total);
  return (
    <>
      {STAGES.map((s) => (
        <td key={s.key} className="stcell num">
          {run.stages[s.key]}
          <span className="stbar">
            <i style={{ width: `${(run.stages[s.key] / total) * 100}%` }} />
          </span>
        </td>
      ))}
    </>
  );
}

export function Pager({ total, offset, limit, onPage }: { total: number; offset: number; limit: number; onPage: (o: number) => void }) {
  if (total <= limit) return null;
  return (
    <div className="pager">
      <span className="num">
        {offset + 1} to {Math.min(total, offset + limit)} of {total}
      </span>
      <button className="btn small" disabled={offset === 0} onClick={() => onPage(Math.max(0, offset - limit))}>
        Previous
      </button>
      <button className="btn small" disabled={offset + limit >= total} onClick={() => onPage(offset + limit)}>
        Next
      </button>
    </div>
  );
}

// ---------- menu: from a button or a right click ----------
export type MenuItem = { label: string; onPick?: () => void; disabled?: boolean; note?: string; danger?: boolean } | 'sep';
export function Menu({ x, y, items, onClose, label }: { x: number; y: number; items: MenuItem[]; onClose: () => void; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ x, y });
  useLayoutEffect(() => {
    const el = ref.current!;
    const r = el.getBoundingClientRect();
    setPos({ x: Math.min(x, window.innerWidth - r.width - 8), y: Math.min(y, window.innerHeight - r.height - 8) });
    (el.querySelector('button:not(:disabled)') as HTMLButtonElement | null)?.focus();
  }, [x, y]);
  useEffect(() => {
    const down = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) onClose();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const bs = [...(ref.current?.querySelectorAll('button:not(:disabled)') || [])] as HTMLButtonElement[];
        const i = bs.indexOf(document.activeElement as HTMLButtonElement);
        bs[(i + (e.key === 'ArrowDown' ? 1 : -1) + bs.length) % bs.length]?.focus();
      }
    };
    window.addEventListener('mousedown', down);
    window.addEventListener('keydown', key);
    window.addEventListener('scroll', onClose, true);
    return () => {
      window.removeEventListener('mousedown', down);
      window.removeEventListener('keydown', key);
      window.removeEventListener('scroll', onClose, true);
    };
  }, [onClose]);
  return (
    <div className="menu" ref={ref} role="menu" aria-label={label} style={{ left: pos.x, top: pos.y }}>
      {items.map((it, i) =>
        it === 'sep' ? (
          <div key={i} className="sep" />
        ) : (
          <button
            key={i}
            role="menuitem"
            disabled={it.disabled}
            className={it.danger ? 'danger' : ''}
            onClick={() => {
              onClose();
              it.onPick?.();
            }}
          >
            <span>{it.label}</span>
            {it.note && <span className="k">{it.note}</span>}
          </button>
        ),
      )}
    </div>
  );
}

export function Dialog({ title, children, onClose, footer }: { title: string; children: ReactNode; onClose: () => void; footer: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    (ref.current?.querySelector('textarea, input, select, button') as HTMLElement | null)?.focus();
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('keydown', key);
      prev?.focus?.();
    };
  }, [onClose]);
  return (
    <div className="scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="dlg-title" ref={ref}>
        <header>
          <h2 id="dlg-title">{title}</h2>
        </header>
        <div className="body">{children}</div>
        <footer>{footer}</footer>
      </div>
    </div>
  );
}

let toastSet: ((s: string | null) => void) | null = null;
export function toast(s: string) {
  toastSet?.(s);
}
export function Toaster() {
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    toastSet = setMsg;
    return () => {
      toastSet = null;
    };
  }, []);
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(null), 3500);
    return () => clearTimeout(t);
  }, [msg]);
  return msg ? (
    <div className="toast" role="status">
      {msg}
    </div>
  ) : null;
}
