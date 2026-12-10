// One typed client for the routes in .agents/docs/architecture/api.md.
// Real mode calls /api/* on the same origin. Fake mode (VITE_FAKE_API=1) answers from
// src/fake/data.json with the same shapes, so screens can be built before the back end.
import { reportStatus } from './signout';
import type {
  AiCheck, ApiError, AppQuery, ApplicationList, ApplicationRow, Cost, Event, Home, Job, List, Named,
  NewJob, PickUser, QuickLook, Run, RunItem, Session, Template, Criterion, Card,
} from './types';

export const FAKE = import.meta.env.VITE_FAKE_API === '1';

export class HttpError extends Error implements ApiError {
  code: string;
  status: number;
  /** Seconds from the Retry-After header (429 and 503), when the server sent one. */
  retryAfter?: number;
  constructor(status: number, code: string, message: string, retryAfter?: number) {
    super(message);
    this.code = code;
    this.status = status;
    this.retryAfter = retryAfter;
  }
}

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

// A request made on a timer carries X-Background: 1, so it does not keep the session alive (api.md, section 1).
let background = false;
export function inBackground<T>(fn: () => T): T {
  background = true;
  try {
    return fn();
  } finally {
    background = false;
  }
}

/** True while a timed refresh runs (read by calls.ts). */
export const backgroundNow = () => background;

export const isBackground = () => background;

async function request<T>(method: Method, path: string, body?: unknown, raw?: { data: Blob; headers: Record<string, string> }): Promise<T> {
  const isBackground = background; // read before the first await
  if (FAKE) {
    const fake = await import('../fake/server');
    const r = await fake.handle(method, path, body, raw);
    if (r.status >= 400) {
      reportStatus(r.status, path);
      const e = (r.body as { error: { code: string; message: string } }).error;
      throw new HttpError(r.status, e.code, e.message, r.retryAfter);
    }
    return r.body as T;
  }
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (method !== 'GET') headers['X-Requested-With'] = 'app';
  if (isBackground) headers['X-Background'] = '1';
  let payload: BodyInit | undefined;
  if (raw) {
    Object.assign(headers, raw.headers);
    payload = raw.data;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  let res: Response;
  try {
    res = await fetch(path, { method, headers, body: payload, credentials: 'same-origin' });
  } catch {
    throw new HttpError(0, 'offline', 'The server is not answering. Check your connection and try again.');
  }
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  let json: unknown = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    /* not JSON */
  }
  if (!res.ok) {
    reportStatus(res.status, path);
    const e = (json as { error?: { code: string; message: string } } | null)?.error;
    const ra = Number(res.headers.get('Retry-After'));
    throw new HttpError(res.status, e?.code || 'server_error', e?.message || 'Something went wrong on the server. Try again in a minute.', Number.isFinite(ra) && ra > 0 ? ra : undefined);
  }
  return json as T;
}

const qs = (o: object) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(o)) if (v !== undefined && v !== null && v !== '') p.set(k, String(v));
  const s = p.toString();
  return s ? `?${s}` : '';
};

