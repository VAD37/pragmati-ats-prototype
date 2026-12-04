import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api/client';
import type { PickUser } from '../api/types';
import { useSession } from '../session';
import { Show, useLoad } from '../ui/kit';

export function SignIn() {
  const users = useLoad(() => api.users(), []);
  const { signIn } = useSession();
  const nav = useNavigate();
  const [sp] = useSearchParams();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const pick = async (u: PickUser) => {
    setBusy(u.code);
    setError(null);
    try {
      await signIn(u.code);
      nav(sp.get('next') || '/', { replace: true });
    } catch (e) {
      setError((e as Error).message);
      setBusy(null);
    }
  };

  return (
    <div className="signin">
      <div className="signin-box">
        <h1>Pragmati</h1>
        <p className="muted" style={{ marginTop: 4 }}>
          Pick who you are. Each person sees only their own client and teams.
        </p>
        {error && (
          <div className="notice bad" role="alert" style={{ marginTop: 16 }}>
            {error}
          </div>
        )}
        <Show load={users} empty={(d) => (d.items.length ? null : <p className="muted">No users to pick. Ask an admin to run the reset.</p>)}>
          {(d) => {
            const groups = new Map<string, PickUser[]>();
            for (const u of d.items) groups.set(u.client.name, [...(groups.get(u.client.name) || []), u]);
            return (
              <div className="signin-cols">
                {[...groups].map(([client, list]) => (
                  <section key={client} aria-label={client}>
                    <h2>{client}</h2>
                    <ul className="who">
                      {list.map((u) => (
                        <li key={u.code}>
                          <button className="whobtn" onClick={() => pick(u)} disabled={!!busy}>
                            <b>{u.name}</b>
                            <span>{u.title}</span>
                            {busy === u.code && <span className="hint">Signing in</span>}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
            );
          }}
        </Show>
        <p className="hint" style={{ marginTop: 16 }}>
          Demo sign-in. The real product would use each client's own sign-in.
        </p>
      </div>
    </div>
  );
}
