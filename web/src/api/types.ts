// Shapes from .agents/docs/architecture/api.md, section 3. Fields marked "gap" are not in api.md yet;
// the UI report lists them under "Needs from other roles".

export type Role = 'recruiter' | 'manager' | 'admin';
export type Band = 'strong' | 'good' | 'partial' | 'low';
export type Result = 'met' | 'likely' | 'partly' | 'not_found' | 'not_checked';
/** score.v2: a must-have tool not stated, likely from a role that used a tool of its family (tag name, years). */
export type Likely = { tag: string; name: string; years: number };
export type Decision = 'pass' | 'hold' | 'reject';

export interface List<T> {
  items: T[];
  total: number;
}

export interface SessionUser {
  code: string;
  name: string;
  role: Role;
  title?: string; // gap: the user's job title, shown in the shell
}
/** How a client looks on screen: data from the client's settings (`brand`), never chosen in code. */
export interface Brand {
  accent?: string | null; // a hex colour, for example "#1F6F5C"
  logo?: string | null; // a logo key: the file web/public/brands/<logo>.svg
}
export interface Session {
  user: SessionUser;
  // job_ref: the client's outside reference for a job (its own `label`); null: no field. unit_kinds: the client's words, in its order.
  client: { code: string; name: string; next_stage_label: string; link_levels: string[]; job_ref?: JobRefSetting | null; unit_kinds?: UnitKind[]; ui?: ClientUi; upload_limits?: UploadLimits; link_limits?: LinkLimits } & Brand;
  units: Unit[];
  pay_top: string | null;
  idle_minutes: number;
}
/** The client's upload sizes in whole megabytes: one CV, one request (also one ZIP), one ZIP. The one place the screen reads them. */
export type UploadLimits = { file_mb: number; request_mb: number; zip_mb: number };
/** How long a link may live: one range, hours for the client's setting and whole days for the sender. */
export type LinkLimits = { hours_min: number; hours_max: number; days_min: number; days_max: number };
/** How the client's screens are drawn (the light-screen module sets it): motion off and compact spacing for weak machines. Missing: full and normal. */
export type ClientUi = { motion?: 'off' | 'full'; density?: 'compact' | 'normal' };
export type JobRefSetting = { label: string; required: boolean; lookup?: boolean };
export type UnitKind = { kind: string; word: string; plural: string };
/** A unit of the client. The word on screen is its kind_label, from the client's data, never from code. */
export interface Unit {
  id: string;
  name: string;
  kind: string;
  kind_label?: string; // the client's word for this kind, for example "main branch", "client pod"
  kind_label_plural?: string;
  parent_id?: string | null; // the unit above, for example a branch's main branch
}
// gap: api.md says "the seeded users to pick from" with no shape
export interface PickUser {
  code: string;
  name: string;
  role: Role;
  title: string;
  client: { code: string; name: string } & Brand; // gap: accent and logo on the sign-in list
  primary?: boolean; // the client's one recruiter: one click on the sign-in page (DONE 60)
  can?: string; // old field, no longer shown
}

export interface Named {
  id: string;
  name: string;
}
export interface Template {
  id: string;
  title: string;
  level: string;
  criteria_count: number;
  pay_band?: string | null;
  criteria?: { must: boolean; kind: string; tag: string; level: string | number | null; text: string }[];
}
/** GET /api/job-refs: one outside reference a job can fill (for a bank, a budgeted position). */
export interface JobRefItem {
  id: string;
  title: string;
  unit_id: string;
  /** Client-specific fields (a bank's grade and open count) are not shown by name; `detail` is one ready line, when the server sends it. */
  grade?: string;
  open?: number;
  detail?: string;
}

