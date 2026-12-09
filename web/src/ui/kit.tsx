import { Link } from 'react-router-dom';
import { CloseButton } from './CloseButton';
import { createPortal } from 'react-dom';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import type { Band, Result, Run, Stage } from '../api/types';
import { HttpError, inBackground } from '../api/client';
import { Num } from './motion';
import { Icon, type IconName } from './Icon';
import { getLang, isKey, locale, t, type Key } from '../i18n';

// ---------- words: one name for one thing ----------
// Each label is read from the dictionary when used (i18n), so a language change shows at once.
function words(keys: readonly string[], prefix: string): Record<string, string> {
  const o: Record<string, string> = {};
  for (const k of keys) Object.defineProperty(o, k, { get: () => t(keyOf(`${prefix}.${k}`)), enumerable: true });
  return o;
}
// Every key the dictionary has; a missing one reads blank.
const keyOf = (k: string): Key => (isKey(k) ? k : 'common.unknown');
export const BAND_LABEL = words(['strong', 'good', 'partial', 'low'] as const, 'band');
export const BAND_HINT = words(['strong', 'good', 'partial', 'low'] as const, 'bandHint');
export const RESULT_LABEL = words(['met', 'likely', 'partly', 'not_found', 'not_checked'] as const, 'result');
const STAGE_KEYS = ['received', 'read', 'identity_hidden', 'screened', 'done'] as const;
const STAGE_NAMES = words(STAGE_KEYS, 'stage');
export const STAGES: { key: keyof Run['stages']; label: string }[] = STAGE_KEYS.map((key) => ({
  key,
  get label() {
    return STAGE_NAMES[key];
  },
}));
export const STAGE_LABEL = words(['receiving', 'received', 'read', 'identity_hidden', 'screened', 'done'] as const, 'stageNow');
export const KIND_LABEL = words(['upload', 'rescreen', 'reapply', 'golden', 'eval'] as const, 'runKind');
export const STATUS_LABEL = words(['running', 'done', 'failed', 'stopped'] as const, 'runStatus');
export const DECISION_LABEL: Record<string, string> = words(['pass', 'hold', 'reject'] as const, 'decision');

