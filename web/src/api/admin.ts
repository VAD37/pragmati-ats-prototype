// Calls and shapes for Settings that edit, erasing a person, the operations page, the numbers panel,
// the library and importing from sources (round 003, ui-c). One file, so a change of shape on the
// server side is a change here only. The shapes are those of api.md section 5 ("Added in round 003, server-c");
// the ones that section does not give are marked "assumed" and listed in the report.
import { call } from './calls';
import type { Band, Card, List, Named, Run, Unit } from './types';

const qs = (o: object) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(o)) if (v !== undefined && v !== null && v !== '') p.set(k, String(v));
  const s = p.toString();
  return s ? `?${s}` : '';
};

// ---------- Settings ----------
export interface UnitKindWord {
  kind: string;
  word: string;
  plural: string;
}
export interface SettingsValues {
  brand: { accent: string; logo?: string | null };
  unit_kinds: UnitKindWord[];
  reviewer_roles: { role: string; word: string }[];
  link_levels_offered: string[];
  link_default_level: string;
  /** What each level hides: its keys are every level the product can make. */
  level_hides: Record<string, string[]>;
  link_hours: number;
  link_max_wrong: number;
  next_stage_label: string;
  nice_half: number;
  session_idle_minutes: number;
  cv_max_age_months: number | null;
  /** Whether a CV file may be downloaded. Read only: the screens never offer a download. */
  cv_download?: boolean;
  job_ref?: unknown;
}
export interface Manager {
  reviewer_id: string;
  label: string;
  role: string;
  mock_address: string;
}
export interface SettingsUnit extends Unit {
  code?: string;
  job_count: number;
  manager?: Manager | null;
}
export interface Reviewer {
  id: string;
  label: string;
  role: string;
  role_label?: string | null;
  mock_address: string;
  unit_id?: string | null;
}
export interface RouteItem {
  step: number;
  level: string;
  reviewer_id: string;
  label?: string;
}
export type SourceKind = 'job_board' | 'referral' | 'other';
export interface SourceRow {
  id: string;
  name: string;
  kind: SourceKind | string;
  uses?: number;
  /** When the people of this source agreed, used for an upload with no time given (ISO) or null: the time of the upload (api.md, defaults 83). */
  consent_default?: string | null;
}
export interface Settings {
  client: { code: string; name: string };
  values: SettingsValues;
  units: SettingsUnit[];
  reviewers: Reviewer[];
  review_routes: { unit_id: string; items: RouteItem[] }[];
  sources: SourceRow[];
  tags: { id: string; name: string; uses?: number }[];
  templates: { id: string; title: string; level: string; pay_band?: string | null; unit?: Named | null; criteria_count: number }[];
}
export type SettingKey = keyof SettingsValues;

export interface TemplateCriterion {
  must: boolean;
  kind: string;
  tag: string;
  level?: string | number | null;
  any_of?: string[];
  text: string;
}
export interface TemplateFull {
  id: string;
  title: string;
  level: string;
  pay_band?: string | null;
  text?: string;
  criteria: TemplateCriterion[];
  criteria_count: number;
  unit?: Named | null; // the template's own unit; null when it has none
}
export type TemplateBody = { title: string; level?: string; pay_band?: string | null; unit_id?: string; text?: string; criteria: TemplateCriterion[] };

// ---------- Erasing ----------
export interface Receipt {
  id: string;
  at: string;
  by?: { name: string; role?: string } | null;
  /** Numbers only: tables, rows, matches replaced in other rows, run items unlinked, work removed, uploads waiting. */
  counts: {
    tables?: Record<string, number>;
    rows?: number;
    erased_in_other_rows?: Record<string, number>;
    run_items_unlinked?: number;
    work_removed?: number;
    uploads_waiting?: number;
  };
}

