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
  job_id: string | null;
  /** The CV the call was about, by the key the log's events carry; null for a criteria draft or a CV the user may not see. */
  cv: { id: string | null; ref: string } | null;
  /** What the call was for: `read`, `judge` or `draft`. */
  kind: string;
  model: string | null;
  mode: AiMode | null;
  input_tokens: number;
  output_tokens: number;
  cached_tokens: number;
  cost_usd: number;
  ms: number | null;
  /** `ok`, `reused`, `refused`, `retried` or `failed`. */
  outcome: string;
  /** A code, never a text: timeout, down, malformed, refused. */
  fail_code: string | null;
}
export interface AiTotals {
  calls: number;
  reused: number;
  failed: number;
  cost_usd: number;
  input_tokens: number;
  output_tokens: number;
  cached_tokens: number;
}
export interface AiCalls {
  items: AiCall[];
  total: number;
  totals: AiTotals | null;
  /** Totals per batch that matches. */
  runs: (AiTotals & { run_id: string; mode: AiMode | null; model: string | null })[];
  ai: AiRun;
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
  const cv = bag(b.cv);
  const ref = str(cv.subject_key) || str(b.subject_key);
  return {
    id: str(b.id) || '',
    at: str(b.at) || '',
    run_id: str(b.run_id),
    job_id: str(b.job_id),
    cv: ref || str(cv.id) ? { id: str(cv.id), ref: ref || '' } : null,
    kind: str(b.kind) || '',
    model: str(b.model),
    mode: modeOf(b.mode),
    input_tokens: num(b.input_tokens),
    output_tokens: num(b.output_tokens),
    cached_tokens: num(b.cache_read_tokens) || num(b.cached_tokens),
    cost_usd: num(b.cost_usd),
    ms: numOrNull(b.ms),
    outcome: str(b.outcome) || 'ok',
    fail_code: str(b.fail_code),
  };
};
const totals = (v: unknown): AiTotals => {
  const b = bag(v);
  return { calls: num(b.calls), reused: num(b.reused), failed: num(b.failed), cost_usd: num(b.cost_usd), input_tokens: num(b.input_tokens), output_tokens: num(b.output_tokens), cached_tokens: num(b.cache_read_tokens) || num(b.cached_tokens) };
};

export const aiCalls = {
  list: async (f: { run_id?: string; job_id?: string; limit?: number; offset?: number } = {}): Promise<AiCalls> => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(f)) if (v !== undefined && v !== '') q.set(k, String(v));
    const b = bag(await call('GET', `/api/ai/calls${q.toString() ? `?${q}` : ''}`));
    const items = arr(b.items).map(aiCall);
    return {
      items,
      total: num(b.total) || items.length,
      totals: Object.keys(bag(b.totals)).length ? totals(b.totals) : null,
      runs: arr(b.runs).map((r) => ({ ...totals(r), run_id: str(bag(r).run_id) || '', mode: modeOf(bag(r).mode), model: str(bag(r).model) })),
      ai: aiRun(b.ai),
    };
  },
};