export type CriterionKind = 'skill' | 'years' | 'certificate' | 'language' | 'field';
export interface Criterion {
  id?: string;
  position: number;
  must: boolean;
  kind: CriterionKind;
  tag: string;
  any_of: string[];
  level: string;
  text: string;
  drafted_by: 'ai' | 'person';
  edited: boolean;
}
export type BandCounts = { strong: number; good: number; partial: number; low: number; none: number };
export interface Job {
  id: string;
  title: string;
  unit: Named;
  external_ref?: string | null;
  description?: string | null; // gap: the full job text, editable (DONE 79)
  text?: string | null; // the same, under the template list's name
  created_at?: string;
  level: string;
  place: string;
  pay_band: string | null;
  made_from: 'template' | 'text' | 'file';
  status: 'draft' | 'confirmed' | 'closed';
  criteria_state: 'none' | 'drafting' | 'drafted' | 'failed';
  nice_half: number;
  confirmed: { role: string; name: string; at: string } | null;
  criteria: Criterion[];
  counts: {
    cvs: number;
    shortlisted: number;
    by_band: BandCounts;
    by_source: { source_id: string; name: string; count: number }[];
  };
  tags: Named[];
  note_count: number;
}
export interface NewJob {
  made_from: 'template' | 'text' | 'file';
  template_id?: string;
  text?: string;
  unit_id: string;
  title?: string;
  level?: string;
  place?: string;
  pay_band?: string;
  external_ref?: string;
  confirmed?: boolean; // DONE 86: sent again after a module asked and the recruiter chose to go on
}
/** GET /api/cvs/{id}/text: the read text by page and line. */
export interface CvText {
  pages: { page: number; status: 'text' | 'image' | 'unreadable_font' | string; lines: { id: string; text: string }[] }[];
}

export type Stage = 'receiving' | 'received' | 'read' | 'identity_hidden' | 'screened' | 'done';
export interface Run {
  id: string;
  kind: 'upload' | 'rescreen' | 'reapply' | 'golden' | 'eval';
  job: { id: string; title: string } | null;
  source: Named | null;
  by: { role: string; name: string };
  started_at: string;
  ended_at: string | null;
  stage: Stage;
  status: 'running' | 'done' | 'failed' | 'stopped';
  total: number;
  stages: { received: number; read: number; identity_hidden: number; screened: number; done: number };
  skipped: number;
  ready?: number;
  needs_file_review?: number;
  failed: number;
  ai_calls: number;
  cost_usd: number;
  ai?: { mode?: 'mock' | 'real' | null; model?: string | null }; // the AI's mode and model for this batch
  consent_at?: string | null; // null: nobody stated one and the source has no default
  consent_basis?: 'stated' | 'source_default' | 'not_stated';
}
export interface RunItem {
  no: number;
  ignored?: boolean;
  reported?: boolean;
  original_stored?: boolean | null;
  stage: Stage;
  outcome: 'ok' | 'skipped_duplicate' | 'already_held' | 'failed' | 'refused' | null;
  fail_code?: string;
  message?: string;
  file_kind: string;
  bytes_size: number;
  pages?: number | null;
  cv?: { id: string | null; file_name: string; person_id?: string } | null; // gap: person_id, for no_name_found
}

export interface Card {
  cv_id: string;
  person_id: string;
  name: string;
  title?: string | null;
  years?: number | null;
  short_line?: string | null;
  tags: Named[];
  note_count?: number;
  instruction_flag: boolean;
}
export interface Quote {
  line_id: string;
  page: number;
  text: string;
}
export type ScreeningMethod = 'ai' | 'rules_only' | 'needs_person';
export interface ApplicationRow {
  screened_by: ScreeningMethod | null;
  ai_status?: 'completed' | 'unavailable' | 'skipped' | 'not_screened' | 'unknown';
  ai_band?: Band | null;
  ats_advisory?: { method: string; matched: string[]; missing: string[]; coverage_pct: number | null } | null;
  id: string;
  card: Card;
  band: Band | null;
  person_band: Band | null;
  decision: Decision | null;
  status: string;
  shortlisted: boolean;
  missing_musts: number;
  not_checked: number;
  results: { criterion_id: string; result: Result; quote?: Quote | null; likely?: Likely | null; reason?: string | null; years?: { need: number; cv: number | null } | null; rule_version?: string | null }[];
  sources: string[];
  note_count: number;
  reused: boolean;
  actions: string[];
}
export interface ApplicationList extends List<ApplicationRow> {
  by_screened: Record<ScreeningMethod, number>;
  bands: Omit<BandCounts, 'none'>;
  ai: { calls_added: number; cost_added_usd: number };
  order: string;
}
export interface AppQuery {
  screened_by?: ScreeningMethod;
  band?: string;
  decision?: string;
  source_id?: string;
  tag?: string;
  shortlisted?: boolean;
  q?: string;
  sort?: 'missing_first' | 'best_first';
  limit?: number;
  offset?: number;
  track?: 'filter';
}