// ---------- Operations and numbers ----------
export interface Ops {
  /** When the server read it (ISO 8601 UTC). */
  at: string;
  runs: { running: number; waiting_files: number };
  work: { kind: string; ready: number; running: number; failed: number }[];
  last_run?: { id: string; kind: string; status: string; total: number; ok: number; skipped: number; failed: number; seconds: number; ai_calls: number; cost_usd: number } | null;
  ai: { calls: number; reused: number; cost_usd: number; refused: number; mode?: 'mock' | 'real' | null; model?: string | null; own_usd?: number; outside_product_usd?: number; failed?: number };
  errors: { failed_items: number; failed_work: number; http_5xx: number; outbox_set_aside?: number };
  /** Messages the outbox gave up on after its tries, with the listener that failed. */
  outbox?: { set_aside: { listener: string; event: string; code: string | null; tries: number; at: string | null }[]; total: number };
  services: { part: string; up: boolean; memory_used_bytes?: number | null; memory_limit_bytes?: number | null; requests?: number; errors?: number }[];
  /** Says the service numbers are the whole site's. */
  scope?: string;
}
export interface NumberRow {
  id: string;
  pick: string;
  flow?: string;
  label: string;
  unit: string;
  today: { value: number | null; text?: string | null; label: string; source?: string | null };
  target: { value: number | null; text?: string | null; label: string; source?: string | null };
  measured: { value?: number | null; label: string; basis?: string | null; unit?: string };
  projection?: { value: number; label: string; how?: string; unit?: string } | null;
}

// ---------- Library ----------
export interface AgedCard extends Card {
  age_days?: number;
  note_count?: number;
}
export interface CvList extends List<AgedCard> {
  hidden_old?: number;
  max_age_months?: number | null;
}
export interface Fit {
  job: { id: string; title: string; unit?: Named | null };
  band?: Band | null;
  missing_musts: number;
  not_checked: number;
  on_job: boolean;
  application_id?: string | null;
}
export interface HeldPrice {
  cvs: number;
  hidden_old: number;
  open_criteria: number;
  ai_calls_estimated: number;
  cost_estimated_usd: number;
  max_age_months?: number | null;
}
/** One import module as `GET /api/sources/waiting` sends it (api.md, "Import modules"). `waiting` is null when the mock does not answer or the sample files are not installed. */
export interface WaitingSource {
  module: string;
  title: string;
  source: { id: string | null; name: string; kind: string };
  waiting: number | null;
  /** Files in the next pull when no explicit count is requested. */
  next_pull: number | null;
  max_per_pull: number;
  /** `all`: one click takes everything that waits; `count`: one click takes a batch, however many wait (a count is no use to show). */
  pick?: 'all' | 'count';
  last: { at: string; count: number; run_id: string } | null;
  up: boolean;
  installed?: boolean;
}
export interface ImportResult {
  run: Run | null;
  files: number;
  repeats: number;
  waiting_left: number;
}

