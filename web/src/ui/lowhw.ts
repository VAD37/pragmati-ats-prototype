import type { ClientUi } from '../api/types';
import { store } from './store';

// The low-hardware look (DONE 85). Driven only by data: `session.client.ui` ({motion: "off" | "full", density: "compact" | "normal"}),
// which the client's light-screen module sets. Two attributes on the root element; the CSS at the end of styles.css does the rest
// (no animation, no transition, no glow, compact spacing), so screens written later need nothing of their own.
// The last value is kept in this browser, so the sign-in page of a weak machine is instant too.

const KEY = 'ui';

/** Sets the two root attributes from the session's `client.ui`. Missing means full motion and normal density. */
export function applyUi(ui: ClientUi | null | undefined) {
  const root = document.documentElement;
  const motion = ui?.motion === 'off' ? 'off' : 'full';
  const density = ui?.density === 'compact' ? 'compact' : 'normal';
  if (root.dataset.motion !== motion) root.dataset.motion = motion;
  if (root.dataset.density !== density) root.dataset.density = density;
  try {
    store.set(KEY, JSON.stringify({ motion, density }));
  } catch {
    /* storage may be off: the look still applies for this tab */
  }
}

/** Before the first render: the look of the last session on this machine. */
export function startUi() {
  try {
    const saved: ClientUi | null = JSON.parse(store.get(KEY) || 'null');
    applyUi(saved);
  } catch {
    applyUi(null);
  }
}
