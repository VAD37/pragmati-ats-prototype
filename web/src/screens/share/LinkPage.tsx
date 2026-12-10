import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { share, type Confirmed } from '../../api/share';
import { useMe } from '../../session';
import { t, tn } from '../../i18n';
import { stagger } from '../../ui/motion';
import { Icon } from '../../ui/Icon';
import { Failed, Loading, ago, toast, useLoad, when } from '../../ui/kit';
import { answerName, levelName, msg, stateHint, stateName } from './words';

/** One link: what the reviewer answered, and the recruiter's check. Nothing moves until "Confirm" is clicked (api.md, step 16). */
export default function LinkPage() {
  const { id = '' } = useParams();
  const me = useMe();
  const load = useLoad(() => share.link(id), [id]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<Confirmed | null>(null);

  if (load.error) return <div className="page"><Failed error={load.error} retry={load.reload} back={{ to: '/links', label: t('lp.back') }} /></div>;
  if (!load.data) return <div className="page"><Loading rows={6} /></div>;
  const l = load.data;
  const stage = done?.next_stage_label || me.client.next_stage_label;
  const pending = l.answers.filter((a) => a.value && !(a.confirmed ?? l.confirmed_at));
  const yes = l.detailed ? pending.filter((a) => a.value === 'yes').length : l.yes;
  const confirmed = l.confirmed_at && pending.length === 0;
  const answered = l.detailed ? l.answers.filter((a) => a.value).length : l.decided;

  const confirm = async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await share.confirm(l.id);
      setDone(r);
      toast(t('lp.done', { a: r.accepted, stage, h: r.held, d: r.declined }));
      load.reload();
    } catch (e) {
      setError(msg(e));
    }
    setBusy(false);
  };

  return (
    <div className="page">
      <div className="head">
        <div className="grow">
          <Link className="crumb" to="/links">
            {t('lp.back')}
          </Link>
          <h1>{t('lp.title', { name: l.reviewer.label })}</h1>
          <p className="muted">{t('lp.meta', { job: l.job.title, level: levelName(l.level), ago: ago(l.sent_at) })}</p>
        </div>
        <Link className="btn" to={`/jobs/${l.job.id}`}>
          {t('lp.openJob')}
        </Link>
      </div>
      <p className="row" style={{ marginBottom: 12 }}>
        <span className={`lstate ${l.state}`} title={stateHint(l.state)}>
          {stateName(l.state)}
        </span>
        <b className="num" role="status">{t('lp.progress', { a: answered, b: l.total })}</b>
        {(l.state === 'waiting' || l.state === 'answered') && answered < l.total && (
          <button type="button" className="btn small" onClick={load.reload} disabled={load.loading}>
            {t('lp.refreshAnswers')}
          </button>
        )}
      </p>

      {!l.detailed && (
        <p className="row wrap" style={{ gap: 8 }}>
          <span className="ans yes">{t('ans.yes')} {l.yes}</span>
          <span className="ans hold">{t('ans.hold')} {l.hold}</span>
          <span className="ans no">{t('ans.no')} {l.no}</span>
        </p>
      )}
      <ul className="answers stagger" aria-label={t('lp.progress', { a: answered, b: l.total })}>
        {l.answers.map((a, i) => (
          <li key={a.application_id} className="panel answer" style={stagger(i)}>
            <div className="grow">
              <b>{a.name}</b>
              <span className="muted">
                {' '}
                {a.title}
                {a.years != null ? `, ${tn('cv.years', a.years)}` : ''}
              </span>
              <p className={a.comment ? '' : 'hint'}>{a.value ? a.comment || t('lp.noComment') : ''}</p>
            </div>
            <span className={`ans ${a.value || 'none'}`}>{a.value ? answerName(a.value) : t('lp.noAnswer')}</span>
          </li>
        ))}
      </ul>

      <section className="panel panel-pad check" aria-label={t('lp.check')} style={{ marginTop: 16 }}>
        <h2>{t('lp.check')}</h2>
        {confirmed && l.confirmed_at ? (
          <p className="notice good" role="status">
            {done ? t('lp.done', { a: done.accepted, stage, h: done.held, d: done.declined }) : t('lp.confirmed', { at: when(l.confirmed_at) })}
          </p>
        ) : answered === 0 ? (
          <p className="hint">{t('lp.noneYet')}</p>
        ) : (
          <>
            <p>{t('lp.rule', { stage })}</p>
            <div className="row" style={{ marginTop: 12 }}>
              <button className="btn primary" onClick={confirm} disabled={busy}>
                <Icon name="check" />
                {busy ? t('lp.confirming') : yes > 0 ? tn('lp.confirm', yes, { stage }) : t('lp.confirm0')}
              </button>
            </div>
          </>
        )}
        {error && (
          <div className="field-msg bad" role="alert">
            {error}
          </div>
        )}
      </section>
    </div>
  );
}
