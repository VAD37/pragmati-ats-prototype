import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { api, HttpError } from './api/client';
import type { Session } from './api/types';
import { forgetAll, whenSessionEnds } from './api/signout';
import { applyUi } from './ui/lowhw';

type Ctx = {
  session: Session | null;
  checked: boolean;
  /** True after a session ended under the user (a 401): the sign-in page says so. */
  ended: boolean;
  signIn: (code: string) => Promise<Session>;
  signOut: () => Promise<void>;
  /** Reads the session again: after Settings changed the client's words, colour or units. */
  refresh: () => Promise<void>;
};
const C = createContext<Ctx>(null as unknown as Ctx);
export const useSession = () => useContext(C);
/** The signed-in session. Only used inside <RequireSession>. */
export const useMe = () => useContext(C).session as Session;

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [checked, setChecked] = useState(false);
  const [ended, setEnded] = useState(false);
  const live = useRef<Session | null>(null);
  live.current = session;
  if (session) applyUi(session.client.ui); // DONE 85: before the children draw, so no animation starts on a low-hardware client
  // Gate 3, B3.1: a 401 from any call ends the session here, once: caches are emptied, the shell unmounts
  // (so every timer stops) and RequireSession sends the user to sign in, back to this page after.
  useEffect(() => {
    whenSessionEnds(() => {
      if (!live.current) return;
      forgetAll();
      setEnded(true);
      setSession(null);
    });
    return () => whenSessionEnds(null);
  }, []);
  useEffect(() => {
    api.session().then(
      (s) => (setSession(s), setChecked(true)),
      () => setChecked(true),
    );
  }, []);
  const signIn = useCallback(async (code: string) => {
    const s = await api.signIn(code);
    forgetAll();
    setEnded(false);
    setSession(s);
    return s;
  }, []);
  const signOut = useCallback(async () => {
    try {
      await api.signOut();
    } catch (e) {
      if (!(e instanceof HttpError)) throw e;
    }
    forgetAll();
    setSession(null);
  }, []);
  const refresh = useCallback(async () => {
    try {
      setSession(await api.session());
    } catch {
      /* a 401 is handled by the one handler; any other failure keeps what is shown */
    }
  }, []);
  return <C.Provider value={{ session, checked, ended, signIn, signOut, refresh }}>{children}</C.Provider>;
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
