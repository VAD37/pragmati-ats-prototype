// Calls the UI needs that `client.ts` (the back end owner's file) does not have yet, and calls whose
// error must keep the server's `field`. Same headers and fake-mode path as `client.ts`.
import { FAKE, HttpError, backgroundNow } from './client';
import { reportStatus } from './signout';
import type { CvText, Job, JobRefItem, List, Named, NewJob } from './types';

/** An HttpError that also says which request field the message is about, when the server names one. */
export class FieldError extends HttpError {
  field?: string;
  /** `level_below_floor` names the level and the kinds it leaves out. */
  level?: string;
  missing?: string[];
  constructor(status: number, code: string, message: string, field?: string, retryAfter?: number) {
    super(status, code, message, retryAfter);
    this.field = field;
  }
}

/** The error body's code, message and field, read without trusting its shape. */
export function errorOf(body: unknown): { code?: string; message?: string; field?: string; level?: string; missing?: string[] } {
  const e = body && typeof body === 'object' && 'error' in body ? body.error : null;
  if (!e || typeof e !== 'object') return {};
  const m = new Map<string, unknown>(Object.entries(e));
  const str = (k: string) => {
    const v = m.get(k);
    return typeof v === 'string' ? v : undefined;
  };
  const miss = m.get('missing');
  return { code: str('code'), message: str('message'), field: str('field'), level: str('level'), missing: Array.isArray(miss) ? miss.filter((x): x is string => typeof x === 'string') : undefined };
}

export async function send(method: string, path: string, body?: unknown): Promise<{ status: number; body: unknown }> {
  if (FAKE) {
    const fake = await import('../fake/server');
    return fake.handle(method, path, body);
  }
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (method !== 'GET') headers['X-Requested-With'] = 'app';
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (backgroundNow()) headers['X-Background'] = '1';
  let res: Response;
  try {
    res = await fetch(path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), credentials: 'same-origin' });
  } catch {
    throw new FieldError(0, 'offline', 'The server is not answering. Check your connection and try again.');
  }
  const text = await res.text();
  let json: unknown = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    /* not JSON */
  }
  return { status: res.status, body: json };
}

export async function call<T>(method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', path: string, body?: unknown): Promise<T> {
  const r = await send(method, path, body);
  if (r.status >= 400) {
    reportStatus(r.status, path);
    const e = errorOf(r.body);
    const fe = new FieldError(r.status, e.code || 'server_error', e.message || 'Something went wrong on the server. Try again shortly.', e.field);
    fe.level = e.level;
    fe.missing = e.missing;
    throw fe;
  }
  return r.body as T;
}

export const calls = {
  /** The client's outside references to pick from (`client.job_ref.lookup`); empty for a client with none. */
  jobRefs: () => call<List<JobRefItem>>('GET', '/api/job-refs'),
  makeJob: (b: NewJob) => call<Job>('POST', '/api/jobs', b),
  patchJob: (id: string, b: { title?: string; description?: string }) => call<Job>('PATCH', `/api/jobs/${id}`, b),
  cvText: (id: string) => call<CvText>('GET', `/api/cvs/${id}/text`),
  makeTag: (name: string) => call<Named>('POST', '/api/tags', { name }),
  /** Tags are kept per unit (api.md): a CV's tags are set for the unit of the job it is shown under. */
  setTags: (kind: 'cvs' | 'jobs' | 'applications', id: string, tag_ids: string[], unit_id?: string) => call<List<Named>>('PUT', `/api/${kind}/${id}/tags`, { tag_ids, unit_id }),
};
