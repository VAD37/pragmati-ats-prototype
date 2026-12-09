import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { share, type Confirmed } from '../../api/share';
import { useMe } from '../../session';
import { t, tn } from '../../i18n';
import { Icon } from '../../ui/Icon';
import { Failed, Loading, ago, toast, useLoad, when } from '../../ui/kit';
import { answerName, levelName, msg, stateHint, stateName } from './words';
import { TakeBack } from './TakeBack';
import './share.css';

/** One link: where it stands (state, answered n of m, ends when), each person's answer, and the recruiter's check.
 * Nothing moves until "Confirm" is clicked (api.md, step 16). Take back sits in the header. */
export default function LinkPage() {
  const { id = '' } = useParams();
  const me = useMe();
  const load = useLoad(() => share.link(id), [id]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<Confirmed | null>(null);
  const [back, setBack] = useState(false);

  if (load.error) return <div className="page"><Failed error={load.error} retry={load.reload} back={{ to: '/links', label: t('lp.back') }} /></div>;
  if (!load.data) return <div className="page"><Loading rows={6} /></div>;
  const l = load.data;
  const stage = done?.next_stage_label || me.client.next_stage_label;
  const yes = l.detailed ? l.answers.filter((a) => a.value === 'yes').length : l.yes;
  const answered = l.detailed ? l.answers.filter((a) => a.value).length : l.decided;
  const live = l.state === 'waiting' || l.state === 'answered';
  const name = l.reviewer.label.split(',')[0] || l.reviewer.label;
  const role = l.reviewer.label.split(',').slice(1).join(',').trim();

  const confirm = async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await share.confirm(l.id);
      setDone(r);
      toast(t('lp.doneShort'));
      load.reload();
    } catch (e) {
      setError(msg(e));
    }
    setBusy(false);
  };

  return (
    <div className="page lp">
      <div className="head">
        <div className="grow">
          <Link className="crumb" to="/links">
            <Icon name="back" />
            {t('lp.back')}
          </Link>
          <h1>{name}</h1>
          <p className="muted">{[role, l.job.title].filter(Boolean).join(' · ')}</p>
        </div>
        <div className="head-actions">
          {live && !l.confirmed_at && (
            <button className="btn ghost" onClick={() => setBack(true)} aria-label={t('lk.takeBackFor', { name: l.reviewer.label })}>
              <Icon name="undo" />
              {t('lk.takeBack')}
            </button>
          )}
          <Link className="btn" to={`/jobs/${l.job.id}`}>
            <Icon name="briefcase" />
            {t('lp.openJob')}
          </Link>
        </div>
      </div>

      <dl className="lp-facts">
        <div>
          <dt>{t('lk.state')}</dt>
          <dd>
            <span className={`lstate ${l.state}`} title={stateHint(l.state)}>
              {stateName(l.state)}
            </span>
          </dd>
        </div>
        <div>
          <dt>{t('lk.decided')}</dt>
          <dd className="num">{t('lk.ofN', { a: answered, b: l.total })}</dd>
        </div>
        <div>
          <dt>{live ? t('lk.ends') : t('lk.ended')}</dt>
          <dd>{when(l.taken_back_at || l.ends_at)}</dd>
        </div>
        <div>
          <dt>{t('lk.opened')}</dt>
          <dd>{l.opened_at ? ago(l.opened_at) : t('lp.notOpened')}</dd>
        </div>
        <div>
          <dt>{t('lk.sees')}</dt>
          <dd>{levelName(l.level)}</dd>
        </div>
      </dl>

      <section className="panel" aria-labelledby="lp-ans">
        <div className="panel-head">
          <h2 id="lp-ans">
            {t('lp.answers')} <span className="num">{t('lk.ofN', { a: answered, b: l.total })}</span>
          </h2>
          {!l.detailed && (
            <span className="lp-tally">
              <span className="ans yes">{t('ans.yes')} {l.yes}</span>
              <span className="ans hold">{t('ans.hold')} {l.hold}</span>
              <span className="ans no">{t('ans.no')} {l.no}</span>
            </span>
          )}
        </div>
        {l.answers.length === 0 ? (
          <p className="panel-empty muted">{answered === 0 ? t('lp.noneYet') : t('lp.countsOnly')}</p>
        ) : (
          <ul className="lp-list">
            {l.answers.map((a) => (
              <li key={a.application_id}>
                <div className="grow">
                  <b>{a.name}</b>
                  <span className="hint">
                    {' '}
                    {a.title}
                    {a.years != null ? `, ${tn('cv.years', a.years)}` : ''}
                  </span>
                  {a.value && <p className={a.comment ? 'lp-comment' : 'hint'}>{a.comment || t('lp.noComment')}</p>}
                </div>
                <span className={`ans ${a.value || 'none'}`}>{a.value ? answerName(a.value) : t('lp.noAnswer')}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="panel panel-pad lp-check" aria-labelledby="lp-check">
        <h2 id="lp-check">{t('lp.check')}</h2>
        {l.confirmed_at ? (
          <p className="notice good" role="status">
            {done ? t('lp.done', { a: done.accepted, stage, h: done.held, d: done.declined }) : t('lp.confirmed', { at: when(l.confirmed_at) })}
          </p>
        ) : answered === 0 ? (
          <p className="muted">{t('lp.waitFirst')}</p>
        ) : (
          <div className="lp-confirm">
            <p>{t('lp.rule', { stage })}</p>
            <button className="btn primary" onClick={confirm} disabled={busy}>
              <Icon name="check" />
              {busy ? t('lp.confirming') : yes > 0 ? tn('lp.confirm', yes, { stage }) : t('lp.confirm0')}
            </button>
          </div>
        )}
        {error && (
          <div className="field-msg bad" role="alert">
            {error}
          </div>
        )}
      </section>
      {back && (
        <TakeBack
          link={l}
          onClose={() => setBack(false)}
          onDone={() => {
            setBack(false);
            load.reload();
          }}
        />
      )}
    </div>
  );
}
