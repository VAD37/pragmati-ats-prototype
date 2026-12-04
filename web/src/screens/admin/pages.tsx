import { Link, NavLink } from 'react-router-dom';
import { admin, type NumberRow, type Ops } from '../../api/admin';
import { Empty, Failed, Loading, KIND_LABEL, Show, usdSmall, usePoll, useLoad, when } from '../../ui/kit';
import { Num } from '../../ui/motion';
import { eventWord } from '../../ui/words';
import { AiMode } from '../../ui/AiMode';
import { aiRun } from '../../api/aicalls';
import { useSession } from '../../session';
import { t, tn } from '../../i18n';
import { ReceiptCounts } from './Erase';
import './admin.css';

// P2 (operations), P3 (the numbers panel) and step 17 (erasure receipts): three pages under one tab bar.
// The page reads; nothing here changes anything except by the erase dialog elsewhere.

function Tabs() {
  return (
    <nav className="seg libtabs" aria-label={t('ops.tabs')} style={{ marginBottom: 'var(--sp-4)' }}>
      {[
        ['/ops', t('ops.tab.ops')],
        ['/numbers', t('ops.tab.numbers')],
        ['/erasures', t('ops.tab.erasures')],
      ].map(([to, label]) => (
        <NavLink key={to} to={to} className={({ isActive }) => (isActive ? 'on' : '')} style={tabStyle}>
          {label}
        </NavLink>
      ))}
    </nav>
  );
}
const tabStyle = ({ isActive }: { isActive: boolean }) => ({
  display: 'inline-flex',
  alignItems: 'center',
  height: 38,
  padding: '0 14px',
  fontWeight: isActive ? 600 : 500,
  color: isActive ? 'var(--act-ink)' : 'var(--ink-2)',
  background: isActive ? 'var(--act-soft)' : 'none',
  boxShadow: isActive ? 'inset 0 -2px 0 var(--act)' : 'none',
  textDecoration: 'none',
});

function Head({ title, lede }: { title: string; lede: string }) {
  return (
    <div className="head">
      <div className="grow">
        <h1>{title}</h1>
        <p className="muted">{lede}</p>
      </div>
    </div>
  );
}

// ---------- operations (P2) ----------
const secs = (n: number) =>
  n < 60 ? t('ops.dur.s', { s: n }) : n < 3600 ? t('ops.dur.ms', { m: Math.floor(n / 60), s: n % 60 }) : t('ops.dur.hm', { h: Math.floor(n / 3600), m: Math.round((n % 3600) / 60) });
const PARTS = ['api', 'worker', 'database', 'ai', 'mocks', 'web'];
const partWord = (p: string) => (PARTS.includes(p) ? t(`ops.part.${p}` as 'ops.part.api') : p);
const WORKS = ['read', 'mask', 'score'];
const workWord = (k: string) => (WORKS.includes(k) ? t(`ops.work.${k}` as 'ops.work.read') : k.replace(/_/g, ' '));
const mb = (b: number) => `${Math.round(b / 1048576)} MB`;

export function OpsPage() {
  const load = useLoad(() => admin.ops(), []);
  // Read again every 10 seconds while the page is open and the tab is shown; a refresh by timer does not keep the session alive.
  usePoll(true, 10000, () => void admin.ops().then(load.set, () => undefined));
  return (
    <div className="page">
      <Head title={t('ops.h1')} lede={t('ops.lede')} />
      <Tabs />
      <Show load={load}>{(o) => <OpsBody o={o} />}</Show>
    </div>
  );
}

