import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { api, HttpError } from './api/client';
import type { Session } from './api/types';

type Ctx = {
  session: Session | null;
  checked: boolean;
  signIn: (code: string) => Promise<Session>;
  signOut: () => Promise<void>;
};
const C = createContext<Ctx>(null as unknown as Ctx);
export const useSession = () => useContext(C);
/** The signed-in session. Only used inside <RequireSession>. */
export const useMe = () => useContext(C).session as Session;

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [checked, setChecked] = useState(false);
  useEffect(() => {
    api.session().then(
      (s) => (setSession(s), setChecked(true)),
      () => setChecked(true),
    );
  }, []);
  const signIn = useCallback(async (code: string) => {
    const s = await api.signIn(code);
    setSession(s);
    return s;
  }, []);
  const signOut = useCallback(async () => {
    try {
      await api.signOut();
    } catch (e) {
      if (!(e instanceof HttpError)) throw e;
    }
    setSession(null);
  }, []);
  return <C.Provider value={{ session, checked, signIn, signOut }}>{children}</C.Provider>;
}

export function RequireSession({ children }: { children: ReactNode }) {
  const { session, checked } = useSession();
  const loc = useLocation();
  if (!checked) return null;
  if (!session) return <Navigate to={`/sign-in?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />;
  return <>{children}</>;
}

// DONE 68: one kind of staff user. No page, menu entry or action is hidden by user type;
// what differs between people is only the data they see, and the server decides that.
