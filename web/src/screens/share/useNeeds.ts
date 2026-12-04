import { useCallback, useEffect, useState } from 'react';
import type { Need } from '../../api/share';
import { usePoll } from '../../ui/kit';

// "Needs you": what waits for the recruiter's click. Read when the page changes and every 45 seconds in the background
// (the request says so with X-Background, api.md section 1). The code of the screens loads on first use, not with the app.
type Mod = typeof import('../../api/share');
let mod: Mod | null = null;
const load = () => (mod ? Promise.resolve(mod) : import('../../api/share').then((m) => (mod = m)));

export function useNeeds(page: unknown): { items: Need[]; ready: boolean } {
  const [items, setItems] = useState<Need[]>([]);
  const [ready, setReady] = useState(false);
  const ask = useCallback(() => {
    // `mod` is set after the first load, so a timed call reaches the request in the same tick and keeps its background mark.
    return (mod ? mod.share.needsYou() : load().then((m) => m.share.needsYou())).then(
      (n) => (setItems(n), setReady(true)),
      () => setReady(true),
    );
  }, []);
  useEffect(() => {
    void ask();
  }, [ask, page]);
  usePoll(true, 45000, () => void ask());
  return { items, ready };
}
