import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../../api/client';
import type { ApplicationRow, Job } from '../../api/types';
import { share, type Hidden, type LinkRow } from '../../api/share';
import { useMe } from '../../session';
import { t, tn } from '../../i18n';
import { useChanged } from '../../ui/motion';
import { Menu, type MenuItem } from '../../ui/kit';
import { levelName, kindsList, msg } from './words';
import { SendDialog } from './SendDialog';
import { BeforeAfter } from './BeforeAfter';
import { HeldList } from './Held';
import { Icon } from '../../ui/Icon';
import { CloseButton } from '../../ui/CloseButton';
import './share.css';

const DAY = 86400000;
const firstName = (label: string) => label.split(/[ ,]/)[0] || label;
const SHOWN = 6; // names on the bar before "+n more"

/** The shortlist on the job page, in one line: how many, who, where it went and how many answered, and the one next step.
 * "Before and after", "Hide identity now" and "Links for this job" sit behind the kebab. */
export default function ShareBar({ job, openSend = 0, quiet = false }: { job: Job; openSend?: number; quiet?: boolean }) {
  const me = useMe();
  const levels = me.client.link_levels || [];
  const [level, setLevel] = useState(levels[0] || '');
  const [hidden, setHidden] = useState<Hidden | null>(null);
  const [showHidden, setShowHidden] = useState(false); // the result shows only after the menu's Hide identity, not after a send
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [params, setParams] = useSearchParams();
  const [send, setSend] = useState(params.get('send') === '1');
  const [sentN, setSentN] = useState(0);
  const [compare, setCompare] = useState(false);
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const moreRef = useRef<HTMLButtonElement>(null);
  const [links, setLinks] = useState<LinkRow[]>([]);
  const [addedAt, setAddedAt] = useState<string | null>(null);
  const [people, setPeople] = useState<ApplicationRow[]>([]);
  const nav = useNavigate();
  const [loaded, setLoaded] = useState({ links: false, lists: false }); // the "sent to" line waits for both reads, else it flips twice and moves the list
  useEffect(() => {
    if (openSend > 0) setSend(true); // asked from the candidate panel: no remount, so the level and the hidden state stay
  }, [openSend]);
  const n = job.counts.shortlisted;
  const changed = useChanged(n);

  // Someone was added or taken off: what was hidden no longer covers the list.
  useEffect(() => (setHidden(null), setShowHidden(false)), [n]);
  useEffect(() => {
    let live = true;
    const done = (k: 'links' | 'lists') => () => live && setLoaded((x) => ({ ...x, [k]: true }));
    void share.links({ job_id: job.id }).then((l) => live && setLinks(l.items.filter((x) => x.state !== 'taken_back')), () => {}).then(done('links'));
    void share.shortlists().then((l) => live && setAddedAt(l.items.find((x) => x.job.id === job.id)?.at ?? null), () => {}).then(done('lists'));
    if (n > 0) void api.applications(job.id, { shortlisted: true, sort: 'best_first', limit: 50 }).then((a) => live && setPeople(a.items.filter((r) => r.shortlisted)), () => {});
    else setPeople([]);
    return () => {
      live = false;
    };
  }, [job.id, n, sentN]);

  // The latest link per person. "The same list": someone put on the shortlist after the newest send makes it a changed list.
  const latest = [...new Map([...links].sort((a, b) => a.sent_at.localeCompare(b.sent_at)).map((l) => [l.reviewer.id, l])).values()];
  const live = latest.filter((l) => l.state === 'waiting' || l.state === 'answered');
  const lastSent = live.reduce((x, l) => (l.sent_at > x ? l.sent_at : x), '');
  const sentOld = n > 0 && live.length > 0 && !!addedAt && addedAt > lastSent;
  const sentSame = n > 0 && live.length > 0 && !sentOld;
  const who = live.map((l) => firstName(l.reviewer.label)).join(', ');
  const answered = live.reduce((x, l) => x + l.decided, 0);
  const total = live.reduce((x, l) => x + l.total, 0);
  const ends = live.reduce((x, l) => (!x || l.ends_at < x ? l.ends_at : x), '');
  const daysLeft = ends ? Math.ceil((Date.parse(ends) - Date.now()) / DAY) : 0;
  const lapsed = n > 0 && live.length === 0 && latest.length > 0 ? latest[latest.length - 1] : null;
  const answersTo = live.length === 1 ? `/links/${live[0].id}` : `/links?job=${job.id}`;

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

  const items: MenuItem[] = [
    { label: t('sh.preview'), note: t('sh.previewNote'), disabled: n === 0, onPick: () => setCompare(true) },
    { label: busy ? t('sh.hiding') : t('sh.hide'), note: t('sh.hideNote'), disabled: n === 0 || busy, onPick: () => (setShowHidden(true), void hide()) },
    'sep',
    { label: t('sh.linksFor'), note: latest.length ? String(latest.length) : undefined, onPick: () => nav(`/links?job=${job.id}`) },
  ];

  const primary = n > 0 && !sentSame && !quiet;
  return (
    <section className={`panel sharebar${changed ? ' flash' : ''}${n === 0 ? ' is-empty' : ''}`} aria-label={t('sh.title')}>
      <div className="sb-count">
        <b className="num">{n}</b>
        <span>{t('sh.countWord')}</span>
      </div>
      <p className="sb-who">
        {n === 0 ? (
          <span className="sb-nobody">{t('sh.nobody')}</span>
        ) : people.length ? (
          <>
            {people.slice(0, SHOWN).map((p, i) => (
              <span key={p.id} className="sb-name">
                {p.card.name}
                {i < Math.min(SHOWN, people.length) - 1 ? ', ' : ''}
              </span>
            ))}
            {people.length > SHOWN && <span className="sb-plus"> {tn('sh.plus', people.length - SHOWN)}</span>}
          </>
        ) : (
          <span className="sb-nobody">&#8203;</span>
        )}
      </p>
      <p className="sb-status" role="status" id="sb-why">
        {n === 0 ? (
          t('sh.empty')
        ) : sentSame ? (
          <>
            <span>{t('sh.sentTo', { who })}</span>
            <Link to={answersTo} className="sb-n">
              {t('sh.answered', { a: answered, b: total })}
            </Link>
            {daysLeft > 0 && <span>{tn('sh.daysLeft', daysLeft)}</span>}
          </>
        ) : sentOld ? (
          <span className="sb-warn">{t('sh.changed', { who })}</span>
        ) : lapsed ? (
          <span>{t('sh.lapsed', { who: firstName(lapsed.reviewer.label) })}</span>
        ) : !(loaded.links && loaded.lists) ? (
          <span>&#8203;</span> // held until both reads are in: else "not sent" flips to "sent to" and the row moves
        ) : (
          <span>{t('sh.notSent')}</span>
        )}
      </p>
      <div className="sb-act">
        <button className={primary ? 'btn primary' : 'btn'} data-testid="send-open" disabled={n === 0} aria-describedby="sb-why" onClick={() => setSend(true)}>
          <Icon name="send" />
          {n === 0 ? t('sh.sendNone') : sentSame ? t('sh.sendAgain') : sentOld ? tn('sh.sendUpdated', n) : tn('sh.sendN', n)}
        </button>
        <button
          ref={moreRef}
          className="btn icon sb-more"
          aria-haspopup="menu"
          aria-expanded={!!menu}
          aria-label={t('sh.more')}
          title={t('sh.more')}
          onClick={() => {
            const r = moreRef.current?.getBoundingClientRect();
            setMenu(menu || !r ? null : { x: r.right - 310, y: r.bottom + 6 });
          }}
        >
          <Icon name="more" size={18} />
        </button>
      </div>
      {menu && (
        <Menu
          x={menu.x}
          y={menu.y}
          items={items}
          label={t('sh.more')}
          onClose={() => {
            setMenu(null);
            moreRef.current?.focus();
          }}
        />
      )}
      {(error || (hidden && showHidden)) && (
        <div className="sb-result">
          {error && (
            <p className="notice bad" role="alert">
              {error}
            </p>
          )}
          {hidden && showHidden && (
            <p className="notice good" role="status">
              <span className="grow">
                <b>{tn('sh.hiddenAt', hidden.made || hidden.people, { level: levelName(hidden.level || level) })}</b> {kindsList(hidden.counts) && t('sh.replaced', { list: kindsList(hidden.counts) })}
                {hidden.held > 0 && ` ${tn('sh.held', hidden.held)}`}
              </span>
              <CloseButton onClick={() => setShowHidden(false)} label={t('common.close')} />
            </p>
          )}
          {hidden && showHidden && <HeldList people={hidden.held_people} />}
        </div>
      )}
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
      {compare && <BeforeAfter job={job} level={level} levels={levels} onLevel={setLevel} onClose={() => setCompare(false)} />}
    </section>
  );
}
