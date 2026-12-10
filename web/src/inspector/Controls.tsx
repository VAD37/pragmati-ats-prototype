import { useEffect, useState } from 'react';
import { aiControl, type ControlChange, type Fault } from '../api/admin';
import { locale, t } from '../i18n';
import { useMe } from '../session';
import { Failed, Loading, usdSmall, useLoad } from '../ui/kit';

const faults: Fault[] = ['none', 'timeout', 'invalid', 'low_confidence'];
type Row = 'ai.enabled' | 'ai.fault' | 'ai.budget_usd_month';

function until(value: string | null, now: number) {
  if (!value) return '';
  const ends = new Date(value);
  return t('insp.until', { time: ends.toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' }),
    n: Math.max(0, Math.ceil((ends.getTime() - now) / 60000)) });
}

export function Controls({ onEvents }: { onEvents: () => void }) {
  const client = useMe().client.name;
  const load = useLoad(aiControl.get, []);
  const control = load.data;
  const [minutes, setMinutes] = useState(15);
  const [budget, setBudget] = useState('');
  const [now, setNow] = useState(Date.now);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ row: Row; message: string; logged?: boolean }>();
  useEffect(() => {
    if (!control || busy) return;
    const expiry = [control.off_until, control.fault_until].flatMap(v => v ? [Date.parse(v)] : []);
    if (!expiry.length) return;
    const timer = window.setInterval(() => {
      const tick = Date.now();
      setNow(tick);
      if (tick >= Math.min(...expiry)) { window.clearInterval(timer); load.reload(); }
    }, 1000);
    return () => clearInterval(timer);
  }, [control, busy, load.reload]);
  if (load.error) return <Failed error={load.error} retry={load.reload}/>;
  if (!control) return <Loading rows={3}/>;
  async function save(row: Row, change: ControlChange, value: string) {
    setBusy(true);
    setNotice({row, message: t('insp.saving')});
    try {
      load.set(await aiControl.put(change));
      setBudget('');
      setNow(Date.now());
      setNotice({row, message: t('insp.logged', {key: row, value}), logged: true});
    } catch (e) {
      setNotice({row, message: e instanceof Error ? e.message : t('state.failed')});
    } finally { setBusy(false); }
  }
  const status = (row: Row) => notice?.row === row && <p role="status">{notice.message} {notice.logged && <button onClick={onEvents}>{t('insp.tab.events')}</button>}</p>;
  const amount = control.tenant_budget;
  return <>
    <p className="insp-status">{t(`insp.screen.${control.screening}`)}</p>
    <section><h3>{t('insp.switch', {client})}</h3>
      <button disabled={busy || load.loading} role="switch" aria-checked={control.enabled}
        onClick={() => save('ai.enabled', {enabled: !control.enabled, minutes}, control.enabled ? 'off' : 'on')}>
        {t(control.enabled ? 'insp.on' : 'insp.off')}</button> {until(control.off_until, now)}
      <label>{t('insp.duration')} <select value={minutes} onChange={e => setMinutes(Number(e.target.value))}>
        {[5,15,30,60].map(n => <option key={n} value={n}>{t('insp.minutes', {n})}</option>)}</select></label>
      {status('ai.enabled')}
    </section>
    <section><h3>{t('insp.failure')}</h3>
      <div className="insp-actions">{faults.map(f => <button key={f} aria-pressed={control.fault === f}
        disabled={!control.faults_allowed || busy || load.loading} onClick={() => save('ai.fault', {fault: f, minutes}, f)}>{t(`insp.fault.${f}`)}</button>)}</div>
      {!control.faults_allowed && <p>{t('insp.disabled')}</p>}
      {control.fault_until && <p>{until(control.fault_until, now)}</p>}{status('ai.fault')}
    </section>
    <section><h3>{t('insp.budget')}</h3>
      <p>{t('insp.spend', {spent: usdSmall(amount.spent_usd), budget: usdSmall(amount.budget_usd), calls: amount.calls})} · {t(amount.source === 'default' ? 'insp.default' : 'insp.custom')}</p>
      {amount.held_usd > 0 && <p>{t('insp.heldUsd', {held: usdSmall(amount.held_usd)})}</p>}
      <form onSubmit={e => { e.preventDefault(); void save('ai.budget_usd_month', {budget_usd_month: Number(budget)}, budget); }}>
        <label>{t('insp.limit')} <input type="number" required step="any" value={budget} placeholder={String(amount.budget_usd)} onChange={e => setBudget(e.target.value)}/></label>
        <button disabled={busy || load.loading || budget === ''}>{t('insp.save')}</button>
      </form>{status('ai.budget_usd_month')}
    </section>
  </>;
}