// ---------- formatters ----------
export function ago(isoTime: string | null | undefined, now = Date.now()) {
  if (!isoTime) return '';
  const rtf = new Intl.RelativeTimeFormat(getLang(), { numeric: 'auto' });
  const s = (Date.parse(isoTime) - now) / 1000;
  const a = Math.abs(s);
  if (a < 45) return t('time.justNow');
  if (a < 3600) return rtf.format(Math.round(s / 60), 'minute');
  if (a < 86400) return rtf.format(Math.round(s / 3600), 'hour');
  return rtf.format(Math.round(s / 86400), 'day');
}
export const when = (x: string) => new Date(x).toLocaleString(locale(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
export const day = (x: string) => new Date(x).toLocaleDateString(locale(), { day: 'numeric', month: 'short', year: 'numeric' });
export const usd = (n: number, digits = 2) => `$${n.toFixed(digits)}`;
export const usdSmall = (n: number) => (n === 0 ? '$0.00' : n < 1 ? `$${n.toFixed(4)}` : `$${n.toFixed(2)}`);
export const duration = (a: string, b: string | null) => {
  if (!b) return '';
  const s = Math.max(0, Math.round((Date.parse(b) - Date.parse(a)) / 1000));
  return s < 60 ? t('ops.dur.s', { s }) : s < 3600 ? t('ops.dur.ms', { m: Math.floor(s / 60), s: s % 60 }) : t('ops.dur.hm', { h: Math.floor(s / 3600), m: Math.round((s % 3600) / 60) });
};
export const mb = (b: number) => (b < 1024 * 1024 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1024 / 1024).toFixed(1)} MB`);
/** English-only count with a noun, for screens not yet in the dictionary; translated screens use `tn`. */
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
    <div className="panel panel-pad" aria-busy="true" aria-label={t('common.loading')}>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="skel" style={{ width: `${[88, 64, 76, 58][i % 4]}%`, marginTop: i ? 14 : 0 }} />
      ))}
    </div>
  );
}
export function Empty({ title, children, action, icon = 'inbox' }: { title: string; children?: ReactNode; action?: ReactNode; icon?: IconName }) {
  return (
    <div className="panel state">
      <span className="state-ico" aria-hidden="true">
        <Icon name={icon} size={22} />
      </span>
      <h2>{title}</h2>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}
export function Failed({ error, retry, back }: { error: HttpError; retry?: () => void; back?: { to: string; label: string } }) {
  return (
    <div className="panel state error" role="alert">
      <span className="state-ico" aria-hidden="true">
        <Icon name="alert" size={22} />
      </span>
      <h2>{error.status === 404 ? t('state.notFound') : t('state.failed')}</h2>
      <p>{error.status === 404 ? t('state.notFoundLong') : error.message}</p>
      {error.status === 404 && (
        <Link className="btn" to={back?.to || '/'}>
          {back?.label || t('state.home')}
        </Link>
      )}
      {retry && error.status !== 404 && (
        <button className="btn" onClick={retry}>
          {t('common.retry')}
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
  if (!band) return <span className="band none">{t('result.not_checked')}</span>;
  return (
    <span className={`band ${band}${person ? ' person' : ''}`} title={BAND_HINT[band]}>
      {BAND_LABEL[band]}
    </span>
  );
}
export function Mark({ r }: { r: Result }) {
  // Drawn marks, not glyphs: met a check, short a dash, likely a wave, not found a cross, not checked a question mark.
  const sym = r === 'met' ? 'check' : r === 'likely' ? 'wave' : r === 'partly' ? 'minus' : r === 'not_found' ? 'close' : 'question';
  return (
    <span className={`mark ${r}`} role="img" aria-label={t(`ql.res.${r}`)} title={t(`ql.res.${r}`)}>
      <Icon name={sym} size={14} weight={2.75} />
    </span>
  );
}
export function MiniBar({ b }: { b: { strong: number; good: number; partial: number; low: number } }) {
  const sum = b.strong + b.good + b.partial + b.low;
  if (!sum) return <span className="hint">{t('jobs.noCvs')}</span>;
  return (
    <span className="mini" title={t('jobs.mini', { strong: b.strong, good: b.good, partial: b.partial, low: b.low })}>
      {(['strong', 'good', 'partial', 'low'] as const).map((k) => (b[k] ? <i key={k} className={k} style={{ width: `${(b[k] / sum) * 100}%` }} /> : null))}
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
    <div className={`track${small ? ' small' : ''}`} role="list" aria-label={t('run.stages')}>
      {STAGES.map((s) => (
        <div key={s.key} className={`st${s.key === now ? ' now' : ''}`} role="listitem">
          <span className="l">{s.label}</span>
          <span className="n num">
            <Num value={run.stages[s.key]} />
            <span className="muted" style={{ fontWeight: 400 }}>
              {' '}
              {t('common.ofN', { n: total })}
            </span>
          </span>
          <span className="fill" style={{ width: `${(run.stages[s.key] / total) * 100}%` }} />
        </div>
      ))}
    </div>
  );
}

/** The five stages as table cells: CVs that passed each, out of all files in the run. */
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
        {t('pager.range', { a: offset + 1, b: Math.min(total, offset + limit), n: total })}
      </span>
      <button className="btn small" disabled={offset === 0} onClick={() => onPage(Math.max(0, offset - limit))}>
        {t('pager.prev')}
      </button>
      <button className="btn small" disabled={offset + limit >= total} onClick={() => onPage(offset + limit)}>
        {t('pager.next')}
      </button>
    </div>
  );
}

// ---------- menu: from a button or a right click ----------
export type MenuItem = { label: string; onPick?: () => void; disabled?: boolean; note?: string; danger?: boolean } | 'sep';
export function Menu({ x, y, items, onClose, label }: { x: number; y: number; items: MenuItem[]; onClose: () => void; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ x, y });
  // Opened from a menu button (aria-haspopup="menu", focused by the click or the key): the menu's right edge lines up with
  // the button's right edge, below it, or above it when there is no room below. From a right click: at the pointer.
  const [opener] = useState(() => {
    const a = document.activeElement;
    return a instanceof HTMLElement && a.getAttribute('aria-haspopup') === 'menu' ? a : null;
  });
  useLayoutEffect(() => {
    const el = ref.current!;
    const r = el.getBoundingClientRect();
    const b = opener?.getBoundingClientRect();
    if (b) {
      const below = b.bottom + 4 + r.height <= window.innerHeight - 8;
      setPos({ x: Math.max(8, Math.min(b.right - r.width, window.innerWidth - r.width - 8)), y: below ? b.bottom + 4 : Math.max(8, b.top - r.height - 4) });
    } else setPos({ x: Math.max(8, Math.min(x, window.innerWidth - r.width - 8)), y: Math.max(8, Math.min(y, window.innerHeight - r.height - 8)) });
    (el.querySelector('button:not(:disabled)') as HTMLButtonElement | null)?.focus({ preventScroll: true });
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
  // In a portal on <body>: a transformed ancestor (the page's rise) would make `position: fixed` scroll with it.
  return createPortal(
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
    </div>,
    document.body,
  );
}

const FOCUSABLE = 'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';
/** A dialog keeps focus inside while it is open (Tab and Shift+Tab wrap), closes on Escape, and gives focus back to what opened it. */
/** `modal`: Escape and a click on the dimmed page do not close it; only its own buttons do (a dialog that shows something once, or is busy). */
export function Dialog({ title, children, onClose, footer, modal }: { title: string; children: ReactNode; onClose: () => void; footer: ReactNode; modal?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose; // a new onClose each render must not move focus again
  const hold = useRef(!!modal);
  hold.current = !!modal;
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const box = ref.current;
    (box?.querySelector('textarea, input, select') as HTMLElement | null ?? (box?.querySelector('footer button') as HTMLElement | null) ?? box)?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        if (!hold.current) close.current();
      }
      if (e.key !== 'Tab' || !box) return;
      const els = [...box.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((x) => x.offsetParent !== null || x === document.activeElement);
      if (!els.length) {
        e.preventDefault();
        return;
      }
      const first = els[0];
      const last = els[els.length - 1];
      const at = document.activeElement;
      if (e.shiftKey && (at === first || !box.contains(at))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (at === last || !box.contains(at))) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', key, true);
    // The page behind a dialog is not reachable or counted: inert on every other child of <body> (restored on close).
    const scrim = box?.closest('.scrim');
    const behind = [...document.body.children].filter((x): x is HTMLElement => x instanceof HTMLElement && x !== scrim && !x.hasAttribute('inert') && !x.classList.contains('toasts'));
    behind.forEach((x) => x.setAttribute('inert', ''));
    return () => {
      window.removeEventListener('keydown', key, true);
      behind.forEach((x) => x.removeAttribute('inert'));
      if (prev && document.contains(prev)) prev.focus();
    };
  }, []);
  return createPortal(
    <div className="scrim" onMouseDown={(e) => e.target === e.currentTarget && !hold.current && close.current()}>
      <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="dlg-title" ref={ref} tabIndex={-1}>
        <header>
          <h2 id="dlg-title">{title}</h2>
          {!modal && <CloseButton onClick={() => close.current()} label={t('common.close')} testId="dialog-close" />}
        </header>
        <div className="body">{children}</div>
        <footer>{footer}</footer>
      </div>
    </div>,
    document.body,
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

/** Tabs for views of one thing (DESIGN.md "Tabs"): text with an underline, arrow keys move, the count after the word. */
export function Tabs<T extends string>({ items, value, onChange, label }: { items: { id: T; label: string; n?: number; testId?: string }[]; value: T; onChange: (v: T) => void; label: string }) {
  const key = (e: React.KeyboardEvent, i: number) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const next = items[(i + (e.key === 'ArrowRight' ? 1 : -1) + items.length) % items.length];
    onChange(next.id);
    const box = e.currentTarget.parentElement;
    box?.querySelector<HTMLElement>(`[data-tab="${next.id}"]`)?.focus();
  };
  return (
    <div className="tabs" role="tablist" aria-label={label}>
      {items.map((x, i) => (
        <button key={x.id} role="tab" type="button" data-tab={x.id} data-testid={x.testId} aria-selected={x.id === value} tabIndex={x.id === value ? 0 : -1} onClick={() => onChange(x.id)} onKeyDown={(e) => key(e, i)}>
          {x.label}
          {x.n !== undefined && <span className="tab-n num">{x.n}</span>}
        </button>
      ))}
    </div>
  );
}
