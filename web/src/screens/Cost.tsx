import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, HttpError } from '../api/client';
import { useMe } from '../session';
import { Show, toast, usd, usdSmall, useLoad } from '../ui/kit';

export function CostPage() {
  const me = useMe();
  const cost = useLoad(() => api.cost(), []);
  const [limit, setLimit] = useState('');
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="page">
      <div className="head">
        <div className="grow">
          <h1>AI cost</h1>
          <p className="muted">Measured from every AI call this product made for {me.client.name}.</p>
        </div>
      </div>
      <Show load={cost} rows={6}>
        {(c) => {
          const pct = Math.min(100, (c.spent_usd / c.limit_usd) * 100);
          const warnPct = (c.warn_usd / c.limit_usd) * 100;
          const perRun = c.runs.length ? c.runs.reduce((s, r) => s + r.cost_usd, 0) / c.runs.length : 0;
          const atLimit = c.spent_usd + c.held_usd >= c.limit_usd;
          return (
            <>
              <div className="costgrid">
                <section className="panel panel-pad">
                  <h2>Spent</h2>
                  <p className="big num">
                    {usd(c.spent_usd, 2)} <span className="muted">of {usd(c.limit_usd, 2)}</span>
                  </p>
                  <div className="meter" role="meter" aria-valuemin={0} aria-valuemax={c.limit_usd} aria-valuenow={c.spent_usd} aria-label="AI spend against the limit">
                    <i style={{ width: `${pct}%` }} />
                    <b style={{ left: `${warnPct}%` }} title={`Warning at ${usd(c.warn_usd)}`} />
                  </div>
                  <p className="hint" style={{ marginTop: 6 }}>
                    {usdSmall(c.held_usd)} held for calls running now. A warning shows at {usd(c.warn_usd)}. At the limit, AI calls stop and you carry on by hand.
                  </p>
                  {atLimit && (
                    <div className="notice bad" style={{ marginTop: 8 }}>
                      The limit is reached. New CVs wait unscreened. You can still open and act on every list.
                    </div>
                  )}
                </section>
                <section className="panel panel-pad">
                  <h2>Per CV</h2>
                  <p className="big num">{usdSmall(c.per_cv_usd)}</p>
                  <p className="hint">Measured, over {c.runs.reduce((s, r) => s + r.cvs, 0)} CVs screened.</p>
                </section>
                <section className="panel panel-pad">
                  <h2>Per run</h2>
                  <p className="big num">{usdSmall(perRun)}</p>
                  <p className="hint">
                    Measured. The old system: {usd(c.quoted_old_system.usd_per_run)} a run, {c.quoted_old_system.label} from the handout, not measured here.
                  </p>
                </section>
              </div>

              <h2 style={{ margin: '18px 0 8px' }}>By run</h2>
              {c.runs.length === 0 ? (
                <p className="muted">No screening runs yet.</p>
              ) : (
                <div className="tablewrap">
                  <table className="t">
                    <thead>
                      <tr>
                        <th>Job</th>
                        <th className="r">CVs</th>
                        <th className="r">AI calls</th>
                        <th className="r">Cost</th>
                        <th className="r">Per CV</th>
                      </tr>
                    </thead>
                    <tbody>
                      {c.runs.slice(0, 50).map((r) => (
                        <tr key={r.run_id}>
                          <td>
                            <Link to={`/runs/${r.run_id}`}>{r.job_title}</Link>
                          </td>
                          <td className="r num">{r.cvs}</td>
                          <td className="r num">{r.ai_calls}</td>
                          <td className="r num">{usdSmall(r.cost_usd)}</td>
                          <td className="r num">{r.cvs ? usdSmall(r.per_cv_usd) : ''}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <p className="hint" style={{ marginTop: 8 }}>
                A run of 0 AI calls reused stored results.
                {c.other_runs && c.other_runs.cost_usd > 0 && ` Runs of other teams: ${c.other_runs.ai_calls} AI calls, ${usdSmall(c.other_runs.cost_usd)}.`} AI checks outside the product cost {usdSmall(c.outside_product_usd)} so far, counted apart.
              </p>

              {me.user.role === 'admin' && (
                <form
                  className="panel panel-pad row"
                  style={{ marginTop: 16, gap: 12 }}
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setError(null);
                    const v = Number(limit);
                    if (!limit || Number.isNaN(v) || v < 0) return setError('Enter an amount in dollars, for example 5.');
                    try {
                      cost.set(await api.setBudget(v));
                      setLimit('');
                      toast(`Limit set to ${usd(v)}.`);
                    } catch (e) {
                      setError(e instanceof HttpError ? e.message : 'Not saved. Try again.');
                    }
                  }}
                >
                  <label className="field">
                    <span>New limit, in dollars ({usd(c.hard_cap_usd)} at most)</span>
                    <input className={`input${error ? ' bad' : ''}`} style={{ width: 160 }} inputMode="decimal" value={limit} onChange={(e) => setLimit(e.target.value)} />
                  </label>
                  <button className="btn" style={{ alignSelf: 'flex-end' }}>
                    Set the limit
                  </button>
                  {error && (
                    <span className="field-msg bad" style={{ alignSelf: 'flex-end' }} role="alert">
                      {error}
                    </span>
                  )}
                </form>
              )}
            </>
          );
        }}
      </Show>
    </div>
  );
}
