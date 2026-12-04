import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api/client';
import type { Band, Event } from '../api/types';
import { BAND_LABEL, DECISION_LABEL, Empty, Pager, Show, plural, usdSmall, useLoad, when } from '../ui/kit';

const STAGE_OPTS = [
  { k: '', label: 'Any stage' },
  { k: 'received', label: 'Received' },
  { k: 'read', label: 'Read' },
  { k: 'identity_hidden', label: 'Identity hidden' },
  { k: 'screened', label: 'Screened' },
];
const FAIL: Record<string, string> = { empty_file: 'the file is empty', wrong_type: 'not a PDF or Word file', cut_off_pdf: 'the PDF is cut off', work_failed: 'the work on it stopped on an error', crash: 'the system stopped while reading it' };
// Hidden reasons (api.md): unit and pay band, and person_scope for a person kept to named units (event person.restricted).
const BLOCK: Record<string, string> = { pay_band: 'a higher pay band', person_scope: 'a person kept to other units', unit: 'units you do not cover' };
// Who did it: the server's label for the role when it sends one, else who acted in the product's words (gate 3, B1.1).
const WHO: Record<string, string> = { user: 'A person', jobs: 'System', system: 'System', ai: 'AI' };

function hidden(d: Record<string, unknown>) {
  const parts: string[] = [];
  const add = (k: string, one: string, many?: string) => {
    const n = Number(d[k] || 0);
    if (n) parts.push(plural(n, one, many));
  };
  add('name', 'name');
  add('email', 'email');
  add('phone', 'phone');
  add('id_number', 'ID number');
  add('link', 'profile link');
  add('address', 'address', 'addresses');
  add('birth_date', 'birth date');
  add('employer', 'employer');
  return parts.length ? parts.join(', ') : 'nothing to hide';
}

export function say(e: Event): string {
  const d = e.details as Record<string, never>;
  switch (e.name) {
    case 'job.made':
      return `Job made from ${d.made_from === 'template' ? 'a saved job' : d.made_from === 'file' ? 'a file' : 'pasted text'}`;
    case 'criteria.drafted':
      return `AI drafted ${plural(d.count, 'criterion', 'criteria')}, ${d.must_count} must-have${d.reused ? ', from a stored draft' : ''}`;
    case 'criteria.confirmed':
      return `Criteria confirmed: ${d.count}, ${d.edited_count} edited`;
    case 'run.received':
      return `Batch received: ${plural(d.files, 'file')}`;
    case 'run.stage_changed':
      return `Run moved on: ${d.done} of ${d.total}`;
    case 'run.finished':
      return `Run finished: ${d.ok} read, ${d.skipped} skipped, ${d.failed} failed`;
    case 'cv.read':
      return `Read ${d.pages_read} of ${plural(d.pages_found, 'page')}${d.pages_image ? `. ${plural(d.pages_image, 'image page')} not read` : ''}`;
    case 'cv.failed':
      return `File failed: ${FAIL[d.reason] || 'could not be read'}`;
    case 'upload.refused':
      return `File refused: ${FAIL[d.reason] || 'not a CV file'}`;
    case 'cv.duplicate_skipped':
      return 'Repeat file skipped. No AI call';
    case 'person.restricted':
      return `Person kept to ${plural([d.units].flat().filter(Boolean).length, 'unit')}${d.reason ? `: ${d.reason}` : ''}`;
    case 'person.merged':
      return `Same person found in ${d.sources} sources, kept as one`;
    case 'cv.identity_hidden':
      return `Hidden before the AI: ${hidden(d)}`;
    case 'cv.scored':
      return `Screened: ${BAND_LABEL[d.band as Band] || 'not checked'}. ${d.reused ? 'Stored result reused' : `AI cost ${usdSmall(Number(d.cost_usd))}`}`;
    case 'list.filtered':
      return `List filtered, ${plural(d.shown, 'CV')} shown. AI calls added: ${d.ai_calls_added}`;
    case 'run.repeated':
      return `Screened again: ${d.reused} stored results reused, ${plural(d.new_calls, 'new AI call')}`;
    case 'application.decided':
      return d.field === 'band'
        ? `Fit moved from ${BAND_LABEL[d.old as Band] || 'none'} to ${BAND_LABEL[d.new as Band]}, with a reason`
        : `${DECISION_LABEL[d.new] || d.new}, with a reason`;
    case 'access.blocked':
      return `A search returned nothing: the matches belong to ${BLOCK[d.reason] || 'someone else'}`;
    case 'ai.call_refused':
      return `AI call refused: ${d.reason === 'budget' ? 'the budget limit is reached' : 'the AI is not answering'}`;
    case 'golden.stored':
      return `Golden set stored: ${d.pairs} pairs`;
    case 'eval.run_stored':
      return `AI check round ${d.round}: ${d.same_band}% same fit`;
    default:
      return e.name.replace(/[._]/g, ' ');
  }
}

