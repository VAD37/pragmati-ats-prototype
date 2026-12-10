import { PublicTelemetryLink } from './inspector/PublicTelemetryLink';
import { useLayoutEffect } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Boundary } from './ui/Boundary';
import { api, FAKE } from './api/client';
import { useMe, useSession } from './session';
import { useLoad } from './ui/kit';
import { Logo, brandVars, unitsLine } from './ui/brand';
import { Bell } from './ui/Bell';
import { Prefs } from './ui/prefs';
import { t } from './i18n';
import { Icon, type IconName } from './ui/Icon';
import { Inspector } from './inspector/Inspector';

export function Shell() {
  const me = useMe();
  // Dialogs, menus and the CV panel render into <body>, outside .branded: give the root the same client colour.
  useLayoutEffect(() => {
    const root = document.documentElement;
    const vars = Object.entries(brandVars(me.client));
    for (const [k, v] of vars) root.style.setProperty(k, String(v));
    return () => vars.forEach(([k]) => root.style.removeProperty(k));
  }, [me.client]);
  const { signOut } = useSession();
  const nav = useNavigate();
  const loc = useLocation();
  // Read again on each page change. No polling here.
  const running = useLoad(() => api.runs({ status: 'running', limit: 1 }), [loc.pathname]);
  // A recruiter sees only the five screens of the daily job; the rest stay for managers and admins and open by address.
  const recruiter = me.user.role === 'recruiter';
  const runningCount = running.data?.total ?? 0;
  return (
    <div className="shell branded" style={brandVars(me.client)}>
      <aside className="side">
        <div className="brand">
          <Logo brand={me.client} name={me.client.name} size={32} />
          <b className="grow">{me.client.name}</b>
        </div>
        <nav className="nav" aria-label={t('nav.main')}>
          <NavLink to="/" end>
            <Ico name="home" />
            {t('nav.home')}
          </NavLink>
          <NavLink to="/jobs">
            <Ico name="briefcase" />
            {t('nav.jobs')}
          </NavLink>
          <NavLink to="/cvs">
            <Ico name="doc" />
            {t('nav.cvs')}
          </NavLink>
          <NavLink to="/shortlists">
            <Ico name="list" />
            {t('nav.shortlists')}
          </NavLink>
          {!recruiter && (
            <>
              <NavLink to="/links">{t('nav.links')}</NavLink>
              <NavLink to="/runs">
                <span>{t('nav.runs')}</span>
                {runningCount > 0 && <span className="count">{t('nav.running', { n: runningCount })}</span>}
              </NavLink>
              <div className="nav-sep" />
              <NavLink to="/activity">{t('nav.activity')}</NavLink>
              <NavLink to="/cost">{t('nav.cost')}</NavLink>
              <NavLink to="/ai-check">{t('nav.aiCheck')}</NavLink>
              <NavLink to="/ops">{t('nav.ops')}</NavLink>
              <NavLink to="/modules">{t('nav.modules')}</NavLink>
            </>
          )}
          <NavLink to="/settings">
            <Ico name="settings" />
            {t('nav.settings')}
          </NavLink>
          <PublicTelemetryLink />
        </nav>
        <div className="side-prefs">
          <Bell userCode={me.user.code} />
          <Prefs />
        </div>
        <div className="me">
          <span className="me-who" title={`${me.user.title || me.user.role} · ${unitsLine(me.units)}`}>
            <b>{me.user.name}</b>
            <span className="t">{me.user.title || me.user.role}</span>
          </span>
          <button
            className="btn ghost icon"
            aria-label={t('nav.switch')}
            title={t('nav.switch')}
            onClick={async () => {
              await signOut();
              nav('/sign-in');
            }}
          >
            <Icon name="logout" />
          </button>
        </div>
      </aside>
      <div className="main">
        {FAKE && <div className="fakebar">{t('shell.sample')}</div>}
        <Boundary key={loc.pathname}>
          <Outlet />
        </Boundary>
      </div>
      <Inspector role={me.user.role} />
    </div>
  );
}

function Ico({ name }: { name: IconName }) {
  return <Icon name={name} size={18} />;
}
