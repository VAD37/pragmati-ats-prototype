import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../../api/client';
import type { ApplicationRow, Job } from '../../api/types';
import { share, type Hidden, type LinkRow } from '../../api/share';
import { useMe } from '../../session';
import { t, tn } from '../../i18n';
import { useChanged } from '../../ui/motion';
import { levelHint, levelName, kindsList, msg, stateName } from './words';
import { SendDialog } from './SendDialog';
import { BeforeAfter } from './BeforeAfter';
import { HeldList } from './Held';
import { Icon } from '../../ui/Icon';

/** The shortlist on the job page: the count, "Hide identity" in one click, the before and after, and "Send for review". */
export default function ShareBar({ job, openSend = 0, quiet = false }: { job: Job; openSend?: number; quiet?: boolean }) {
  const me = useMe();
  const levels = me.client.link_levels || [];
  const [level, setLevel] = useState(levels[0] || '');
  const [hidden, setHidden] = useState<Hidden | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [params, setParams] = useSearchParams();
  const [send, setSend] = useState(params.get('send') === '1');
  const [sentN, setSentN] = useState(0);
  const [compare, setCompare] = useState(false);
  const [more, setMore] = useState(false);
  const [links, setLinks] = useState<LinkRow[]>([]);
  const [addedAt, setAddedAt] = useState<string | null>(null);
  const [loaded, setLoaded] = useState({ links: false, lists: false }); // the "sent to" line waits for both reads, else it flips twice and moves the list
  useEffect(() => {
    if (openSend > 0) setSend(true); // asked from the candidate panel: no remount, so the level and the hidden state stay
  }, [openSend]);
  const n = job.counts.shortlisted;
  const changed = useChanged(n);

  // Someone was added or taken off: what was hidden no longer covers the list.
  useEffect(() => setHidden(null), [n]);
  useEffect(() => {
    let live = true;
    const done = (k: 'links' | 'lists') => () => live && setLoaded((x) => ({ ...x, [k]: true }));
    void share.links({ job_id: job.id }).then((l) => live && setLinks(l.items.filter((x) => x.state !== 'taken_back')), () => {}).then(done('links'));
    void share.shortlists().then((l) => live && setAddedAt(l.items.find((x) => x.job.id === job.id)?.at ?? null), () => {}).then(done('lists'));
    return () => {
      live = false;
    };
  }, [job.id, n, sentN]);
  // The latest link per person. "The same list": someone put on the shortlist after the newest send makes it a changed list.
  const latest = [...new Map([...links].sort((a, b) => a.sent_at.localeCompare(b.sent_at)).map((l) => [l.reviewer.id, l])).values()];
  const live = latest.filter((l) => l.state === 'waiting' || l.state === 'answered');
  const lastSent = live.reduce((x, l) => (l.sent_at > x ? l.sent_at : x), '');
  const changed2 = !!addedAt && addedAt > lastSent;
  const sentSame = n > 0 && live.length > 0 && !changed2;
  const sentOld = n > 0 && live.length > 0 && changed2;
  const answered = live.reduce((count, link) => count + link.decided, 0);
  const status = sentSame
    ? t('sh.sentLine', { who: live.map((l) => l.reviewer.label.split(' ')[0]).join(', '), a: answered, b: live.reduce((x, l) => x + l.total, 0) })
    : '';

  const hide = async (): Promise<boolean> => {
    setBusy(true);
    setError(null);
    try {
      setHidden(await share.hideIdentity(job.id, level || undefined));
      return true;
    } catch (e) {
      setError(msg(e));
      return false;
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className={`panel sharebar${changed ? ' flash' : ''}`} aria-label={t('sh.title')}>
      <div className="sb-main">
        <div className="sb-count" role="status">
          <b className="num">{n}</b>
          <span>{tn('sh.count', n).replace(/^[\d.,\s]+/, '')}</span>
        </div>
        <button className={n > 0 && !sentSame && !quiet ? 'btn primary' : 'btn'} data-testid="send-open" disabled={n === 0} aria-describedby={n === 0 ? 'sb-why' : undefined} onClick={() => setSend(true)}>
          <Icon name="send" />
          {n === 0 ? t('sh.sendNone') : sentSame ? t('sh.sendAgain') : sentOld ? tn('sh.sendUpdated', n) : tn('sh.sendN', n)}
        </button>
        {sentSame && (
          <span className="sb-status" role="status">
            {status}{' '}
            <Link to={live.length === 1 ? `/links/${live[0].id}` : `/links?job=${job.id}`}>
              {t(answered ? 'sh.reviewAnswers' : 'sh.trackAnswers')}
            </Link>
          </span>
        )}
        {n === 0 && <p className="hint grow" id="sb-why">{t('sh.empty')}</p>}
        <button className="btn ghost sb-more" aria-expanded={more} aria-controls="sb-more" onClick={() => setMore((x) => !x)} onKeyDown={(e) => e.key === 'Escape' && setMore(false)}>
          <Icon name="more" />
          {t('sh.more')}
        </button>
      </div>
      {more && (
        <div className="sb-moreRow row wrap" id="sb-more" onKeyDown={(e) => e.key === 'Escape' && setMore(false)}>
          {n > 0 && levels.length > 1 && (
            <div className="seg" role="group" aria-label={t('sh.level')}>
              {levels.map((l) => (
                <button key={l} aria-pressed={level === l} onClick={() => setLevel(l)} title={levelHint(l)}>
                  {levelName(l)}
                </button>
              ))}
            </div>
          )}
          {n > 0 && (
            <span className="sb-opt">
              <button className="btn" onClick={hide} disabled={busy} title={t('sh.hideHint')}>
                {busy ? t('sh.hiding') : t('sh.hide')}
              </button>
              <span className="hint">{t('sh.hideNote')}</span>
            </span>
          )}
          {n > 0 && (
            <span className="sb-opt">
              <button className="btn" onClick={() => setCompare(true)}>
                {t('sh.preview')}
              </button>
              <span className="hint">{t('sh.previewNote')}</span>
            </span>
          )}
          <Link className="sb-links nowrap" to={`/links?job=${job.id}`}>
            {t('sh.linksFor')}
          </Link>
        </div>
      )}
      {more && n > 0 && levels.length === 1 && <p className="hint sb-note">{t('sh.levelOne', { level: levelName(levels[0]), hint: levelHint(levels[0]) })}</p>}
      {error && (
        <div className="notice bad" role="alert" style={{ marginTop: 8 }}>
          {error}
        </div>
      )}
      {hidden && (
        <div className="notice good sb-result" role="status" style={{ marginTop: 8 }}>
          <span>
            <b>{tn('sh.hiddenAt', hidden.made || hidden.people, { level: levelName(hidden.level || level) })}</b> {kindsList(hidden.counts) && t('sh.replaced', { list: kindsList(hidden.counts) })}{hidden.held > 0 && ` ${tn('sh.held', hidden.held)}`}
          </span>
        </div>
      )}
      {hidden && <HeldList people={hidden.held_people} />}
      {n > 0 && <Who job={job} n={n} refresh={sentN} links={latest} showSent={!sentSame} ready={loaded.links && loaded.lists} />}
      {send && (
        <SendDialog
          job={job}
          hidden={!!hidden}
          hide={hide}
          onClose={() => {
            setSend(false);
            setSentN((x) => x + 1);
            if (params.has('send')) setParams({}, { replace: true });
          }}
        />
      )}
      {compare && <BeforeAfter job={job} level={level} onClose={() => setCompare(false)} />}
    </section>
  );
}

/** Who is on the shortlist, to whom it went, and what still waits (DONE 91). */
function Who({ job, n, refresh, links, showSent, ready }: { job: Job; n: number; refresh: number; links: LinkRow[]; showSent: boolean; ready: boolean }) {
  const [rows, setRows] = useState<ApplicationRow[]>([]);
  useEffect(() => {
    let live = true;
    void api.applications(job.id, { shortlisted: true, sort: 'best_first', limit: 50 }).then((a) => live && setRows(a.items.filter((r) => r.shortlisted)), () => {});
    return () => {
      live = false;
    };
  }, [job.id, n, refresh]);
  return (
    <div className="sb-who">
      <ul className="sb-people" aria-label={t('sl.who')}>
        {rows.map((r) => (
          <li key={r.id} className="chip on">
            {r.card.name}
          </li>
        ))}
      </ul>
      <p className="hint sb-sent">
        {showSent && ready && (<>
        <b>{t('sl.sentTo')}: </b>
        {links.length === 0
          ? t('sl.notSent')
          : links.map((l, i) => (
              <span key={l.id}>
                {i > 0 && '; '}
                <Link to={`/links/${l.id}`}>{t('sl.line', { who: l.reviewer.label.split(',')[0], state: stateName(l.state).toLowerCase(), a: l.decided, b: l.total })}</Link>
              </span>
            ))}
        </>)}
      </p>
    </div>
  );
}
