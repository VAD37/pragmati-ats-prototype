import { useEffect, useRef, useState } from 'react';
import { isKey, t } from '../i18n';
import { Loading } from '../ui/kit';

interface EventRow { id: number; ts: string; tenant: string; event: string; props: Record<string, unknown>; metrics: string[] }
function result(e: EventRow) {
  const ms = e.props.elapsed_ms ?? e.props.ms;
  const measured = typeof ms === 'number' ? t('insp.elapsed', {n:ms}) : '';
  const count = typeof e.props.count === 'number' ? t('insp.countResult', {n:e.props.count}) : '';
  const key = `insp.metric.${e.event}`;
  const metric = isKey(key) ? t(key) : e.metrics.find(m => m.startsWith('KPI.')) || e.metrics[0];
  return [metric, measured || count || e.props.change].filter(Boolean).join(' · ');
}

export function Events() {
  const [items, setItems] = useState<EventRow[]>([]);
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const cursor = useRef(0);
  useEffect(() => {
    const cancel = new AbortController();
    let timer: number;
    async function poll() {
      try {
        const r = await fetch(`/api/telemetry/stream?since=${cursor.current}&limit=100`, {signal:cancel.signal,
          credentials:'same-origin', headers:{'X-Requested-With':'app', 'X-Background':'1'}});
        if (!r.ok) { setError(t('insp.err', {code:r.status})); return; }
        const b: {items: EventRow[]; cursor: number} = await r.json();
        if (cancel.signal.aborted) return;
        if (b.items.length) setItems(old => [...b.items.slice().reverse(), ...old].slice(0,300));
        cursor.current = b.cursor;
        setReady(true);
        setError('');
        timer = window.setTimeout(poll, 2000);
      } catch { if (!cancel.signal.aborted) setError(t('insp.err', {code:0})); }
    }
    void poll();
    return () => {cancel.abort(); clearTimeout(timer);};
  }, [attempt]);
  return <>
    {error && <p role="alert">{error} <button onClick={() => setAttempt(n => n+1)}>{t('common.retry')}</button></p>}
    {!ready && !error && <Loading rows={3}/>}
    {ready && <div className="insp-tools">{t('insp.count', {n: items.length})} <button onClick={() => setItems([])}>{t('insp.clear')}</button></div>}
    {ready && !items.length && <p>{t('insp.empty')}</p>}
    {items.map(e => {
      const key = `insp.event.${e.event}`;
      return <details key={e.id} className="insp-row">
        <summary><strong>{isKey(key) ? t(key) : e.event}</strong>
          <span>{e.tenant} · <time dateTime={e.ts}>{e.ts.slice(11,19)} UTC</time></span>
          <span>{result(e)}</span></summary>
        <pre>{JSON.stringify(e,null,2)}</pre>
      </details>;
    })}
  </>;
}
