import { useState } from 'react';
import { api, HttpError } from '../api/client';
import { Empty, Show, day, toast, usdSmall, useLoad } from '../ui/kit';
import { t } from '../i18n';
import { AiMode } from '../ui/AiMode';
import { modeOf } from '../api/aicalls';

const MODEL: Record<string, string> = { 'claude-opus-5-5': 'Opus 5.5', 'claude-sonnet-5-5': 'Sonnet 5.5', 'claude-haiku-5-5': 'Haiku 5.5' };

/** A per-criterion share of 0 with no verdicts behind it is no data, never a result. */
const measured = (r: { per_criterion_pct: number | null; verdicts_total?: number | null }) => r.per_criterion_pct != null && !(r.per_criterion_pct === 0 && !r.verdicts_total);

export function AiCheckPage() {
  const check = useLoad(() => api.aiCheck(), []);
  const [starting, setStarting] = useState(false);
  const start = async () => {
    setStarting(true);
    try {
      await api.startCheck();
      toast(t('chk.started'));
      // The round is written by the AI part a moment later: read again twice.
      setTimeout(() => check.reload(), 2500);
      setTimeout(() => check.reload(), 7000);
    } catch (e) {
      toast(e instanceof HttpError && e.code === 'no_golden_set' ? t('chk.noGolden') : e instanceof HttpError ? e.message : t('chk.notStarted'));
    }
    setStarting(false);
  };
  return (
    <div className="page">
      <div className="head">
        <div className="grow">
          <h1>{t('chk.h1')}</h1>
          <p className="muted">{t('chk.lede')}</p>
        </div>
        <button className="btn" disabled={starting} onClick={start}>
          {t('chk.start')}
        </button>
      </div>
      <Show load={check} rows={6} empty={(d) => (d.rounds.length ? null : <Empty title={t('chk.none')}>{t('chk.noneBody')}</Empty>)}>
        {(c) => {
          const last = c.rounds[c.rounds.length - 1];
          const first = c.rounds[0];
          const pass = last.same_band_pct >= c.pass_line_pct;
          return (
            <>
              <p className="row wrap" style={{ marginBottom: 8 }}>
                <AiMode ai={{ mode: modeOf(last.mode), model: last.model ?? null }} label />
                {last.prompt_version && <span className="hint">{t('chk.prompt', { v: last.prompt_version })}</span>}
              </p>
              {modeOf(last.mode) === 'mock' && (
                <div className="notice warn" role="status" style={{ marginBottom: 10 }}>
                  {t('chk.mockRound')}
                </div>
              )}
              <div className="costgrid">
                <section className="panel panel-pad">
                  <h2>{t('chk.sameFit')}</h2>
                  <p className="big num">{last.same_band_pct}%</p>
                  <p className={pass ? 'good-t' : 'miss'}>
                    {t(pass ? 'chk.above' : 'chk.below', { line: c.pass_line_pct, round: last.round })}
                  </p>
                  {c.rounds.length > 1 && (
                    <p className="hint">
                      {t('chk.round1', { pct: first.same_band_pct })}
                    </p>
                  )}
                </section>
                <section className="panel panel-pad">
                  <h2>{t('chk.withinOne')}</h2>
                  <p className="big num">{last.within_one_pct}%</p>
                  <p className="hint">{t('chk.withinOneNote')}</p>
                </section>
                <section className="panel panel-pad">
                  <h2>{t('chk.criterion')}</h2>
                  <p className="big num">{measured(last) ? `${last.per_criterion_pct}%` : t('chk.notMeasured')}</p>
                  <p className="hint">{t('chk.criterionNote')}</p>
                </section>
                <section className="panel panel-pad">
                  <h2>{t('chk.hidden')}</h2>
                  <p className="big num">
                    {last.hidden_total ? t('chk.hiddenOf', { kept: last.hidden_kept, total: last.hidden_total }) : t('chk.hiddenNone')}
                  </p>
                  <p className="hint">{t('chk.hiddenNote')}</p>
                </section>
              </div>

              <section className="panel panel-pad" style={{ marginTop: 14 }}>
                <h2>{t('chk.byRound')}</h2>
                <div className="bars" role="img" aria-label={t('chk.byRoundAria', { list: c.rounds.map((r) => t('chk.roundPct', { round: r.round, pct: r.same_band_pct })).join(', ') })}>
                  <span className="passline" style={{ bottom: `${c.pass_line_pct}%` }}>
                    <span>{t('chk.passLine', { line: c.pass_line_pct })}</span>
                  </span>
                  {c.rounds.map((r) => (
                    <div key={r.round} className="bar">
                      <i style={{ height: `${r.same_band_pct}%` }} className={r.same_band_pct >= c.pass_line_pct ? 'ok' : ''}>
                        <span className="num">{r.same_band_pct}%</span>
                      </i>
                      <span className="hint">{t('chk.round', { round: r.round })}</span>
                    </div>
                  ))}
                </div>
              </section>

              <div className="tablewrap" style={{ marginTop: 14 }}>
                <table className="t">
                  <thead>
                    <tr>
                      <th>{t('chk.col.round')}</th>
                      <th>{t('chk.col.changed')}</th>
                      <th className="r">{t('chk.col.pairs')}</th>
                      <th className="r">{t('chk.col.same')}</th>
                      <th className="r">{t('chk.col.within')}</th>
                      <th className="r">{t('chk.col.crit')}</th>
                      <th>{t('chk.col.ai')}</th>
                      <th className="r">{t('chk.col.cost')}</th>
                      <th>{t('chk.col.run')}</th>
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
                        <td className="r num">{measured(r) ? `${r.per_criterion_pct}%` : t('chk.notMeasured')}</td>
                        <td className="nowrap">
                          <AiMode ai={{ mode: modeOf(r.mode), model: r.model ?? null }} />
                        </td>
                        <td className="r num">{usdSmall(r.cost_usd)}</td>
                        <td className="hint nowrap">{day(r.at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {c.golden && (
                <p className="hint" style={{ marginTop: 8 }}>
                  {c.golden.model === 'expected_bands' || !c.golden.model
                    ? t('chk.goldenSet', { pairs: c.golden.pairs, day: day(c.golden.stored_at) })
                    : t('chk.golden', { pairs: c.golden.pairs, model: MODEL[c.golden.model] || c.golden.model, usd: usdSmall(c.golden.cost_usd), day: day(c.golden.stored_at) })}
                </p>
              )}
            </>
          );
        }}
      </Show>
    </div>
  );
}