export function Activity() {
  const [sp, setSp] = useSearchParams();
  const runId = sp.get('run') || '';
  const [stage, setStage] = useState('');
  const [offset, setOffset] = useState(0);
  const events = useLoad(() => api.events({ run_id: runId || undefined, stage: stage || undefined, limit: 50, offset }), [runId, stage, offset]);
  const jobs = useLoad(() => api.jobs({ limit: 200 }), []);
  const titles = useMemo(() => new Map((jobs.data?.items || []).map((j) => [j.id, j.title])), [jobs.data]);

  return (
    <div className="page wide" style={{ maxWidth: 1180 }}>
      <div className="head">
        <div className="grow">
          <h1>Activity log</h1>
          <p className="muted">Every step, as it happened. Only what you are allowed to see. No personal detail is stored here.</p>
        </div>
      </div>
      <div className="row" style={{ marginBottom: 12 }}>
        <select className="input" style={{ width: 200 }} aria-label="Stage" value={stage} onChange={(e) => (setStage(e.target.value), setOffset(0))}>
          {STAGE_OPTS.map((o) => (
            <option key={o.k} value={o.k}>
              {o.label}
            </option>
          ))}
        </select>
        {runId && (
          <span className="chip" style={{ height: 28 }}>
            One run only
            <button className="linkbtn" style={{ marginLeft: 8 }} onClick={() => (sp.delete('run'), setSp(sp), setOffset(0))}>
              Show all
            </button>
          </span>
        )}
      </div>
      <Show load={events} empty={(d) => (d.items.length ? null : <Empty title="Nothing logged yet.">{stage || runId ? 'Try another stage, or show all runs.' : 'Lines show here as soon as you make a job or upload CVs.'}</Empty>)}>
        {(d) => (
          <>
            <div className="tablewrap">
              <table className="t log">
                <thead>
                  <tr>
                    <th>When</th>
                    <th>What happened</th>
                    <th>CV</th>
                    <th>Job</th>
                    <th>Who</th>
                  </tr>
                </thead>
                <tbody>
                  {d.items.map((e) => (
                    <tr key={e.id}>
                      <td className="nowrap hint num">{when(e.at)}</td>
                      <td>{say(e)}</td>
                      <td className="clip" style={{ maxWidth: 180 }}>
                        {e.subject?.name || ''}
                        {e.item_no && !e.subject ? <span className="hint">File {e.item_no}</span> : null}
                      </td>
                      <td className="clip" style={{ maxWidth: 240 }}>
                        {e.job_id && titles.get(e.job_id) ? <Link to={`/jobs/${e.job_id}`}>{titles.get(e.job_id)}</Link> : ''}
                        {e.run_id && (
                          <Link className="hint" style={{ marginLeft: 6 }} to={`/runs/${e.run_id}`}>
                            run
                          </Link>
                        )}
                      </td>
                      <td className="nowrap muted">{e.actor_role_label || WHO[e.actor_kind] || e.actor_kind}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pager total={d.total} offset={offset} limit={50} onPage={setOffset} />
          </>
        )}
      </Show>
    </div>
  );
}
