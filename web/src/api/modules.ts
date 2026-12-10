// Calls for the Modules page and the "ask first" answer on a new job (DONE 83, 86). Shapes assumed until api.md ("Added in round 003",
// server-m) says otherwise: the report lists them. The reading is tolerant: it takes either spelling of a field.
import { call, errorOf, send, FieldError } from './calls';
import { reportStatus } from './signout';
import type { Job, NewJob } from './types';

/** What a module last did: the English line, and a stable code with plain values so a screen can word it in either language. */
export type ModuleLast = { at: string; text: string; code: string; values: Record<string, string | number> };
export type ModuleCard = {
  code: string;
  name: string; // the server's title, in English
  description: string; // the server's line, in English
  translations: Record<string, { title: string; description: string }>; // `{vi: {title, description}}` when the module has them
  installed: boolean;
  enabled: boolean;
  last: ModuleLast | null;
};

type Raw = Record<string, unknown>;
const isJob = (v: unknown): v is Job => !!v && typeof v === 'object' && 'id' in v && 'title' in v;
const str = (v: unknown) => (typeof v === 'string' ? v : '');
const rec = (v: unknown): Raw | null => (v && typeof v === 'object' ? Object.fromEntries(Object.entries(v)) : null);

function card(r: Raw): ModuleCard {
  const last = rec(r.last ?? r.last_action ?? r.last_did);
  const at = last ? str(last.at ?? last.when ?? last.time) : '';
  const text = last ? str(last.text ?? last.summary ?? last.what ?? last.name ?? last.message) : '';
  const values: ModuleLast['values'] = {};
  for (const [k, v] of Object.entries(rec(last?.values) ?? {})) if (typeof v === 'string' || typeof v === 'number') values[k] = v;
  const translations: ModuleCard['translations'] = {};
  for (const [l, v] of Object.entries(rec(r.translations) ?? {})) {
    const x = rec(v);
    if (x) translations[l] = { title: str(x.title), description: str(x.description) };
  }
  return {
    code: str(r.name ?? r.code ?? r.module),
    name: str(r.title ?? r.name),
    description: str(r.description ?? r.does ?? r.about),
    translations,
    installed: r.installed !== false,
    enabled: typeof r.on === 'boolean' ? r.on : typeof r.enabled === 'boolean' ? r.enabled : str(r.state ?? r.status) !== 'off',
    last: at || text ? { at, text, code: last ? str(last.code ?? last.event) : '', values } : null,
  };
}

/** GET /api/modules: the signed-in client's modules, in the client's order. An empty list means the client runs on the core alone. */
export async function listModules(): Promise<{ items: ModuleCard[]; total: number }> {
  const r = await call<{ items?: Raw[] } | Raw[]>('GET', '/api/modules');
  const rows = Array.isArray(r) ? r : r?.items || [];
  const items = rows.map(card);
  return { items, total: items.length };
}

/** A module asked before going on: its own question, and the field it is about. */
export type ConfirmNeeded = { question: string; field?: string };

/**
 * POST /api/jobs. A module may answer `{confirm_needed: {question, field}}` (HTTP 409) instead of refusing:
 * the caller shows the question and, on "Continue anyway", sends the same request with `confirmed: true`.
 */
export async function makeJobAsking(b: NewJob): Promise<{ job: Job } | { ask: ConfirmNeeded }> {
  const r = await send('POST', '/api/jobs', b);
  const body = rec(r.body);
  const ask = rec(body?.confirm_needed);
  if (ask) return { ask: { question: str(ask.question) || str(ask.message), field: str(ask.field) || undefined } };
  const e = rec(body?.error);
  if (e && str(e.code) === 'confirm_needed') return { ask: { question: str(e.question) || str(e.message), field: str(e.field) || undefined } };
  if (r.status >= 400) {
    reportStatus(r.status, '/api/jobs');
    const x = errorOf(r.body);
    throw new FieldError(r.status, x.code || 'server_error', x.message || 'Something went wrong on the server. Try again shortly.', x.field);
  }
  if (!isJob(r.body)) throw new FieldError(r.status, 'server_error', 'The server answered with something the page cannot read. Try again shortly.');
  return { job: r.body };
}

/** POST /api/jobs/{id}/confirm: the same question can come again here. `confirmed: true` goes on anyway. */
export async function confirmJobAsking(id: string, confirmed?: boolean): Promise<{ job: Job } | { ask: ConfirmNeeded }> {
  const r = await send('POST', `/api/jobs/${id}/confirm`, confirmed ? { confirmed: true } : undefined);
  const e = rec(rec(r.body)?.error);
  if (e && str(e.code) === 'confirm_needed') return { ask: { question: str(e.question) || str(e.message), field: str(e.field) || undefined } };
  if (r.status >= 400) {
    reportStatus(r.status, `/api/jobs/${id}/confirm`);
    const x = errorOf(r.body);
    throw new FieldError(r.status, x.code || 'server_error', x.message || 'Something went wrong on the server. Try again shortly.', x.field);
  }
  return { job: r.body as Job };
}
