import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api/client';
import type { Band, Event } from '../api/types';
import { BAND_LABEL, DECISION_LABEL, Empty, Pager, Show, usdSmall, useLoad, when } from '../ui/kit';
import { EntryDialog } from '../ui/Entry';
import { eventWord, fieldWord } from '../ui/words';
import { isKey, t, type Key } from '../i18n';

const STAGE_KEYS = ['', 'received', 'read', 'identity_hidden', 'screened'] as const;
const word = (prefix: string, k: unknown, fallback: Key): string => {
  const key = `${prefix}.${String(k)}`;
  return t(isKey(key) ? key : fallback);
};
const stageWord = (k: string): string => word('act.stage', k || 'any', 'act.stage.any');
/** A count with its noun, one key per form (`prefix.one`, `prefix.other`), for prefixes made at run time. */
const tn = (prefix: string, n: number, v: Record<string, string | number> = {}): string => {
  const key = `${prefix}.${n === 1 ? 'one' : 'other'}`;
  return isKey(key) ? t(key, { ...v, n }) : key;
};
const isBand = (v: string): v is Band => v in BAND_LABEL;
const bandWord = (v: string): string => (isBand(v) ? BAND_LABEL[v] : '');
const HIDE_KEYS = ['name', 'email', 'phone', 'id_number', 'link', 'address', 'birth_date', 'employer'];

function hidden(d: Record<string, unknown>) {
  const parts = HIDE_KEYS.filter((k) => Number(d[k] || 0)).map((k) => tn(`act.hide.${k}`, Number(d[k])));
  return parts.length ? parts.join(', ') : t('act.hide.nothing');
}

/** The one line the log shows for an entry, in the reader's language. An unknown name shows in its own words. */
export function say(e: Event): string {
  const d = e.details;
  const n = (k: string) => Number(d[k] ?? 0);
  const v = (k: string) => String(d[k] ?? '');
  switch (e.name) {
    case 'job.made':
      return t(`act.s.job.made.${v('made_from') === 'template' ? 'template' : v('made_from') === 'file' ? 'file' : 'text'}`);
    case 'criteria.drafted':
      return tn('act.s.drafted', n('count'), { must: n('must_count'), from: d.reused ? t('act.s.fromDraft') : '' });
    case 'criteria.confirmed':
      return t('act.s.confirmed', { n: n('count'), edited: n('edited_count') });
    case 'run.received':
      return tn('act.s.received', n('files'));
    case 'run.stage_changed':
      return t('act.s.stage', { done: n('done'), total: n('total') });
    case 'run.finished':
      return t('act.s.finished', { ok: n('ok'), skipped: n('skipped'), failed: n('failed') });
    case 'cv.read':
      return tn('act.s.read', n('pages_found'), { read: n('pages_read') }) + (n('pages_image') ? tn('act.s.readImg', n('pages_image')) : '');
    case 'cv.failed':
      return t('act.s.cvFailed', { why: word('act.fail', v('reason'), 'act.fail.other') });
    case 'upload.refused':
      return t('act.s.refused', { why: word('act.fail', v('reason'), 'act.fail.notcv') });
    case 'cv.duplicate_skipped':
      return t('act.s.dup');
    case 'person.restricted': {
      const units = [d.units].flat().filter(Boolean).length;
      return tn('act.s.restricted', units, { why: v('reason') ? `: ${v('reason')}` : '' });
    }
    case 'person.merged':
      return t('act.s.merged', { n: n('sources') });
    case 'cv.identity_hidden':
      return t('act.s.hidden', { what: hidden(d) });
    case 'cv.scored':
      return v('band')
        ? t('act.s.scored', { band: bandWord(v('band')), cost: d.reused ? t('act.s.reused') : t('act.s.cost', { usd: usdSmall(n('cost_usd')) }) })
        : t('act.s.scoredNone');
    case 'list.filtered':
      return tn('act.s.filtered', n('shown'), { calls: n('ai_calls_added') });
    case 'run.repeated':
      return tn('act.s.repeated', n('new_calls'), { reused: v('reused') });
    case 'application.decided':
      return v('field') === 'band'
        ? t('act.s.bandMoved', { from: bandWord(v('old')) || t('act.s.none'), to: bandWord(v('new')) })
        : t('act.s.decided', { what: DECISION_LABEL[v('new')] || v('new') });
    case 'access.blocked':
      return t('act.s.blocked', { who: word('act.block', v('reason'), 'act.block.other') });
    case 'ai.call_refused':
      return t(v('reason') === 'budget' ? 'act.s.aiRefused.budget' : 'act.s.aiRefused.down');
    case 'golden.stored':
      return t('act.s.golden', { n: n('pairs') });
    case 'eval.run_stored':
      return t('act.s.evalRound', { round: n('round'), same: n('same_band') });
    default:
      return eventWord(e.name);
  }
}

