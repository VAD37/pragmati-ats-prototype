import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api/client';
import type { PickUser } from '../api/types';
import { useSession } from '../session';
import { Show, useLoad } from '../ui/kit';
import { Logo, brandVars } from '../ui/brand';
import { GlowGroup } from '../ui/motion';
import { Prefs } from '../ui/prefs';
import { t } from '../i18n';

// DONE 60 (revised 4 Dec): two large choices, one per client. One click signs in as that client's one recruiter
// (`primary` on GET /api/session/users). No personas, no list of other people.

type Client = { name: string; brand: PickUser['client']; user: PickUser };

function byClient(users: PickUser[]): Client[] {
  const map = new Map<string, Client>();
  for (const u of users) {
    const c = map.get(u.client.code);
    if (!c || (u.primary && !c.user.primary)) map.set(u.client.code, { name: u.client.name, brand: u.client, user: u });
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export function SignIn() {
  const users = useLoad(() => api.users(), []);
  const { signIn, ended } = useSession();
  const nav = useNavigate();
  const [sp] = useSearchParams();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const pick = async (u: PickUser) => {
    setBusy(u.code);
    setError(null);
    try {
      await signIn(u.code);
      // Gate 3, B9: only a path inside the app ("/jobs", not "//elsewhere" or "https://...").
      const next = sp.get('next') || '';
      nav(next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/\\') ? next : '/', { replace: true });
    } catch (e) {
      setError((e as Error).message);
      setBusy(null);
    }
  };

  return (
    <div className="signin">
      <div className="signin-prefs">
        <Prefs />
      </div>
      <div className="signin-box">
        <span className="signin-mark">{t('signin.mark')}</span>
        <h1>{t('signin.title')}</h1>
        {ended && (
          <p className="notice" role="status" style={{ marginTop: 16 }}>
            {t('signin.ended')}
          </p>
        )}
        {error && (
          <div className="notice bad" role="alert" style={{ marginTop: 16 }}>
            {error}
          </div>
        )}
        <Show load={users} empty={(d) => (d.items.length ? null : <p className="muted" style={{ marginTop: 24 }}>{t('signin.none')}</p>)}>
          {(d) => (
            <GlowGroup className="clients">
              {byClient(d.items).map((c, i) => (
                <div key={c.name} className="branded" style={{ ...brandVars(c.brand), ['--i' as string]: i }}>
                  <button className="client-card glow" onClick={() => pick(c.user)} disabled={!!busy} style={{ ['--i' as string]: i }}>
                    <span className="wm" aria-hidden="true">
                      <Logo brand={c.brand} name={c.name} size={220} />
                    </span>
                    <Logo brand={c.brand} name={c.name} size={56} />
                    <span className="cname">{c.name}</span>
                    <span className="bar" />
                    <span className="go">{busy === c.user.code ? t('signin.opening') : t('signin.open', { name: c.name })}</span>
                  </button>
                </div>
              ))}
            </GlowGroup>
          )}
        </Show>
        {!users.loading && (
          <p className="hint" style={{ marginTop: 24 }}>
            {t('signin.foot')}
          </p>
        )}
      </div>
    </div>
  );
}

