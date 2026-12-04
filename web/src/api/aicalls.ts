// AI calls: one row per call the product made (`GET /api/ai/calls`), and the mode and model the AI runs in.
// The reply is read without trusting its shape, so a field the server names a little differently shows empty
// rather than breaking the page (the route was written while this screen was being built).
import { call } from './calls';

export type AiMode = 'mock' | 'real';
/** What the AI runs as: `mode` mock (canned replies, no money) or real, and the model's name. */
export interface AiRun {
  mode: AiMode | null;
  model: string | null;
}
export interface AiCall {
  id: string;
  at: string;
  run_id: string | null;
  job: { id: string; title: string } | null;
  cv: { id: string | null; name: string } | null;
  /** What the call was for: `read_cv`, `draft_criteria`, `judge`. */
  kind: string;
  model: string | null;
  mode: AiMode | null;
  input_tokens: number;
  output_tokens: number;
  cached_tokens: number;
  cost_usd: number;
  ms: number | null;
  /** `ok`, `reused`, `refused` or `failed`. */
  outcome: string;
}
export interface AiCalls {
  items: AiCall[];
  total: number;
  totals: { calls: number; cost_usd: number; input_tokens: number; output_tokens: number; cached_tokens: number } | null;
}

type Bag = Record<string, unknown>;
const bag = (v: unknown): Bag => (v && typeof v === 'object' ? Object.fromEntries(Object.entries(v)) : {});
const str = (v: unknown): string | null => (typeof v === 'string' && v !== '' ? v : null);
const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const numOrNull = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

export const modeOf = (v: unknown): AiMode | null => (v === 'mock' || v === 'real' ? v : null);
/** `{mode, model}` from an object that may carry them (`ai` on a run, on Operations or on the cost page). */
export const aiRun = (v: unknown): AiRun => {
  const b = bag(v);
  return { mode: modeOf(b.mode), model: str(b.model) };
};

const aiCall = (v: unknown): AiCall => {
  const b = bag(v);
  const job = bag(b.job);
  const cv = bag(b.cv);
  const jobId = str(job.id) || str(b.job_id);
  const cvName = str(cv.name) || str(cv.file_name) || str(b.cv_name);
  return {
    id: str(b.id) || '',
    at: str(b.at) || '',
    run_id: str(bag(b.run).id) || str(b.run_id),
    job: jobId ? { id: jobId, title: str(job.title) || str(b.job_title) || '' } : null,
    cv: cvName || str(cv.id) ? { id: str(cv.id), name: cvName || '' } : null,
    kind: str(b.kind) || str(b.purpose) || '',
    model: str(b.model),
    mode: modeOf(b.mode),
    input_tokens: num(b.input_tokens),
    output_tokens: num(b.output_tokens),
    cached_tokens: num(b.cached_tokens) || num(b.cache_read_tokens),
    cost_usd: num(b.cost_usd),
    ms: numOrNull(b.ms),
    outcome: str(b.outcome) || str(b.status) || 'ok',
  };
};

export const aiCalls = {
  list: async (f: { run_id?: string; job_id?: string; limit?: number; offset?: number } = {}): Promise<AiCalls> => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(f)) if (v !== undefined && v !== '') q.set(k, String(v));
    const b = bag(await call('GET', `/api/ai/calls${q.toString() ? `?${q}` : ''}`));
    const items = arr(b.items).map(aiCall);
    const tot = bag(b.totals);
    return {
      items,
      total: num(b.total) || items.length,
      totals: Object.keys(tot).length
        ? { calls: num(tot.calls) || num(tot.n), cost_usd: num(tot.cost_usd), input_tokens: num(tot.input_tokens), output_tokens: num(tot.output_tokens), cached_tokens: num(tot.cached_tokens) || num(tot.cache_read_tokens) }
        : null,
    };
  },
};
