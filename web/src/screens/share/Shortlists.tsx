import { Link } from 'react-router-dom';
import { share, type LinkRow, type ShortlistRow } from '../../api/share';
import { t, tn } from '../../i18n';
import { Empty, Failed, Loading, day, useLoad } from '../../ui/kit';
import { stagger } from '../../ui/motion';
import { Icon } from '../../ui/Icon';
import { answerName, stateName } from './words';
import './share.css';

const nameOf = (label: string) => label.split(',')[0]?.trim() || label;
/** The newest link per reviewer, newest first; how many older ones there are. */
function latestLinks(links: LinkRow[]): { rows: LinkRow[]; older: number } {
  const by = new Map<string, LinkRow>();
  for (const l of [...links].sort((a, b) => a.sent_at.localeCompare(b.sent_at))) by.set(l.reviewer.id, l);
  const rows = [...by.values()].reverse();
  return { rows, older: links.length - rows.length };
}

/** Every shortlist that waits, one panel per job: where it went (answered n of m, ends when), who is on it and each answer. */
export default function Shortlists() {
  const load = useLoad(() => share.shortlists(), []);
  const items = load.data?.items || [];
  const firstUnsent = items.find((x) => !x.sent_to.length);
  return (
    <div className="page">
      <div className="head">
        <div className="grow">
          <h1>{t('sl.title')}</h1>
          {items.length > 0 && <p className="muted num">{tn('sl.count', items.length)}</p>}
        </div>
        <div className="head-actions">
          <Link to="/links" className="btn ghost">
            <Icon name="link" />
            {t('sl.allLinks')}
          </Link>
        </div>
      </div>
      {load.error ? (
        <Failed error={load.error} retry={load.reload} />
      ) : !load.data ? (
        <Loading rows={5} />
      ) : items.length === 0 ? (
        <Empty title={t('sl.none')} icon="list" action={<Link className="btn" to="/jobs">{t('sl.toJobs')}</Link>}>
          {t('sl.noneLong')}
        </Empty>
      ) : (
        <ul className="sl-list stagger">
          {items.map((s, i) => (
            <Card key={s.job.id} s={s} i={i} primary={s === firstUnsent} />
          ))}
        </ul>
      )}
    </div>
  );
}

function Card({ s, i, primary }: { s: ShortlistRow; i: number; primary: boolean }) {
  const { rows, older } = latestLinks(s.sent_to);
  const sent = rows.length > 0;
  // Unanswered on the newest live link per reviewer, not summed over every link ever sent.
  const live = rows.filter((l) => l.state === 'waiting' || l.state === 'answered');
  const open = live.reduce((x, l) => x + Math.max(0, l.total - l.decided), 0);
  return (
    <li className="panel sl-card" style={stagger(i)}>
      <div className="panel-head">
        <h2>
          <Link to={`/jobs/${s.job.id}`}>{s.job.title}</Link>
        </h2>
        {live.length > 0 && <span className={`lstate ${open > 0 ? 'waiting' : 'answered'}`}>{open > 0 ? tn('sl.waiting', open) : t('sl.allIn')}</span>}
      </div>
      <div className="sl-body">
        <div className="sl-side">
          <h3 className="sl-sub">{t('sl.sentTo')}</h3>
          {!sent ? (
            <p className="muted">{t('sl.notSent')}</p>
          ) : (
            <ul className="sl-sent">
              {rows.map((l) => (
                <li key={l.id}>
                  <Link to={`/links/${l.id}`} className="sl-link">
                    <b>{nameOf(l.reviewer.label)}</b>
                    <span className="num">{t('sh.answered', { a: l.decided, b: l.total })}</span>
                  </Link>
                  <span className="hint">
                    {l.state === 'waiting' || l.state === 'answered' ? t('sl.ends', { at: day(l.ends_at) }) : stateName(l.state)}
                  </span>
                </li>
              ))}
              {older > 0 && <li className="hint">{tn('sl.older', older)}</li>}
            </ul>
          )}
          <div className="sl-act">
            <Link className={`btn${primary ? ' primary' : ''}`} to={`/jobs/${s.job.id}?send=1`}>
              <Icon name="send" />
              {sent ? t('sh.sendAgain') : tn('sh.sendN', s.people.length)}
            </Link>
            <Link className="btn ghost" to={`/jobs/${s.job.id}`}>
              {t('sl.open')}
              <Icon name="arrow" />
            </Link>
          </div>
        </div>
        <div className="sl-main">
          <h3 className="sl-sub">
            {t('sl.who')}
          </h3>
          <ul className="sl-people">
            {s.people.map((p) => (
              <li key={p.application_id}>
                <span className="sl-pn">
                  <b>{p.name}</b>
                  {p.title && <span className="hint">{p.title}</span>}
                </span>
                {sent && <span className={`ans ${p.answer || 'none'}`}>{p.answer ? answerName(p.answer) : t('sl.answerWaiting')}</span>}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </li>
  );
}