export interface QuickLook {
  card: Card;
  person: { id: string; name: string; email?: string | null; phone?: string | null; sources: { name: string; consent_at: string | null; consent_basis?: 'stated' | 'source_default' | 'not_stated' }[]; cv_count: number };
  pages_total: number;
  pages: { page: number; status: 'text' | 'image' | 'unreadable_font' }[];
  roles: { title: string; employer_kind: string; start: string; end: string; tags: string[] }[];
  facts: { kind: string; tag: string; tag_name?: string; level: string; status: string; quotes: Quote[] }[];
  on_jobs: { application_id: string; job: { id: string; title: string }; band: Band | null; status: string }[];
  file: { name: string; kind: string; bytes_size: number };
  /** Round 004: true when the file is a PDF whose bytes are stored, so `/api/cvs/{id}/pages/{n}` answers. */
  page_view?: boolean;
}

export interface Cost {
  limit_usd: number;
  warn_usd: number;
  spent_usd: number;
  held_usd: number;
  hard_cap_usd: number;
  own_usd?: number;
  outside_product_usd: number;
  per_cv_usd: number;
  runs: { run_id: string; job_title: string; cvs: number; ai_calls: number; cost_usd: number; per_cv_usd: number }[];
  other_runs?: { ai_calls: number; cost_usd: number };
  quoted_old_system: { usd_per_run: number; label: string };
}
export interface AiCheck {
  pass_line_pct: number;
  golden: { pairs: number; model: string | null; cost_usd: number; stored_at: string } | null;
  rounds: {
    round: number;
    at: string;
    what_changed: string;
    pairs: number;
    same_band_pct: number;
    within_one_pct: number;
    per_criterion_pct: number | null; // 0 or null with no verdicts: not measured
    verdicts_total?: number | null;
    hidden_kept: number;
    hidden_total: number;
    cost_usd: number;
    mode?: 'mock' | 'real' | null; // a mock round is not a real-model result
    model?: string | null;
    prompt_version?: string | null;
  }[];
}
export interface Event {
  id: string;
  at: string;
  name: string;
  stage?: string | null;
  actor_kind: string;
  actor_role: string;
  actor_role_label?: string; // the client's word for the role, when the server sends it
  actor_name?: string | null; // the user who acted, when it was a person
  actor_user_id?: string | null;
  subject_key?: string | null; // on the list; a single entry holds it in `raw`
  unit_id?: string | null;
  run_id?: string | null;
  job_id?: string | null;
  job_title?: string | null; // added by backend, round 002
  link_id?: string | null;
  item_no?: number | null;
  subject?: { cv_id: string; name: string } | null;
  details: Record<string, unknown>;
}
// gap: GET /api/home is slice C and has no shape in api.md
export interface Home {
  cvs_held: number;
  jobs_open: number;
  runs_running: number;
  links_waiting: number | null;
  answers_waiting: number | null;
  cvs_by_day: { day: string; count: number }[];
  bands: Omit<BandCounts, 'none'>;
}

export interface ApiError {
  code: string;
  message: string;
  status: number;
}
