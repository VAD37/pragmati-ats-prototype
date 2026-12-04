// Calls the UI needs that `client.ts` (the back end owner's file) does not have yet, and calls whose
// error must keep the server's `field`. Same headers and fake-mode path as `client.ts`.
import { FAKE, HttpError } from './client';
import type { CvText, HrPosition, Job, List, Named, NewJob } from './types';

/** An HttpError that also says which request field the message is about, when the server names one. */
export class FieldError extends HttpError {
  field?: string;
  constructor(status: number, code: string, message: string, field?: string) {
    super(status, code, message);
    this.field = field;
  }
}

/** The error body's code, message and field, read without trusting its shape. */
function errorOf(body: unknown): { code?: string; message?: string; field?: string } {
  const e = body && typeof body === 'object' && 'error' in body ? body.error : null;
  if (!e || typeof e !== 'object') return {};
  const m = new Map<string, unknown>(Object.entries(e));
  const str = (k: string) => {
    const v = m.get(k);
    return typeof v === 'string' ? v : undefined;
  };
  return { code: str('code'), message: str('message'), field: str('field') };
}

async function send(method: string, path: string, body?: unknown): Promise<{ status: number; body: unknown }> {
  if (FAKE) {
    const fake = await import('../fake/server');
    return fake.handle(method, path, body);
  }
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (method !== 'GET') headers['X-Requested-With'] = 'app';
  if (body !== undefined) headers['Content-Type'] = 'application/json';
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

async function call<T>(method: 'GET' | 'POST' | 'PUT' | 'PATCH', path: string, body?: unknown): Promise<T> {
  const r = await send(method, path, body);
  if (r.status >= 400) {
    const e = errorOf(r.body);
    throw new FieldError(r.status, e.code || 'server_error', e.message || 'Something went wrong on the server. Try again shortly.', e.field);
  }
  return r.body as T;
}

export const calls = {
  /** The new route name first; the old one while the rename lands (ui3 brief, item 5). */
  jobRefs: () =>
    call<List<HrPosition>>('GET', '/api/job-refs').catch((e: FieldError) => {
      if (e.status === 404 || e.status === 405) return call<List<HrPosition>>('GET', '/api/hr-positions');
      throw e;
    }),
  makeJob: (b: NewJob) => call<Job>('POST', '/api/jobs', b),
  patchJob: (id: string, b: { title?: string; description?: string }) => call<Job>('PATCH', `/api/jobs/${id}`, b),
  cvText: (id: string) => call<CvText>('GET', `/api/cvs/${id}/text`),
  makeTag: (name: string) => call<Named>('POST', '/api/tags', { name }),
  setTags: (kind: 'cvs' | 'jobs' | 'applications', id: string, tag_ids: string[]) => call<List<Named>>('PUT', `/api/${kind}/${id}/tags`, { tag_ids }),
};
