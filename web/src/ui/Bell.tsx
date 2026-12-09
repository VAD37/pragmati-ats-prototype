import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { api } from '../api/client';
import type { Event } from '../api/types';
import { t, tn } from '../i18n';
import { ago, useLoad } from './kit';
import { store } from './store';
import { useMe } from '../session';
import { useNeeds } from '../screens/share/useNeeds';
import { NeedLine } from '../screens/share/NeedLine';

// DONE 73: a bell with a count, opening "Recent": this client's last events from the activity route, newest first.
// The count is events since the panel was last opened, kept in this browser per user. Read again on each page change; no timer.
const ASK = 200; // events read per check: the route's page cap (api.md); per-CV events crowd out the rest at 100
const KEEP = 15; // lines in the panel (agent-set; d995f05:.agents/decisions.md)

type Line = { e: Event; text: string; to: string | null };

function line(e: Event): Line | null {
  const d = e.details || {};
  const num = (k: string) => Number(d[k] || 0);
  const job = e.job_title || t('recent.aJob');
  const toJob = e.job_id ? `/jobs/${e.job_id}` : null;
  const toRun = e.run_id ? `/runs/${e.run_id}` : toJob;
  switch (e.name) {
    case 'job.made':
      return { e, text: t('recent.jobMade', { job }), to: toJob };
    case 'criteria.drafted':
      return { e, text: t('recent.drafted', { job }), to: toJob };
    case 'criteria.confirmed':
      return { e, text: t('recent.confirmed', { job }), to: toJob };
    case 'run.received':
      return { e, text: tn('recent.received', num('files'), { job }), to: toRun };
    case 'run.finished':
      return { e, text: t('recent.finished', { job, ok: num('ok'), failed: num('failed') }), to: toRun };
    case 'application.decided':
      return { e, text: t('recent.decided', { job }), to: toJob };
    case 'link.made':
      return { e, text: t('recent.linkMade', { job }), to: e.link_id ? `/links/${e.link_id}` : '/links' };
    case 'review.answered':
      return { e, text: t('recent.reviewAnswered', { job }), to: e.link_id ? `/links/${e.link_id}` : '/links' };
    case 'review.confirmed':
      return { e, text: t('recent.confirmed2', { job }), to: toJob };
    case 'ai.call_refused':
      return { e, text: t('recent.aiRefused'), to: '/cost' };
    default:
      return null;
  }
}

export function Bell({ userCode }: { userCode: string }) {
  const loc = useLocation();
  const recruiter = useMe().user.role === 'recruiter';
  const key = `recentSeen:${userCode}`;
  const [seen, setSeen] = useState(() => store.get(key) || '');
  const [since, setSince] = useState(seen); // what was seen before this opening: those lines are not marked new
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const events = useLoad(() => api.events({ limit: ASK }), [loc.pathname]);
  const lines = (events.data?.items || [])
    .map(line)
    .filter((x): x is Line => !!x)
    .sort((a, b) => Date.parse(b.e.at) - Date.parse(a.e.at))
    .slice(0, KEEP);
  // What waits for a click ("Needs you") counts on the bell until it is done; an answer's own event is not counted twice.
  const needs = useNeeds(loc.pathname).items;
  const fresh = lines.filter((x) => x.e.name !== 'review.answered' && (!seen || Date.parse(x.e.at) > Date.parse(seen))).length + needs.length;

  const toggle = () => {
    if (!open && lines[0]) {
      setSince(seen);
      store.set(key, lines[0].e.at);
      setSeen(lines[0].e.at);
    }
    setOpen(!open);
  };
  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => {
      if (e.target instanceof Node && !ref.current?.contains(e.target)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && (setOpen(false), ref.current?.querySelector<HTMLElement>('.bell-btn')?.focus()); // focus goes back to the bell
    window.addEventListener('mousedown', down);
    window.addEventListener('keydown', esc);
    return () => {
      window.removeEventListener('mousedown', down);
      window.removeEventListener('keydown', esc);
    };
  }, [open]);
  useEffect(() => setOpen(false), [loc.pathname]);
  useEffect(() => {
    if (open) ref.current?.querySelector<HTMLElement>('.recent')?.focus(); // the panel takes the keyboard when it opens
  }, [open]);

  const icon = (
    <>
        <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 3a6 6 0 0 0-6 6v3.6L4.4 15.4A1 1 0 0 0 5.3 17h13.4a1 1 0 0 0 .9-1.6L18 12.6V9a6 6 0 0 0-6-6Zm-2.3 15.5a2.5 2.5 0 0 0 4.6 0Z" fill="currentColor" />
        </svg>
        {fresh > 0 && <span className="bell-n num">{fresh > 9 ? '9+' : fresh}</span>}
      {needs.length > 0 && <span className="bell-n num">{needs.length > 9 ? '9+' : needs.length}</span>}
    </>
  );
  // A recruiter has one "Needs you": the bell goes to it on Home. Admins keep the recent-events panel.
  if (recruiter)
    return (
      <div className="bell">
        <Link className="bell-btn" to="/" aria-label={needs.length ? tn('recent.new', needs.length) : t('ny.bell')}>
          {icon}
        </Link>
      </div>
    );

  return (
    <div className="bell" ref={ref} onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}>
      <button className="bell-btn" aria-expanded={open} aria-haspopup="dialog" onClick={toggle} aria-label={fresh ? tn('recent.new', fresh) : t('recent.title')}>
        <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 3a6 6 0 0 0-6 6v3.6L4.4 15.4A1 1 0 0 0 5.3 17h13.4a1 1 0 0 0 .9-1.6L18 12.6V9a6 6 0 0 0-6-6Zm-2.3 15.5a2.5 2.5 0 0 0 4.6 0Z" fill="currentColor" />
        </svg>
        {fresh > 0 && <span className="bell-n num">{fresh > 9 ? '9+' : fresh}</span>}
      </button>
      {open && (
        <div className="recent" role="dialog" tabIndex={-1} aria-label={t('recent.title')}>
          <header>
            <h2>{t('recent.title')}</h2>
            <Link to="/activity" className="hint">
              {t('recent.all')}
            </Link>
          </header>
          {needs.length > 0 && (
            <>
              <h3 className="recent-sub">{t('ny.bell')}</h3>
              <ul className="todo needs-list">
                {needs.slice(0, 4).map((n, i) => (
                  <NeedLine key={n.key} n={n} i={i} />
                ))}
              </ul>
            </>
          )}
          {events.error ? (
            <p className="hint pad">{t('recent.failed')}</p>
          ) : !events.data ? (
            <p className="hint pad">{t('common.loading')}</p>
          ) : lines.length === 0 ? (
            <p className="hint pad">{t('recent.none')}</p>
          ) : (
            <ul>
              {lines.map((x) => (
                <li key={x.e.id} className={!since || Date.parse(x.e.at) > Date.parse(since) ? 'is-fresh' : ''}>
                  {x.to ? <Link to={x.to}>{x.text}</Link> : <span>{x.text}</span>}
                  <span className="hint">{ago(x.e.at)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
