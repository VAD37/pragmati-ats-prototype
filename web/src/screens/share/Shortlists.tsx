import { Link } from 'react-router-dom';
import { share } from '../../api/share';
import { t, tn } from '../../i18n';
import { Empty, Failed, Loading, useLoad, when } from '../../ui/kit';
import { stagger } from '../../ui/motion';
import { Icon } from '../../ui/Icon';
import { answerName, levelName, stateName } from './words';

/** Every shortlist that waits, across jobs: who is on it, to whom it was sent, what is unanswered (DONE 91). */
export default function Shortlists() {
  const load = useLoad(() => share.shortlists(), []);
  return (
    <div className="page wide">
      <div className="head">
        <div className="grow">
          <h1>{t('sl.title')}</h1>
        </div>
        <Link to="/links" className="nowrap">
          {t('sl.allLinks')}
        </Link>
      </div>
      {load.error ? (
        <Failed error={load.error} retry={load.reload} />
      ) : !load.data ? (
        <Loading rows={5} />
      ) : load.data.items.length === 0 ? (
        <Empty title={t('sl.none')}>{t('sl.noneLong')}</Empty>
      ) : (
        <ul className="sl-list stagger">
          {load.data.items.map((s, i) => (
            <li key={s.job.id} className="panel sl-card" style={stagger(i)}>
              <header className="sl-head">
                <div className="grow">
                  <h2 className="clip">
                    <Link to={`/jobs/${s.job.id}`}>{s.job.title}</Link>
                  </h2>
                  <p className="muted">{tn('sl.people', s.people.length)}</p>
                </div>
                <span className={`lstate ${s.unanswered > 0 ? 'waiting' : 'answered'}`}>{s.sent_to.length === 0 ? t('sl.notSent') : s.unanswered > 0 ? tn('sl.waiting', s.unanswered) : t('sl.allIn')}</span>
              </header>
              <h3 className="sl-sub">{t('sl.who')}</h3>
              <ul className="sl-people">
                {s.people.map((p) => (
                  <li key={p.application_id} className={`sl-p ${p.answer || 'none'}`}>
                    <b>{p.name}</b>
                    <span className={`ans ${p.answer || 'none'}`}>{p.answer ? answerName(p.answer) : t(Object.keys(p.by_link).length ? 'sl.answerWaiting' : 'sl.notSent')}</span>
                  </li>
                ))}
              </ul>
              <h3 className="sl-sub">{t('sl.sentTo')}</h3>
              {s.sent_to.length === 0 ? (
                <p className="hint">{t('sl.notSent')}</p>
              ) : (
                <ul className="sl-sent">
                  {s.sent_to.map((l) => (
                    <li key={l.id}>
                      <Link to={`/links/${l.id}`}>{t('sl.line', { who: l.reviewer.label.split(',')[0], state: stateName(l.state).toLowerCase(), a: l.decided, b: l.total })}</Link>
                      <span className="hint">
                        {' '}
                        {levelName(l.level)}, {when(l.ends_at)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              <div className="row" style={{ marginTop: 10 }}>
                <Link className={`btn${!s.sent_to.length && load.data?.items.find((x) => !x.sent_to.length) === s ? ' primary' : ''}`} to={`/jobs/${s.job.id}?send=1`}>
                  <Icon name="send" />
                  {t('sl.send')}
                </Link>
                <Link className="btn ghost" to={`/jobs/${s.job.id}`}>
                  {t('sl.open')}
                  <Icon name="arrow" />
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
