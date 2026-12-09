import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Boundary } from './ui/Boundary';
import { api, FAKE } from './api/client';
import { useMe, useSession } from './session';
import { useLoad } from './ui/kit';
import { Logo, brandVars, unitsLine } from './ui/brand';
import { Bell } from './ui/Bell';
import { LangSwitch, ThemeSwitch, WorldSwitch } from './ui/prefs';
import { t } from './i18n';
import { Icon, type IconName } from './ui/Icon';
import { CloseButton } from './ui/CloseButton';

// The app shell (DESIGN.md, "Shell"). One DOM for every width; CSS decides the form:
// 1024 px and up: full rail (brand, nav with words, bell and account at the foot).
// 768 to 1023 px: icon rail (words become tooltips and accessible names).
// Under 768 px: a top bar (client, bell, account) and the nav in bottom tabs.
export function Shell() {
  const me = useMe();
  // Dialogs, menus and the CV panel render into <body>, outside .branded: give the root the same client colour.
  useLayoutEffect(() => {
    const root = document.documentElement;
    const vars = Object.entries(brandVars(me.client));
    for (const [k, v] of vars) root.style.setProperty(k, String(v));
    return () => vars.forEach(([k]) => root.style.removeProperty(k));
  }, [me.client]);
  const loc = useLocation();
  // Read again on each page change. No polling here.
  const running = useLoad(() => api.runs({ status: 'running', limit: 1 }), [loc.pathname]);
  // A recruiter sees the five screens of the daily job; the rest stay for managers and admins.
  const recruiter = me.user.role === 'recruiter';
  const runningCount = running.data?.total ?? 0;
  const wide = useMedia('(min-width: 768px)');
  const main: { to: string; icon: IconName; label: string; end?: boolean }[] = [
    { to: '/', icon: 'home', label: t('nav.home'), end: true },
    { to: '/jobs', icon: 'briefcase', label: t('nav.jobs') },
    { to: '/cvs', icon: 'doc', label: t('nav.cvs') },
    { to: '/shortlists', icon: 'list', label: t('nav.shortlists') },
    { to: '/settings', icon: 'settings', label: t('nav.settings') },
  ];
  const more: { to: string; icon: IconName; label: string; n?: number }[] = [
    { to: '/links', icon: 'link', label: t('nav.links') },
    { to: '/runs', icon: 'clock', label: t('nav.runs'), n: runningCount },
    { to: '/activity', icon: 'activity', label: t('nav.activity') },
    { to: '/cost', icon: 'coins', label: t('nav.cost') },
    { to: '/ai-check', icon: 'check', label: t('nav.aiCheck') },
    { to: '/ops', icon: 'chart', label: t('nav.ops') },
    { to: '/modules', icon: 'grid', label: t('nav.modules') },
  ];
  return (
    <div className="shell branded" style={brandVars(me.client)}>
      <a className="skip" href="#main">
        {t('shell.skip')}
      </a>
      <header className="topbar">
        <span className="topbar-client">
          <Logo brand={me.client} name={me.client.name} size={28} />
          <b>{me.client.name}</b>
        </span>
        {!wide && <Bell userCode={me.user.code} />}
        {!wide && <Account more={recruiter ? undefined : more} />}
      </header>
      <aside className="side">
        <div className="brand" title={me.client.name}>
          <Logo brand={me.client} name={me.client.name} size={32} />
          <b className="brand-name">{me.client.name}</b>
        </div>
        <nav className="nav" aria-label={t('nav.main')}>
          {main.map((x) => (
            <NavLink key={x.to} to={x.to} end={x.end} title={x.label} className="nav-main">
              <Icon name={x.icon} size={20} />
              <span className="nav-l">{x.label}</span>
            </NavLink>
          ))}
          {!recruiter && (
            <div className="nav-more">
              <div className="nav-sep" />
              {more.map((x) => (
                <NavLink key={x.to} to={x.to} title={x.label}>
                  <Icon name={x.icon} size={20} />
                  <span className="nav-l">{x.label}</span>
                  {!!x.n && <span className="count num">{x.n}</span>}
                </NavLink>
              ))}
            </div>
          )}
        </nav>
        {wide && (
          <div className="side-foot">
            <Bell userCode={me.user.code} />
            <Account more={recruiter ? undefined : more} />
          </div>
        )}
      </aside>
      <main className="main" id="main" tabIndex={-1}>
        {FAKE && <div className="fakebar">{t('shell.sample')}</div>}
        <Boundary key={loc.pathname}>
          <Outlet />
        </Boundary>
      </main>
    </div>
  );
}

/** True while the media query matches; follows window resizes. */
export function useMedia(q: string) {
  const [on, setOn] = useState(() => matchMedia(q).matches);
  useEffect(() => {
    const m = matchMedia(q);
    const f = () => setOn(m.matches);
    m.addEventListener('change', f);
    f();
    return () => m.removeEventListener('change', f);
  }, [q]);
  return on;
}

const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(-2)
    .map((w) => w.charAt(0).toUpperCase())
    .join('');

/** The person's button and its menu: who is signed in, theme, language, look, sign out. Escape or the close button shuts it. */
function Account({ more }: { more?: { to: string; icon: IconName; label: string }[] }) {
  const me = useMe();
  const { signOut } = useSession();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    box.current?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault(); // tells a drawer under the menu that this Escape was the menu's
        setOpen(false);
        btn.current?.focus();
      }
    };
    const down = (e: MouseEvent) => {
      const n = e.target;
      if (n instanceof Node && !box.current?.contains(n) && !btn.current?.contains(n)) setOpen(false);
    };
    window.addEventListener('keydown', key);
    window.addEventListener('mousedown', down);
    return () => {
      window.removeEventListener('keydown', key);
      window.removeEventListener('mousedown', down);
    };
  }, [open]);
  const role = me.user.title || me.user.role;
  return (
    <div className="account">
      <button ref={btn} className="account-btn" aria-expanded={open} aria-haspopup="dialog" onClick={() => setOpen(!open)} title={`${me.user.name} · ${role}`} data-testid="account">
        <span className="avatar" aria-hidden="true">
          {initials(me.user.name)}
        </span>
        <span className="account-who">
          <b>{me.user.name}</b>
          <span>{role}</span>
        </span>
      </button>
      {open && (
        <div className="account-pop" role="dialog" aria-label={t('acct.title')} ref={box} tabIndex={-1}>
          <div className="pop-head">
            <div className="grow">
              <b>{me.user.name}</b>
              <p className="hint">{role}</p>
              <p className="hint">{unitsLine(me.units)}</p>
            </div>
            <CloseButton onClick={() => setOpen(false)} label={t('common.close')} />
          </div>
          <div className="pop-row">
            <span>{t('prefs.theme')}</span>
            <ThemeSwitch />
          </div>
          <div className="pop-row">
            <span>{t('prefs.lang')}</span>
            <LangSwitch />
          </div>
          <div className="pop-row col">
            <span>{t('prefs.world')}</span>
            <WorldSwitch />
          </div>
          {more && (
            <nav className="pop-more" aria-label={t('acct.more')}>
              {more.map((x) => (
                <NavLink key={x.to} to={x.to} onClick={() => setOpen(false)}>
                  <Icon name={x.icon} />
                  {x.label}
                </NavLink>
              ))}
            </nav>
          )}
          <button
            className="btn ghost pop-out"
            onClick={async () => {
              await signOut();
              nav('/sign-in');
            }}
          >
            <Icon name="logout" />
            {t('nav.switch')}
          </button>
        </div>
      )}
    </div>
  );
}