function OpsBody({ o }: { o: Ops }) {
  const aside = o.outbox?.set_aside ?? [];
  const errTotal = o.errors.failed_items + o.errors.failed_work + o.errors.http_5xx + (o.errors.outbox_set_aside ?? aside.length);
  const cards: [string, number | string, boolean][] = [
    [t('ops.runsWaiting'), o.runs.running, true],
    [t('ops.filesWaiting'), o.runs.waiting_files, true],
    [t('ops.aiCalls'), o.ai.calls, true],
    [t('ops.costOwn'), usdSmall(o.ai.own_usd ?? o.ai.cost_usd), false],
    [t('ops.errors'), errTotal, true],
  ];
  if (o.ai.outside_product_usd !== undefined) cards.splice(4, 0, [t('ops.costOutside'), usdSmall(o.ai.outside_product_usd), false]);
  const lr = o.last_run;
  return (
    <>
      <p className="row wrap" style={{ marginBottom: 8 }}>
        <AiMode ai={aiRun(o.ai)} label />
        <Link to="/ai-calls">{t('aic.link')}</Link>
        {o.ai.outside_product_usd !== undefined && <span className="hint">{t('ops.costOutsideHint')}</span>}
      </p>
      <div className="opsgrid">
        {cards.map(([k, v, count]) => (
          <div key={k} className="panel opsnum">
            <div className="v num">{count ? <Num value={Number(v)} /> : v}</div>
            <div className="k">{k}</div>
          </div>
        ))}
      </div>
      <div style={{ display: 'grid', gap: 'var(--sp-4)', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))' }}>
        <section className="panel panel-pad">
          <h2>{t('ops.lastRun')}</h2>
          {lr ? (
            <dl className="receipt-counts" style={{ gridTemplateColumns: '1fr' }}>
              <div><dt>{t('ops.kind')}</dt><dd><Link to={`/runs/${lr.id}`}>{KIND_LABEL[lr.kind] || lr.kind}</Link></dd></div>
              <div><dt>{t('ops.runTime')}</dt><dd>{secs(lr.seconds)}</dd></div>
              <div><dt>{t('ops.cvs')}</dt><dd>{lr.total}</dd></div>
              <div><dt>{t('ops.read')}</dt><dd>{lr.ok}</dd></div>
              <div><dt>{t('ops.skipped')}</dt><dd>{lr.skipped}</dd></div>
              <div><dt>{t('ops.failed')}</dt><dd>{lr.failed}</dd></div>
              <div><dt>{t('ops.aiCalls')}</dt><dd>{lr.ai_calls}</dd></div>
              <div><dt>{t('ops.cost')}</dt><dd>{usdSmall(lr.cost_usd)}</dd></div>
            </dl>
          ) : (
            <p className="hint">{t('ops.noRun')}</p>
          )}
        </section>
        <section className="panel panel-pad">
          <h2>{t('ops.errorsTitle')}</h2>
          <table className="plain">
            <tbody>
              <tr><td>{t('ops.errItems')}</td><td className="num">{o.errors.failed_items}</td></tr>
              <tr><td>{t('ops.errWork')}</td><td className="num">{o.errors.failed_work}</td></tr>
              <tr><td>{t('ops.err5xx')}</td><td className="num">{o.errors.http_5xx}</td></tr>
              {o.ai.failed !== undefined && <tr><td>{t('ops.errAiFailed')}</td><td className="num">{o.ai.failed}</td></tr>}
              <tr><td>{t('ops.errAside')}</td><td className="num">{o.errors.outbox_set_aside ?? aside.length}</td></tr>
            </tbody>
          </table>
          <h2 style={{ marginTop: 16 }}>{t('ops.workTitle')}</h2>
          <table className="plain">
            <thead>
              <tr><th>{t('ops.workKind')}</th><th className="num">{t('ops.ready')}</th><th className="num">{t('ops.running')}</th><th className="num">{t('ops.failed')}</th></tr>
            </thead>
            <tbody>
              {o.work.map((w) => (
                <tr key={w.kind}><td>{workWord(w.kind)}</td><td className="num">{w.ready}</td><td className="num">{w.running}</td><td className="num">{w.failed}</td></tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
      {aside.length > 0 && (
        <section className="panel panel-pad" style={{ marginTop: 'var(--sp-4)' }}>
          <h2>{t('ops.asideTitle')}</h2>
          <p className="hint">{t('ops.asideLede')}</p>
          <table className="plain">
            <thead>
              <tr><th>{t('ops.asideListener')}</th><th>{t('ops.asideEvent')}</th><th>{t('ops.asideWhy')}</th><th className="num">{t('ops.asideTries')}</th><th>{t('ops.asideAt')}</th></tr>
            </thead>
            <tbody>
              {aside.map((a, i) => (
                <tr key={`${a.listener}-${a.event}-${i}`}>
                  <td>{a.listener.replace(/_/g, ' ')}</td>
                  <td>{eventWord(a.event)}</td>
                  <td>{a.code ? a.code.replace(/_/g, ' ') : ''}</td>
                  <td className="num">{a.tries}</td>
                  <td className="nowrap">{a.at ? when(a.at) : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
      <section className="panel panel-pad" style={{ marginTop: 'var(--sp-4)' }}>
        <h2>{t('ops.memory')}</h2>
        {o.services.map((m) => {
          const used = m.memory_used_bytes ?? 0;
          const lim = m.memory_limit_bytes ?? 0;
          const pct = lim ? Math.min(100, (used / lim) * 100) : 0;
          const text = !m.up ? t('ops.down') : lim ? t('ops.memOf', { used: mb(used), limit: mb(lim) }) : mb(used);
          return (
            <div key={m.part} className="memrow">
              <span>{partWord(m.part)}</span>
              <span className="membar" role="img" aria-label={`${partWord(m.part)}: ${text}`}>
                <i className={pct > 85 ? 'hi' : ''} style={{ width: `${pct}%` }} />
              </span>
              <span className="num hint">{text}</span>
            </div>
          );
        })}
        <p className="hint" style={{ marginTop: 8 }}>{o.scope ? t('ops.scopeSite') : ''} {t('ops.readAt', { at: when(o.at) })}</p>
      </section>
    </>
  );
}

// ---------- the numbers panel (P3) ----------
/** The shared pick has a word of its own; any other pick is this client's own, shown under the client's name from the session. */
const pickWord = (p: string, clientName: string) => (p === 'anchor' ? t('num.pick.anchor') : clientName);
type Basis = 'measured' | 'projection' | 'quoted' | 'target' | 'not_measured';
/** The label follows the column a number sits in, never from text the data carries: a projection cannot be taken for a measurement. */
function BasisChip({ b }: { b: Basis }) {
  return <span className={`basis ${b}`}>{t(`num.basis.${b}` as 'num.basis.measured')}</span>;
}
const UNITS = ['days', 'hours', 'minutes', 'seconds', 'CVs', 'characters'];
const SECS: Record<string, number> = { days: 86400, hours: 3600, minutes: 60, seconds: 1 };
/** A measured duration is shown in the unit that fits its size; the stored value does not change. */
function fitTime(v: number, unit: string): [number, string] {
  const s = Math.abs(v) * SECS[unit];
  const to = s >= 86400 ? 'days' : s >= 3600 ? 'hours' : s >= 60 ? 'minutes' : 'seconds';
  const n = (v * SECS[unit]) / SECS[to];
  return [Math.round(n * 100) / 100, to];
}
function val(v: number | null | undefined, unit: string, text?: string | null, fit = false) {
  if (v === null || v === undefined) return text || t('num.none');
  if (unit === 'usd') return usdSmall(v);
  if (fit && SECS[unit]) {
    const [n, to] = fitTime(v, unit);
    return `${n.toLocaleString()} ${t(`num.unit.${to}` as 'num.unit.days')}`;
  }
  const u = UNITS.includes(unit) ? t(`num.unit.${unit}` as 'num.unit.days') : unit;
  return `${v.toLocaleString()} ${u}`;
}

export function NumbersPage() {
  const load = useLoad(() => admin.numbers(), []);
  const clientName = useSession().session?.client.name || '';
  return (
    <div className="page">
      <Head title={t('num.h1')} lede={t('num.lede')} />
      <Tabs />
      <Show load={load} empty={(d) => (d.items.length ? null : <Empty title={t('num.none')} />)}>
        {(d) => (
          <div className="panel" style={{ overflowX: 'auto' }}>
            <table className="plain">
              <thead>
                <tr>
                  <th>{t('num.pick')}</th>
                  <th>{t('num.what')}</th>
                  <th>{t('num.today')}</th>
                  <th>{t('num.target')}</th>
                  <th>{t('num.run')}</th>
                </tr>
              </thead>
              <tbody>
                {d.items.map((r) => (
                  <tr key={r.id}>
                    <td>{pickWord(r.pick, clientName)}</td>
                    <td>{r.label}</td>
                    <td className="numcell">
                      <b>{val(r.today.value, r.unit, r.today.text)}</b> <BasisChip b="quoted" />
                      {r.today.source && <span className="hint">{r.today.source}</span>}
                    </td>
                    <td className="numcell">
                      <b>{val(r.target.value, r.unit, r.target.text)}</b> <BasisChip b="target" />
                    </td>
                    <td className="numcell">
                      {r.measured.value !== null && r.measured.value !== undefined ? (
                        <>
                          <b>{val(r.measured.value, r.measured.unit || r.unit, null, true)}</b> <BasisChip b="measured" />
                          {r.measured.basis && <span className="hint">{r.measured.basis}</span>}
                        </>
                      ) : (
                        <>
                          <BasisChip b="not_measured" />
                          {r.measured.basis && <span className="hint">{r.measured.basis}</span>}
                        </>
                      )}
                      {r.projection && (
                        <div style={{ marginTop: 6 }}>
                          <b>{val(r.projection.value, r.projection.unit || r.unit, null, true)}</b> <BasisChip b="projection" />
                          {r.projection.how && <span className="hint">{r.projection.how}</span>}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Show>
      <p className="hint" style={{ marginTop: 10 }}>{t('num.foot')}</p>
    </div>
  );
}

// ---------- erasure receipts (step 17) ----------
export function ErasuresPage() {
  const load = useLoad(() => admin.receipts(), []);
  return (
    <div className="page">
      <Head title={t('rcp.h1')} lede={t('rcp.lede')} />
      <Tabs />
      {load.error ? (
        <Failed error={load.error} retry={load.reload} />
      ) : !load.data ? (
        <Loading rows={3} />
      ) : load.data.items.length === 0 ? (
        <Empty title={t('rcp.none')}>{t('rcp.noneLong')}</Empty>
      ) : (
        <div className="stack">
          <p className="hint">{tn('rcp.count', load.data.total)}</p>
          {load.data.items.map((r) => (
            <section key={r.id} className="panel panel-pad">
              <h2 style={{ fontSize: 'var(--fs-m)' }}>
                {when(r.at)}
                {r.by?.name ? ` · ${t('rcp.by', { name: r.by.name })}` : ''}
              </h2>
              <p className="hint" style={{ margin: '2px 0 8px' }}>{t('rcp.id', { id: r.id.slice(0, 8) })}</p>
              <ReceiptCounts counts={r.counts} />
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
