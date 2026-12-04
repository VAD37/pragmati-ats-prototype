import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api/client';
import type { PickUser } from '../api/types';
import { useSession } from '../session';
import { Show, useLoad } from '../ui/kit';
import { Logo, brandVars } from '../ui/brand';
import { GlowGroup } from '../ui/motion';

// DONE 60: two large choices, one per client. One click signs in as that client's demo lead.
// Everyone else sits in a closed fold, to show what each role can and cannot see.

type Client = { name: string; brand: PickUser['client']; lead: PickUser | null; others: PickUser[] };

function byClient(users: PickUser[]): Client[] {
  const map = new Map<string, Client>();
  for (const u of users) {
    const c = map.get(u.client.code) || { name: u.client.name, brand: u.client, lead: null, others: [] };
    if (u.primary && !c.lead) c.lead = u;
    else c.others.push(u);
    map.set(u.client.code, c);
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
}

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
        <span className="signin-mark">Pragmati demo</span>
        <h1>Which client are you showing?</h1>
        <p className="lede">Each one opens as its demo lead, who sees everything and can do every step.</p>
        {error && (
          <div className="notice bad" role="alert" style={{ marginTop: 16 }}>
            {error}
          </div>
        )}
        <Show load={users} empty={(d) => (d.items.length ? null : <p className="muted" style={{ marginTop: 24 }}>No users to pick. Ask an admin to run the reset.</p>)}>
          {(d) => {
            const clients = byClient(d.items);
            return (
              <>
                <GlowGroup className="clients">
                  {clients.map((c, i) => {
                    const lead = c.lead || c.others[0];
                    return (
                      <div key={c.name} className="branded" style={{ ...brandVars(c.brand), ['--i' as string]: i }}>
                        <button className="client-card glow" onClick={() => lead && pick(lead)} disabled={!!busy || !lead} style={{ ['--i' as string]: i }}>
                          <span className="wm" aria-hidden="true">
                            <Logo brand={c.brand} name={c.name} size={220} />
                          </span>
                          <Logo brand={c.brand} name={c.name} size={56} />
                          <span>
                            <span className="cname">{c.name}</span>
                            <span className="as" style={{ display: 'block', marginTop: 4 }}>
                              {lead?.can || lead?.title}
                            </span>
                          </span>
                          <span className="bar" />
                          <span className="go">{busy === lead?.code ? 'Opening' : `Open ${c.name}`}</span>
                        </button>
                      </div>
                    );
                  })}
                </GlowGroup>
                <details className="roles">
                  <summary>See it as another role</summary>
                  <p className="muted">Everyone can do every step. These people see less data: use them to show the limits of one branch, one client pod or a pay band.</p>
                  <div className="roles-cols">
                    {clients.map((c) => (
                      <section key={c.name} aria-label={c.name} className="branded" style={brandVars(c.brand)}>
                        <h2>
                          <Logo brand={c.brand} name={c.name} size={24} />
                          {c.name}
                        </h2>
                        <ul className="who">
                          {c.others.map((u) => (
                            <li key={u.code}>
                              <button className="whobtn" onClick={() => pick(u)} disabled={!!busy}>
                                <b>
                                  {u.name}
                                  {u.title && (
                                    <span className="muted" style={{ fontWeight: 400 }}>
                                      , {u.title}
                                    </span>
                                  )}
                                </b>
                                <span className="can">{u.can || u.title}</span>
                                {busy === u.code && <span className="hint">Opening</span>}
                              </button>
                            </li>
                          ))}
                        </ul>
                      </section>
                    ))}
                  </div>
                </details>
              </>
            );
          }}
        </Show>
        <p className="hint" style={{ marginTop: 24 }}>
          Demo sign-in. The real product would use each client's own sign-in.
        </p>
      </div>
    </div>
  );
}