const SHOWN_FIELDS = 2;
/** The fields this entry has, as short "name value" pieces; the rest are one click away. */
function fieldsOf(e: Event, title: string | undefined): { k: string; v: string }[] {
  const out: { k: string; v: string }[] = [];
  if (e.subject?.name) out.push({ k: t('act.f.cv'), v: e.subject.name });
  else if (e.item_no) out.push({ k: t('act.f.file'), v: String(e.item_no) });
  if (e.job_id && title) out.push({ k: t('act.f.job'), v: title });
  if (e.stage) out.push({ k: 'stage', v: stageWord(e.stage) });
  for (const [k, v] of Object.entries(e.details || {})) {
    if (v === null || v === undefined || typeof v === 'object') continue;
    out.push({ k: fieldWord(k), v: String(v) });
  }
  return out;
}

export function Activity() {
  const [sp, setSp] = useSearchParams();
  const runId = sp.get('run') || '';
  const [stage, setStage] = useState('');
  const [offset, setOffset] = useState(0);
  const [open, setOpen] = useState<Event | null>(null);
  const events = useLoad(() => api.events({ run_id: runId || undefined, stage: stage || undefined, limit: 50, offset }), [runId, stage, offset]);
  const jobs = useLoad(() => api.jobs({ limit: 200 }), []);
  const titles = useMemo(() => new Map((jobs.data?.items || []).map((j) => [j.id, j.title])), [jobs.data]);

  return (
    <div className="page wide" style={{ maxWidth: 1180 }}>
      <div className="head">
        <div className="grow">
          <h1>{t('act.h1')}</h1>
          <p className="muted">{t('act.lede')}</p>
        </div>
      </div>
      <div className="row" style={{ marginBottom: 12 }}>
        <select className="input" style={{ width: 200 }} aria-label={t('act.stage')} value={stage} onChange={(e) => (setStage(e.target.value), setOffset(0))}>
          {STAGE_KEYS.map((k) => (
            <option key={k} value={k}>
              {stageWord(k)}
            </option>
          ))}
        </select>
        {runId && (
          <span className="chip" style={{ height: 28 }}>
            {t('act.oneRun')}
            <button className="linkbtn" style={{ marginLeft: 8 }} onClick={() => (sp.delete('run'), setSp(sp), setOffset(0))}>
              {t('act.showAll')}
            </button>
          </span>
        )}
      </div>
      <Show load={events} empty={(d) => (d.items.length ? null : <Empty title={t('act.none')}>{stage || runId ? t('act.noneTry') : t('act.noneFirst')}</Empty>)}>
        {(d) => (
          <>
            <div className="tablewrap">
              <table className="t log">
                <thead>
                  <tr>
                    <th>{t('act.col.time')}</th>
                    <th>{t('act.col.what')}</th>
                    <th>{t('act.col.who')}</th>
                    <th>{t('act.col.fields')}</th>
                  </tr>
                </thead>
                <tbody>
                  {d.items.map((e) => {
                    const fields = fieldsOf(e, titles.get(e.job_id || ''));
                    const what = say(e);
                    return (
                      <tr key={e.id} className="click" onClick={() => setOpen(e)}>
                        <td className="nowrap hint num">{when(e.at)}</td>
                        <td>
                          <button className="linkbtn rowopen" aria-label={t('act.openEntry', { what })} onClick={(ev) => (ev.stopPropagation(), setOpen(e))}>
                            {what}
                          </button>
                        </td>
                        <td className="nowrap muted">{e.actor_name ? `${e.actor_name}, ` : ''}{e.actor_role_label || word('act.who', e.actor_kind, 'act.who.system')}</td>
                        <td className="logfields">
                          {fields.slice(0, SHOWN_FIELDS).map((f) => (
                            <span key={f.k} className="chip fld">
                              <span className="hint">{f.k}</span> {f.v}
                            </span>
                          ))}
                          {fields.length > SHOWN_FIELDS && <span className="hint">{t('act.f.more', { n: fields.length - SHOWN_FIELDS })}</span>}
                          {e.run_id && (
                            <Link className="hint" onClick={(ev) => ev.stopPropagation()} to={`/runs/${e.run_id}`}>
                              {t('act.f.run')}
                            </Link>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pager total={d.total} offset={offset} limit={50} onPage={setOffset} />
          </>
        )}
      </Show>
      {open && <EntryDialog title={say(open)} path={`/api/events/${open.id}`} initial={{ ...open }} onClose={() => setOpen(null)} />}
    </div>
  );
}
