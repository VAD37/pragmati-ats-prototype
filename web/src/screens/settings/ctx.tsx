import { createContext, useContext, type ReactNode } from 'react';
import { admin, type Settings, type SettingKey } from '../../api/admin';
import { useSession } from '../../session';
import { useLoad, type Load } from '../../ui/kit';

// The whole Settings read (`GET /api/settings`) is loaded once for the page; each section reads from it and, after a change,
// reads it again and refreshes the session, so the sidebar, the forms and the colours show the change at once.
interface Ctx {
  load: Load<Settings>;
  /** Read the settings and the session again, after any change. */
  changed: () => Promise<void>;
  /** Read the settings again and nothing else (no session refresh, so the page keeps its place). */
  reread: () => Promise<void>;
  /** Save one setting by key, then read again. */
  put: <T>(key: SettingKey, value: T) => Promise<void>;
}
const C = createContext<Ctx | null>(null);
export const useSettings = (): Ctx => {
  const v = useContext(C);
  if (!v) throw new Error('useSettings outside Settings');
  return v;
};

export function SettingsProvider({ children }: { children: ReactNode }) {
  const { refresh } = useSession();
  const load = useLoad(() => admin.settings(), []);
  const changed = async () => {
    try {
      load.set(await admin.settings());
    } catch {
      load.reload();
    }
    await refresh();
  };
  const reread = async () => {
    try {
      load.set(await admin.settings());
    } catch {
      load.reload();
    }
  };
  const put = async <T,>(key: SettingKey, value: T) => {
    await admin.setValue(key, value);
    await changed();
  };
  return <C.Provider value={{ load, changed, reread, put }}>{children}</C.Provider>;
}
