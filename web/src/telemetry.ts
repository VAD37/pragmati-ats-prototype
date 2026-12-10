// Client UI telemetry: track(event, props) queues an event, a timer sends batches to POST /api/telemetry/events.
// The server refuses an unknown event, an unknown prop key and any value that looks like a name, email, phone, URL or
// long text (app/core/telemetry_registry.py). So send ids, counts, flags and short codes only. Never throws, never blocks.
import { onForget } from './api/signout';
export type Props = Record<string, string | number | boolean | null>;
type Queued = { event: string; props: Props };

const MAX_BATCH = 25;
const FLUSH_MS = 2000;
let queue: Queued[] = [];
let timer: ReturnType<typeof setTimeout> | undefined;
let stopped = false; // set when the server answers 401/403: this user may not send

let generation = 0;
onForget(() => {
  generation++;
  queue = [];
  clearTimeout(timer);
  timer = undefined;
  stopped = false;
});

export function track(event: string, props: Props = {}): void {
  if (stopped) return;
  queue.push({ event, props });
  if (queue.length >= MAX_BATCH) void flush();
  else if (!timer) timer = setTimeout(() => void flush(), FLUSH_MS);
}

export async function flush(): Promise<void> {
  if (timer) clearTimeout(timer);
  timer = undefined;
  const batch = queue.splice(0, MAX_BATCH);
  if (!batch.length) return;
  const session = generation;
  try {
    const r = await fetch('/api/telemetry/events', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'app', 'X-Background': '1' },
      body: JSON.stringify({ events: batch }),
      keepalive: true,
    });
    if (session === generation && (r.status === 401 || r.status === 403)) stopped = true;
    // 422: the batch was refused whole (a bug in a caller); dropped on purpose, never retried.
  } catch {
    /* offline: the events are dropped, telemetry never breaks a screen */
  }
  if (session === generation && !timer && queue.length) timer = setTimeout(() => void flush(), FLUSH_MS);
}