export const api = {
  health: () => request<{ ok: boolean; commit: string }>('GET', '/api/health'),

  // session
  users: () => request<List<PickUser>>('GET', '/api/session/users'),
  signIn: (user_code: string) => request<Session>('POST', '/api/session', { user_code }),
  session: () => request<Session>('GET', '/api/session'),
  signOut: () => request<void>('DELETE', '/api/session'),

  // lists for forms
  units: () => request<List<Named & { kind: string }>>('GET', '/api/units'),
  sources: () => request<List<Named>>('GET', '/api/sources'),
  templates: () => request<List<Template>>('GET', '/api/job-templates'),
  tags: () => request<List<Named>>('GET', '/api/tags'),

  // jobs
  jobs: (f: { status?: string; tag?: string; q?: string; limit?: number; offset?: number } = {}) => request<List<Job>>('GET', `/api/jobs${qs(f)}`),
  job: (id: string) => request<Job>('GET', `/api/jobs/${id}`),
  makeJob: (b: NewJob) => request<Job>('POST', '/api/jobs', b),
  jobFile: (id: string, file: File) =>
    request<void>('PUT', `/api/jobs/${id}/file`, undefined, { data: file, headers: { 'Content-Type': file.type || 'application/octet-stream', 'X-File-Name': encodeURIComponent(file.name) } }),
  patchJob: (id: string, b: Partial<Pick<Job, 'title' | 'level' | 'place' | 'pay_band' | 'nice_half'>>) => request<Job>('PATCH', `/api/jobs/${id}`, b),
  putCriteria: (id: string, criteria: Criterion[]) => request<Job>('PUT', `/api/jobs/${id}/criteria`, { criteria }),
  confirm: (id: string) => request<Job>('POST', `/api/jobs/${id}/confirm`),
  rescreen: (id: string) => request<Run>('POST', `/api/jobs/${id}/rescreen`),
  setShortlist: (applicationId: string, on: boolean) => request<ApplicationRow>('PUT', `/api/applications/${applicationId}/shortlist`, { on }),

  // runs
  startRun: (b: { job_id: string; source_id?: string; consent_at?: string; kind: 'upload' }) => request<Run>('POST', '/api/runs', b),
  sendFile: (runId: string, file: File) =>
    request<{ upload_id: string; accept_ms: number }>('PUT', `/api/runs/${runId}/files`, undefined, {
      data: file,
      headers: { 'Content-Type': 'application/octet-stream', 'X-File-Name': encodeURIComponent(file.name) },
    }),
  closeRun: (runId: string) => request<Run>('POST', `/api/runs/${runId}/close`),
  stopRun: (runId: string) => request<Run>('POST', `/api/runs/${runId}/stop`),
  setPersonName: (personId: string, name: string) => request<void>('PUT', `/api/persons/${personId}/name`, { name }),
  runs: (f: { job_id?: string; kind?: string; status?: string; limit?: number; offset?: number } = {}) => request<List<Run>>('GET', `/api/runs${qs(f)}`),
  run: (id: string) => request<Run>('GET', `/api/runs/${id}`),
  runItems: (id: string, f: { outcome?: string; limit?: number; offset?: number } = {}) => request<List<RunItem>>('GET', `/api/runs/${id}/items${qs(f)}`),
  triageItem: (id: string, no: number, action: 'ignore' | 'report') => request<void>('POST', `/api/runs/${id}/items/${no}/triage`, { action }),

  // screening
  applications: (jobId: string, f: AppQuery) => request<ApplicationList>('GET', `/api/jobs/${jobId}/applications${qs(f)}`),
  application: (id: string) => request<ApplicationRow>('GET', `/api/applications/${id}`),
  decide: (id: string, b: { field: 'band' | 'decision'; value: string; reason: string }) => request<ApplicationRow>('POST', `/api/applications/${id}/decisions`, b),

  // CVs
  cvs: (f: { q?: string; tag?: string; role?: string; job_id?: string; limit?: number; offset?: number }) => request<List<Card>>('GET', `/api/cvs${qs(f)}`),
  cv: (id: string) => request<QuickLook>('GET', `/api/cvs/${id}`),

  // numbers
  cost: () => request<Cost>('GET', '/api/cost'),
  setBudget: (limit_usd: number) => request<Cost>('PUT', '/api/budget', { limit_usd }),
  aiCheck: () => request<AiCheck>('GET', '/api/ai-check'),
  startCheck: () => request<{ queued: boolean; round: number; pairs: number }>('POST', '/api/ai-check/rounds'),
  events: (f: { run_id?: string; job_id?: string; name?: string; stage?: string; limit?: number; offset?: number }) => request<List<Event>>('GET', `/api/events${qs(f)}`),
  home: () => request<Home>('GET', '/api/home'),
};
