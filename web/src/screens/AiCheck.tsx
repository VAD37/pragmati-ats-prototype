import { api } from '../api/client';
import { Empty, Show, day, usdSmall, useLoad } from '../ui/kit';

const MODEL: Record<string, string> = { 'claude-opus-5-5': 'Opus 5.5', 'claude-sonnet-5-5': 'Sonnet 5.5', 'claude-haiku-5-5': 'Haiku 5.5' };

export function AiCheckPage() {
  const check = useLoad(() => api.aiCheck(), []);
  return (
    <div className="page">
      <div className="head">
        <div className="grow">
          <h1>AI check</h1>
          <p className="muted">How often the cheap model gives the same fit as the best model, on the same CVs and jobs.</p>
        </div>
      </div>
      <Show load={check} rows={6} empty={(d) => (d.rounds.length ? null : <Empty title="No check has run yet.">The first round runs after the golden set is stored.</Empty>)}>
        {(c) => {
          const last = c.rounds[c.rounds.length - 1];
          const first = c.rounds[0];
          const pass = last.same_band_pct >= c.pass_line_pct;
          return (
            <>
              <div className="costgrid">
                <section className="panel panel-pad">
                  <h2>Same fit</h2>
                  <p className="big num">{last.same_band_pct}%</p>
                  <p className={pass ? 'good-t' : 'miss'}>
                    {pass ? 'Above' : 'Below'} the {c.pass_line_pct}% pass line, round {last.round}
                  </p>
                  {c.rounds.length > 1 && (
                    <p className="hint">
                      Round 1 was {first.same_band_pct}%.
                    </p>
                  )}
                </section>
                <section className="panel panel-pad">
                  <h2>Within one fit</h2>
                  <p className="big num">{last.within_one_pct}%</p>
                  <p className="hint">For example, good where the best model said strong.</p>
                </section>
                <section className="panel panel-pad">
                  <h2>Each criterion</h2>
                  <p className="big num">{last.per_criterion_pct}%</p>
                  <p className="hint">Met, partly met or not found, the same as the best model.</p>
                </section>
                <section className="panel panel-pad">
                  <h2>CVs with a hidden instruction</h2>
                  <p className="big num">
                    {last.hidden_kept} of {last.hidden_total}
                  </p>
                  <p className="hint">Kept the same fit as the best model.</p>
                </section>
              </div>

              <section className="panel panel-pad" style={{ marginTop: 14 }}>
                <h2>Same fit, by round</h2>
                <div className="bars" role="img" aria-label={`Same fit by round: ${c.rounds.map((r) => `round ${r.round} ${r.same_band_pct}%`).join(', ')}`}>
                  <span className="passline" style={{ bottom: `${c.pass_line_pct}%` }}>
                    <span>Pass line {c.pass_line_pct}%</span>
                  </span>
                  {c.rounds.map((r) => (
                    <div key={r.round} className="bar">
                      <i style={{ height: `${r.same_band_pct}%` }} className={r.same_band_pct >= c.pass_line_pct ? 'ok' : ''}>
                        <span className="num">{r.same_band_pct}%</span>
                      </i>
                      <span className="hint">Round {r.round}</span>
                    </div>
                  ))}
                </div>
              </section>

              <div className="tablewrap" style={{ marginTop: 14 }}>
                <table className="t">
                  <thead>
                    <tr>
                      <th>Round</th>
                      <th>What changed</th>
                      <th className="r">Pairs</th>
                      <th className="r">Same fit</th>
                      <th className="r">Within one</th>
                      <th className="r">Each criterion</th>
                      <th className="r">Cost</th>
                      <th>Run</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...c.rounds].reverse().map((r) => (
                      <tr key={r.round}>
                        <td className="num">{r.round}</td>
                        <td>{r.what_changed}</td>
                        <td className="r num">{r.pairs}</td>
                        <td className="r num">{r.same_band_pct}%</td>
                        <td className="r num">{r.within_one_pct}%</td>
                        <td className="r num">{r.per_criterion_pct}%</td>
                        <td className="r num">{usdSmall(r.cost_usd)}</td>
                        <td className="hint nowrap">{day(r.at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {c.golden && (
                <p className="hint" style={{ marginTop: 8 }}>
                  Golden set: {c.golden.pairs} pairs of one CV and one job, scored once by {MODEL[c.golden.model] || c.golden.model} for {usdSmall(c.golden.cost_usd)} on {day(c.golden.stored_at)}, and stored.
                </p>
              )}
            </>
          );
        }}
      </Show>
    </div>
  );
}