export const admin = {
  settings: () => call<Settings>('GET', '/api/settings'),
  setValue: <T>(key: SettingKey, value: T) => call<{ key: string; value: T }>('PUT', `/api/settings/${key}`, { value }),

  addUnit: (b: { name: string; kind: string; parent_id?: string | null }) => call<SettingsUnit>('POST', '/api/units', b),
  patchUnit: (id: string, b: { name?: string; kind?: string; parent_id?: string | null }) => call<SettingsUnit>('PATCH', `/api/units/${id}`, b),
  deleteUnit: (id: string) => call<void>('DELETE', `/api/units/${id}`),
  setManager: (id: string, b: { label: string; mock_address: string; role?: string }) => call<Manager>('PUT', `/api/units/${id}/manager`, b),
  setRoute: (id: string, items: { step: number; reviewer_id: string; level: string }[]) => call<List<unknown>>('PUT', `/api/units/${id}/review-route`, { items }),

  addReviewer: (b: { label: string; role: string; mock_address: string; unit_id?: string | null }) => call<Reviewer>('POST', '/api/settings/reviewers', b),
  patchReviewer: (id: string, b: Partial<{ label: string; role: string; mock_address: string; unit_id: string | null }>) => call<Reviewer>('PATCH', `/api/settings/reviewers/${id}`, b),
  deleteReviewer: (id: string) => call<void>('DELETE', `/api/settings/reviewers/${id}`),

  templates: () => call<List<TemplateFull>>('GET', '/api/job-templates'),
  addTemplate: (b: TemplateBody) => call<TemplateFull>('POST', '/api/job-templates', b),
  putTemplate: (id: string, b: TemplateBody) => call<TemplateFull>('PUT', `/api/job-templates/${id}`, b),
  deleteTemplate: (id: string) => call<void>('DELETE', `/api/job-templates/${id}`),

  sources: () => call<List<SourceRow>>('GET', '/api/sources'),
  addSource: (b: { name: string; kind: string }) => call<SourceRow>('POST', '/api/sources', b),
  patchSource: (id: string, b: { name?: string; kind?: string; consent_default?: string | null }) => call<SourceRow>('PATCH', `/api/sources/${id}`, b),
  deleteSource: (id: string) => call<void>('DELETE', `/api/sources/${id}`),

  tags: (f: { q?: string; limit?: number } = {}) => call<List<{ id: string; name: string; uses?: number }>>('GET', `/api/tags${qs(f)}`),
  addTag: (name: string) => call<Named>('POST', '/api/tags', { name }),
  patchTag: (id: string, name: string) => call<Named>('PATCH', `/api/tags/${id}`, { name }),
  deleteTag: (id: string) => call<void>('DELETE', `/api/tags/${id}`),

  // erasing a person (step 17)
  erase: (personId: string) => call<{ receipt: Receipt }>('POST', `/api/persons/${personId}/erase`),
  receipts: () => call<List<Receipt>>('GET', '/api/erasure-receipts'),

  // operations (P2) and numbers (P3)
  ops: () => call<Ops>('GET', '/api/ops'),
  numbers: () => call<List<NumberRow>>('GET', '/api/numbers'),
  /** One whole entry (an event, a run, a job): every field as the server holds it (default 87). */
  entry: (path: string) => call<Record<string, unknown>>('GET', path),

  // library
  cvs: (f: { q?: string; tag?: string; older?: 'hide' | 'show'; max_age_months?: number; limit?: number; offset?: number }) => call<CvList>('GET', `/api/cvs${qs(f)}`),
  fits: (cvId: string) => call<List<Fit>>('GET', `/api/cvs/${cvId}/fits`),
  heldPrice: (jobId: string) => call<HeldPrice>('GET', `/api/jobs/${jobId}/apply-held`),
  applyHeld: (jobId: string, b: { accept_price?: boolean; limit?: number; older?: 'hide' | 'show' }) => call<Run>('POST', `/api/jobs/${jobId}/apply-held`, b),

  // import modules (default 82, 83, 88)
  waiting: () => call<{ items: WaitingSource[]; total: number }>('GET', '/api/sources/waiting'),
  importFrom: (module: string, b: { job_id: string; count?: number }) => call<ImportResult>('POST', `/api/sources/${encodeURIComponent(module)}/import`, b),
};

export type Fault = 'none' | 'timeout' | 'invalid' | 'low_confidence';
export interface AiControl {
  enabled: boolean;
  off_until: string | null;
  fault: Fault;
  fault_until: string | null;
  faults_allowed: boolean;
  screening: 'ai' | 'rules_only' | 'needs_person';
  tenant_budget: { budget_usd: number; spent_usd: number; held_usd: number; calls: number; source: string };
}
export interface ControlChange { enabled?: boolean; minutes?: number; fault?: Fault; budget_usd_month?: number }
const controlPath = '/api/admin/ai-control';
export const aiControl = {
  get: () => call<AiControl>('GET', controlPath),
  put: (change: ControlChange) => call<AiControl>('PUT', controlPath, change),
};
