import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { share, type LinkRow, type LinkState } from '../../api/share';
import { t } from '../../i18n';
import { Dialog, Empty, Failed, Loading, ago, toast, useLoad, when } from '../../ui/kit';
import { stagger } from '../../ui/motion';
import { levelName, msg, stateHint, stateName } from './words';

const STATES: LinkState[] = ['waiting', 'answered', 'ended', 'taken_back', 'locked'];

/** The Links page: every shortlist sent for review, and where each one stands (api.md, step 13). */
export default function Links() {
  const [params, setParams] = useSearchParams();
  const jobId = params.get('job') || undefined;
  const [filter, setFilter] = useState<LinkState | ''>('');
  const [n, setN] = useState(0);
  const [back, setBack] = useState<LinkRow | null>(null);
  const [backing, setBacking] = useState(false);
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

  return (
    <div className="page wide">
      <div className="head">
        <div className="grow">
          <h1>{t('lk.title')}</h1>
          <p className="muted">{t('lk.sub')}</p>
        </div>
      </div>
      {jobId && load.data && load.data.items[0] && (
        <p className="row" style={{ marginBottom: 8 }}>
          <Link to={`/jobs/${jobId}`}>{load.data.items[0].job.title}</Link>
          <button className="linkbtn" onClick={() => setParams({})}>
            {t('lk.all')}
          </button>
        </p>
      )}
      {load.error ? (
        <Failed error={load.error} retry={load.reload} />
      ) : !load.data ? (
        <Loading rows={5} />
      ) : load.data.items.length === 0 ? (
        <Empty title={t('lk.none')}>{t('lk.noneLong')}</Empty>
      ) : (
        <>
          <div className="seg" role="group" aria-label={t('lk.state')} style={{ marginBottom: 10 }}>
            <button aria-pressed={!filter} onClick={() => setFilter('')}>
              {t('lk.all')} {load.data.items.length}
            </button>
            {STATES.filter((s) => counts[s] > 0).map((s) => (
              <button key={s} aria-pressed={filter === s} onClick={() => setFilter(s)}>
                {stateName(s)} {counts[s]}
              </button>
            ))}
          </div>
          {rows.length === 0 ? (
            <Empty title={t('lk.noneFilter')} />
          ) : (
            <div className="tablewrap">
              <table className="t links stagger">
                <thead>
                  <tr>
                    <th>{t('lk.job')}</th>
                    <th>{t('lk.who')}</th>
                    <th>{t('lk.level')}</th>
                    <th>{t('lk.sent')}</th>
                    <th>{t('lk.opened')}</th>
                    <th>{t('lk.decided')}</th>
                    <th>{t('lk.ends')}</th>
                    <th>{t('lk.state')}</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={r.id} style={stagger(i)}>
                      <td>
                        <Link to={`/jobs/${r.job.id}`}>
                          <b>{r.job.title}</b>
                        </Link>
                      </td>
                      <td>
                        {r.reviewer.label}
                        {r.reviewer.role_label && <span className="hint block">{r.reviewer.role_label}</span>}
                      </td>
                      <td>{levelName(r.level)}</td>
                      <td className="nowrap">{ago(r.sent_at)}</td>
                      <td className="nowrap">{r.opened_at ? ago(r.opened_at) : <span className="hint">{t('lk.notOpened')}</span>}</td>
                      <td className="nowrap num">{t('lk.ofN', { a: r.decided, b: r.total })}</td>
                      <td className="nowrap">{when(r.ends_at)}</td>
                      <td>
                        <span className={`lstate ${r.state}`} title={stateHint(r.state)}>
                          {stateName(r.state)}
                        </span>
                        {r.confirmed_at && <span className="hint block">{t('lk.confirmedMark')}</span>}
                      </td>
                      <td className="r">
                        <span className="row" style={{ justifyContent: 'flex-end' }}>
                          {r.decided > 0 || r.state === 'answered' ? (
                            <Link className="btn small" to={`/links/${r.id}`}>
                              {r.confirmed_at ? t('lk.view') : t('lk.check')}
                            </Link>
                          ) : null}
                          {(r.state === 'waiting' || r.state === 'answered') && !r.confirmed_at && (
                            <button className="btn small ghost" onClick={() => setBack(r)} aria-label={t('lk.takeBackFor', { name: r.reviewer.label })}>
                              {t('lk.takeBack')}
                            </button>
                          )}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
      <MessageBox />
      {back && (
        <Dialog
          title={t('lk.takeBackTitle')}
          onClose={() => setBack(null)}
          footer={
            <>
              <button className="btn ghost" onClick={() => setBack(null)}>
                {t('common.cancel')}
              </button>
              <button
                className="btn danger"
                disabled={backing}
                onClick={async () => {
                  if (backing) return;
                  setBacking(true);
                  try {
                    await share.takeBack(back.id);
                    toast(t('lk.takenBack'));
                    setBack(null);
                    setN((x) => x + 1);
                  } catch (e) {
                    toast(msg(e));
                  }
                  setBacking(false);
                }}
              >
                {t('lk.takeBack')}
              </button>
            </>
          }
        >
          <p>{t('lk.takeBackBody', { name: back.reviewer.label })}</p>
        </Dialog>
      )}
    </div>
  );
}

/** The two messages each send made, in this browser's own message box. */
function MessageBox() {
  const box = useLoad(() => share.messages(), []);
  return (
    <section className="panel panel-pad msgbox" id="box" aria-label={t('box.title')} style={{ marginTop: 18 }}>
      <h2>{t('box.title')}</h2>
      <p className="hint" style={{ marginBottom: 8 }}>
        {t('box.sub')}
      </p>
      {!box.data ? (
        <p className="hint">{t('common.loading')}</p>
      ) : box.data.length === 0 ? (
        <p className="hint">{t('box.none')}</p>
      ) : (
        <ul className="plain mails">
          {box.data.slice(0, 20).map((m) => (
            <li key={m.id}>
              <span className="chip">{m.kind === 'password' ? t('box.password') : t('box.link')}</span> <span className="hint">{t('box.to', { name: m.to })}</span>
              <code className="mail-body">{m.body}</code>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
