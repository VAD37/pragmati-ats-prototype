import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Boundary } from './ui/Boundary';
import { api, FAKE } from './api/client';
import { useMe, useSession } from './session';
import { useLoad } from './ui/kit';
import { Logo, brandVars, unitsLine } from './ui/brand';
import { Bell } from './ui/Bell';
import { Prefs } from './ui/prefs';
import { t } from './i18n';

export function Shell() {
  const me = useMe();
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
          <Logo brand={me.client} name={me.client.name} size={44} />
          <b>{me.client.name}</b>
        </div>
        <nav className="nav" aria-label={t('nav.main')}>
          <NavLink to="/" end>
            {t('nav.home')}
          </NavLink>
          <NavLink to="/jobs">{t('nav.jobs')}</NavLink>
          <NavLink to="/cvs">{t('nav.cvs')}</NavLink>
          <NavLink to="/shortlists">{t('nav.shortlists')}</NavLink>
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
          <NavLink to="/settings">{t('nav.settings')}</NavLink>
        </nav>
        <div className="me">
          <b>{me.user.name}</b>
          <span className="t">{me.user.title || me.user.role}</span>
          <span className="t">{unitsLine(me.units)}</span>
          <button
            className="linkbtn"
            onClick={async () => {
              await signOut();
              nav('/sign-in');
            }}
          >
            {t('nav.switch')}
          </button>
        </div>
      </aside>
      <div className="main">
        {FAKE && <div className="fakebar">{t('shell.sample')}</div>}
        <header className="topbar">
          <Bell userCode={me.user.code} />
          <Prefs />
        </header>
        <Boundary key={loc.pathname}>
          <Outlet />
        </Boundary>
      </div>
    </div>
  );
}
