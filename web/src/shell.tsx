import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { api, FAKE } from './api/client';
import { useMe, useSession } from './session';
import { useLoad } from './ui/kit';
import { Logo, brandVars, unitsLine } from './ui/brand';

export function Shell() {
  const me = useMe();
  const { signOut } = useSession();
  const nav = useNavigate();
  const loc = useLocation();
  // Read again on each page change. No polling here.
  const running = useLoad(() => api.runs({ status: 'running', limit: 1 }), [loc.pathname]);
  const runningCount = running.data?.total ?? 0;
  return (
    <div className="shell branded" style={brandVars(me.client)}>
      <aside className="side">
        <div className="brand">
          <Logo brand={me.client} name={me.client.name} size={44} />
          <span>
            <b>{me.client.name}</b>
            <span className="by">Hiring, on Pragmati</span>
          </span>
        </div>
        <nav className="nav" aria-label="Main">
          <NavLink to="/" end>
            Home
          </NavLink>
          <NavLink to="/jobs">Jobs</NavLink>
          <NavLink to="/cvs">CVs</NavLink>
          <NavLink to="/runs">
            <span>Runs</span>
            {runningCount > 0 && (
              <span className="count" aria-label={`${runningCount} running`}>
                {runningCount} running
              </span>
            )}
          </NavLink>
          <div className="nav-sep" />
          <NavLink to="/activity">Activity log</NavLink>
          <NavLink to="/cost">AI cost</NavLink>
          <NavLink to="/ai-check">AI check</NavLink>
          <NavLink to="/settings">Settings</NavLink>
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
            Switch client or role
          </button>
        </div>
      </aside>
      <div className="main">
        {FAKE && <div className="fakebar">Sample data. Changes last until you close this tab.</div>}
        <Outlet key={loc.pathname} />
      </div>
    </div>
  );
}
