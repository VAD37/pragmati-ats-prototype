// One place that hears "the session ended" (a 401 from any call but the session routes themselves),
// and the list of things to forget when it does or when the user switches client (gate 3, B3.1).
type Fn = () => void;
let onEnded: Fn | null = null;
const forget = new Set<Fn>();

/** The session provider sets this; a 401 calls it. */
export const whenSessionEnds = (fn: Fn | null) => {
  onEnded = fn;
};
/** Called by the request code on a 401. Calls to `/api/session` itself are not reported: they decide sign-in. */
export const reportStatus = (status: number, path: string) => {
  if (status === 401 && !path.startsWith('/api/session')) onEnded?.();
};
/** A cache registers how to empty itself. */
export const onForget = (fn: Fn) => {
  forget.add(fn);
};
export const forgetAll = () => forget.forEach((f) => f());
