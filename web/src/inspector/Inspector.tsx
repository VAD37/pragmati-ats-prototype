// FDE Inspector drawer v0: the structured telemetry of the signed-in tenant as raw JSON, newest first, each row with its
// metric tags. Toggle: the button or the `i` key. Admin and recruiter only; never mounted on a guest page (the shell is
// for signed-in users). Reads GET /api/telemetry/stream with a `since` cursor every 2 s while open.
// Tabs: "Events" now; a "Controls" tab (kill-switch, fault injection) is added to TABS later, nothing else changes.
import { useCallback, useEffect, useRef, useState } from 'react';
import { t } from '../i18n';
import './inspector.css';

type Item = { id: number; ts: string; tenant: string; role: string; event: string; flow: string; step: string; props: Record<string, unknown>; metrics: string[] };
const ROLES = ['admin']; // U6: a recruiter never sees AI cost, model or row ids, so the drawer is admin only
const KEEP = 300;
const TABS = [{ id: 'events', label: 'insp.tab.events' as const }];

export function Inspector({ role }: { role: string }) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState('events');
  const [items, setItems] = useState<Item[]>([]);
  const [err, setErr] = useState('');
  const [dialog, setDialog] = useState(false); // a dialog (.scrim) is open: the button steps aside
  const dead = useRef(false); // the stream answered 401/403: stop polling
  const cursor = useRef(0);
  const allowed = ROLES.includes(role);

  useEffect(() => {
    if (!allowed) return;
    const key = (e: KeyboardEvent) => {
      const t = e.target instanceof HTMLElement ? e.target : null;
      if (e.key !== 'i' || e.ctrlKey || e.metaKey || e.altKey) return;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      setOpen((o) => !o);
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [allowed]);

  const poll = useCallback(async () => {
    try {
      const r = await fetch(`/api/telemetry/stream?since=${cursor.current}&limit=100`, {
        credentials: 'same-origin',
        headers: { 'X-Requested-With': 'app', 'X-Background': '1' },
      });
      if (r.status === 401 || r.status === 403) dead.current = true;
      if (!r.ok) return setErr(t('insp.err', { code: r.status }));
      const b: { items: Item[]; cursor: number } = await r.json();
      setErr('');
      if (b.items.length) setItems((old) => [...b.items.slice().reverse(), ...old].slice(0, KEEP));
      cursor.current = b.cursor;
    } catch {
      setErr(t('insp.err', { code: 0 }));
    }
  }, []);

  useEffect(() => {
    if (!allowed || !open) return;
    void poll();
    const timer = setInterval(() => {
      if (dead.current) clearInterval(timer);
      else void poll();
    }, 2000);
    return () => clearInterval(timer);
  }, [allowed, open, poll]);

  useEffect(() => {
    if (!allowed) return;
    const look = () => setDialog(!!document.querySelector('.scrim'));
    look();
    const mo = new MutationObserver(look);
    mo.observe(document.body, { childList: true, subtree: true });
    return () => mo.disconnect();
  }, [allowed]);

  if (!allowed) return null;
  return (
    <>
      <button className="insp-btn" hidden={dialog} aria-label={t('insp.open')} title={t('insp.open')} onClick={() => setOpen((o) => !o)}>
        i
      </button>
      {open && (
        <aside className="insp" aria-label={t('insp.title')}>
          <div className="insp-head">
            <b>{t('insp.title')}</b>
            <span className="t">{t('insp.count', { n: items.length })}{err ? ` · ${err}` : ''}</span>
            <button className="btn ghost" onClick={() => setItems([])}>{t('insp.clear')}</button>
            <button className="btn ghost" aria-label={t('insp.close')} onClick={() => setOpen(false)}>x</button>
          </div>
          <div className="insp-tabs" role="tablist">
            {TABS.map((x) => (
              <button key={x.id} role="tab" aria-selected={tab === x.id} onClick={() => setTab(x.id)}>{t(x.label)}</button>
            ))}
          </div>
          {tab === 'events' && (
            <div className="insp-list">
              {items.length === 0 && <div className="insp-empty">{t('insp.empty')}</div>}
              {items.map((e) => (
                <div className="insp-row" key={e.id}>
                  <header>
                    <b>{e.event}</b>
                    <span>{e.ts.slice(11, 19)}</span>
                    <span>{e.step}</span>
                  </header>
                  <div className="insp-chips">{e.metrics.map((m) => <span key={m}>{m}</span>)}</div>
                  <pre>{JSON.stringify({ ts: e.ts, tenant: e.tenant, role: e.role, event: e.event, flow: e.flow, step: e.step, props: e.props, metrics: e.metrics })}</pre>
                </div>
              ))}
            </div>
          )}
        </aside>
      )}
    </>
  );
}
