// FDE Inspector drawer v0: the structured telemetry of the signed-in tenant as raw JSON, newest first, each row with its
// metric tags. Toggle: the button or the `i` key. Admin and recruiter only; never mounted on a guest page (the shell is
// for signed-in users). Reads GET /api/telemetry/stream with a `since` cursor every 2 s while open.
// Tabs: "Events" now; a "Controls" tab (kill-switch, fault injection) is added to TABS later, nothing else changes.
import { useCallback, useEffect, useRef, useState } from 'react';
import './inspector.css';

type Item = { id: number; ts: string; tenant: string; role: string; event: string; flow: string; step: string; props: Record<string, unknown>; metrics: string[] };
const ROLES = ['admin', 'recruiter'];
const KEEP = 300;
const TABS = [{ id: 'events', label: 'Events' }];

export function Inspector({ role }: { role: string }) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState('events');
  const [items, setItems] = useState<Item[]>([]);
  const [err, setErr] = useState('');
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
      if (!r.ok) return setErr(`stream ${r.status}`);
      const b: { items: Item[]; cursor: number } = await r.json();
      setErr('');
      if (b.items.length) setItems((old) => [...b.items.slice().reverse(), ...old].slice(0, KEEP));
      cursor.current = b.cursor;
    } catch {
      setErr('stream unreachable');
    }
  }, []);

  useEffect(() => {
    if (!allowed || !open) return;
    void poll();
    const t = setInterval(() => void poll(), 2000);
    return () => clearInterval(t);
  }, [allowed, open, poll]);

  if (!allowed) return null;
  return (
    <>
      <button className="insp-btn" aria-label="FDE Inspector (i)" title="FDE Inspector (i)" onClick={() => setOpen((o) => !o)}>
        i
      </button>
      {open && (
        <aside className="insp" aria-label="FDE Inspector">
          <div className="insp-head">
            <b>FDE Inspector</b>
            <span className="t">{items.length} events{err ? ` · ${err}` : ''}</span>
            <button className="btn ghost" onClick={() => setItems([])}>Clear</button>
            <button className="btn ghost" aria-label="Close" onClick={() => setOpen(false)}>x</button>
          </div>
          <div className="insp-tabs" role="tablist">
            {TABS.map((x) => (
              <button key={x.id} role="tab" aria-selected={tab === x.id} onClick={() => setTab(x.id)}>{x.label}</button>
            ))}
          </div>
          {tab === 'events' && (
            <div className="insp-list">
              {items.length === 0 && <div className="insp-empty">No events yet. Act on a screen.</div>}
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
