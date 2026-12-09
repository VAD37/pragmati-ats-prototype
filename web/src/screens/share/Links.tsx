import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { share, type LinkRow, type LinkState } from '../../api/share';
import { t, tn } from '../../i18n';
import { Empty, Failed, Loading, ago, day, useLoad } from '../../ui/kit';
import { Icon } from '../../ui/Icon';
import { levelName, stateHint, stateName } from './words';
import { TakeBack } from './TakeBack';
import './share.css';

const STATES: LinkState[] = ['waiting', 'answered', 'ended', 'taken_back', 'locked'];
const nameOf = (label: string) => label.split(',')[0]?.trim() || label;

/** Every link sent, one row each: who, which job, answered n of m, when it ends, its state; the row opens the answers, Take back sits at its end. */
export default function Links() {
  const [params, setParams] = useSearchParams();
  const jobId = params.get('job') || undefined;
  const [filter, setFilter] = useState<LinkState | ''>('');
  const [n, setN] = useState(0);
  const [back, setBack] = useState<LinkRow | null>(null);
  const load = useLoad(() => share.links({ job_id: jobId }), [jobId, n]);
  const rows = useMemo(() => (load.data?.items || []).filter((r) => !filter || r.state === filter), [load.data, filter]);
  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const s of STATES) c[s] = (load.data?.items || []).filter((r) => r.state === s).length;
    return c;
  }, [load.data]);
  const { hash } = useLocation();
  useEffect(() => {
    if (hash === '#box') document.getElementById('box')?.scrollIntoView({ behavior: 'smooth' });
  }, [hash, load.data]);
  const jobTitle = jobId ? load.data?.items[0]?.job.title : undefined;

  return (
    <div className="page">
      <div className="head">
        <div className="grow">
          <h1>{t('lk.title')}</h1>
          {jobTitle && (
            <p className="muted lk-for">
              <span>{t('lk.for', { job: jobTitle })}</span>
              <button className="linkbtn" onClick={() => setParams({})}>
                {t('lk.showAll')}
              </button>
            </p>
          )}
        </div>
      </div>
      {load.error ? (
        <Failed error={load.error} retry={load.reload} />
      ) : !load.data ? (
        <Loading rows={5} />
      ) : load.data.items.length === 0 ? (
        <Empty title={t('lk.none')} icon="link" action={<Link className="btn" to="/shortlists">{t('lk.toShortlists')}</Link>}>
          {t('lk.noneLong')}
        </Empty>
      ) : (
        <>
          <div className="lk-filter">
            <div className="seg small" role="group" aria-label={t('lk.state')}>
              <button aria-pressed={!filter} onClick={() => setFilter('')}>
                {t('lk.all')} <span className="num">{load.data.items.length}</span>
              </button>
              {STATES.filter((s) => counts[s] > 0).map((s) => (
                <button key={s} aria-pressed={filter === s} onClick={() => setFilter(s)}>
                  {stateName(s)} <span className="num">{counts[s]}</span>
                </button>
              ))}
            </div>
          </div>
          {rows.length === 0 ? (
            <Empty title={t('lk.noneFilter')} />
          ) : (
            <div className="panel">
              <ul className="rows lk-rows">
                {rows.map((r) => {
                  const live = r.state === 'waiting' || r.state === 'answered';
                  return (
                    <li key={r.id}>
                      <Link className="row-main" to={`/links/${r.id}`}>
                        <span className="lk-top">
                          <b>{nameOf(r.reviewer.label)}</b>
                          <span className="lk-job">{r.job.title}</span>
                        </span>
                        <span className="hint lk-facts">
                          <span className="num">{t('sh.answered', { a: r.decided, b: r.total })}</span>
                          <span>{t('lk.sentOn', { at: day(r.sent_at) })}</span>
                          <span>{live ? t('sl.ends', { at: day(r.ends_at) }) : t('lk.endedOn', { at: day(r.taken_back_at || r.ends_at) })}</span>
                          <span>{r.opened_at ? t('lk.openedAgo', { ago: ago(r.opened_at) }) : t('lk.notOpened')}</span>
                          <span>{levelName(r.level)}</span>
                        </span>
                      </Link>
                      <span className="row-end">
                        {r.confirmed_at && <span className="chip">{t('lk.confirmedMark')}</span>}
                        <span className={`lstate ${r.state}`} title={stateHint(r.state)}>
                          {stateName(r.state)}
                        </span>
                        {live && !r.confirmed_at && (
                          <button className="btn small ghost lk-back" onClick={() => setBack(r)} aria-label={t('lk.takeBackFor', { name: r.reviewer.label })} title={t('lk.takeBack')}>
                            <Icon name="undo" />
                            <span>{t('lk.takeBack')}</span>
                          </button>
                        )}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </>
      )}
      <MessageBox />
      {back && (
        <TakeBack
          link={back}
          onClose={() => setBack(null)}
          onDone={() => {
            setBack(null);
            setN((x) => x + 1);
          }}
        />
      )}
    </div>
  );
}

/** The two messages each send made, in this browser's own message box (the demo's stand-in for email). */
function MessageBox() {
  const box = useLoad(() => share.messages(), []);
  return (
    <section className="panel msgbox" id="box" aria-labelledby="box-h">
      <div className="panel-head">
        <h2 id="box-h">
          {t('box.title')} {box.data && box.data.length > 0 && <span className="num">{box.data.length}</span>}
        </h2>
      </div>
      <p className="hint panel-empty">{t('box.sub')}</p>
      {!box.data ? (
        <p className="hint panel-empty">{t('common.loading')}</p>
      ) : box.data.length === 0 ? (
        <p className="hint panel-empty">{t('box.none')}</p>
      ) : (
        <ul className="mails">
          {box.data.slice(0, 20).map((m) => (
            <li key={m.id}>
              <span className="mail-h">
                <Icon name={m.kind === 'password' ? 'lock' : 'link'} />
                <b>{m.kind === 'password' ? t('box.password') : t('box.link')}</b>
                <span className="hint">{t('box.to', { name: m.to })}</span>
              </span>
              <code className="mail-body">{m.body}</code>
            </li>
          ))}
        </ul>
      )}
      {box.data && box.data.length > 20 && <p className="hint panel-empty">{tn('box.more', box.data.length - 20)}</p>}
    </section>
  );
}
