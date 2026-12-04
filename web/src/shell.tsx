import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { api, FAKE } from './api/client';
import { useMe, useSession } from './session';
import { useLoad } from './ui/kit';

export function Shell() {
  const me = useMe();
  const { signOut } = useSession();
  const nav = useNavigate();
  const loc = useLocation();
  // Read again on each page change. No polling here.
  const running = useLoad(() => api.runs({ status: 'running', limit: 1 }), [loc.pathname]);
  const runningCount = running.data?.total ?? 0;
  const teams = me.units.length === 1 ? me.units[0].name : `${me.units.length} ${me.units[0]?.kind === 'pod' ? 'pods' : 'teams'}`;
  return (
    <div className="shell">
      <aside className="side">
        <div className="brand">
          <b>Pragmati</b>
          <span className="client">{me.client.name}</span>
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
        </nav>
        <div className="me">
          <b>{me.user.name}</b>
          <span className="t">{me.user.title || me.user.role}</span>
          <span className="t">{teams}</span>
          <button
            className="linkbtn"
            onClick={async () => {
              await signOut();
              nav('/sign-in');
            }}
          >
            Switch user
          </button>
        </div>
      </aside>
      <div className="main">
        {FAKE && <div className="fakebar">Sample data. Changes last until you close this tab.</div>}
        <Outlet />
      </div>
    </div>
  );
}
