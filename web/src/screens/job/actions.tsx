import { useEffect, useState } from 'react';
import { api, HttpError } from '../../api/client';
import { calls } from '../../api/calls';
import type { ApplicationRow, Band, Named } from '../../api/types';
import { useMe } from '../../session';
import { BAND_LABEL, Dialog, Menu, toast, type MenuItem } from '../../ui/kit';
import { TagPicker } from '../../ui/TagPicker';
import { t } from '../../i18n';

const ORDER: Band[] = ['strong', 'good', 'partial', 'low'];
// The shortest reason kept with a decision (api.md, reason_too_short).
const REASON_MIN = 20;

type Act = { kind: 'up' | 'down' | 'reject' | 'hold' | 'pass'; row: ApplicationRow };

/** One actions menu per CV. The same list opens from the button and from a right click. */
export function useCvActions(onSaved: (r: ApplicationRow) => void, onOpen: (r: ApplicationRow) => void, unitId?: string, onShortlist?: (r: ApplicationRow) => void) {
  const me = useMe();
  const [menu, setMenu] = useState<{ row: ApplicationRow; x: number; y: number } | null>(null);
  const [act, setAct] = useState<Act | null>(null);
  const [tagging, setTagging] = useState<ApplicationRow | null>(null);

  const items = (row: ApplicationRow): MenuItem[] => {
    const can = (a: string) => row.actions.includes(a);
    const cur = row.person_band || row.band;
    const i = cur ? ORDER.indexOf(cur) : -1;
    const later = t('act.later');
    return [
      { label: t('act.open'), onPick: () => onOpen(row) },
      { label: t('act.nextStage', { stage: me.client.next_stage_label }), disabled: true, note: later },
      'sep',
      { label: i > 0 ? t('act.upTo', { band: BAND_LABEL[ORDER[i - 1]] }) : t('act.up'), disabled: !can('move_up') || i <= 0, note: i === 0 ? t('act.top') : undefined, onPick: () => setAct({ kind: 'up', row }) },
      { label: i >= 0 && i < 3 ? t('act.downTo', { band: BAND_LABEL[ORDER[i + 1]] }) : t('act.down'), disabled: !can('move_up') || i < 0 || i >= 3, onPick: () => setAct({ kind: 'down', row }) },
      { label: t('act.hold'), disabled: !can('reject') || row.decision === 'hold', onPick: () => setAct({ kind: 'hold', row }) },
      { label: t('act.reject'), danger: true, disabled: !can('reject') || row.decision === 'reject', note: row.decision === 'reject' ? t('decision.reject') : undefined, onPick: () => setAct({ kind: 'reject', row }) },
      'sep',
      { label: row.shortlisted ? t('sh.removeMenu') : t('sh.addMenu'), disabled: !onShortlist, onPick: () => onShortlist?.(row) },
      { label: t('act.note'), disabled: true, note: later },
      { label: t('act.tag'), onPick: () => setTagging(row) },
      'sep',
      { label: t('act.erase'), danger: true, disabled: true, note: later },
    ];
  };

  const open = (row: ApplicationRow, x: number, y: number) => setMenu({ row, x, y });
  const element = (
    <>
      {menu && <Menu x={menu.x} y={menu.y} items={items(menu.row)} onClose={() => setMenu(null)} label={t('act.for', { name: menu.row.card.name })} />}
      {act && (
        <DecisionDialog
          act={act}
          onClose={() => setAct(null)}
          onSaved={(r) => {
            setAct(null);
            onSaved(r);
          }}
        />
      )}
      {tagging && (
        <TagDialog
          row={tagging}
          unitId={unitId}
          onClose={() => setTagging(null)}
          onSaved={(r) => {
            setTagging(null);
            onSaved(r);
          }}
        />
      )}
    </>
  );
  return { open, element };
}

/** Tags on one CV: remove a chip, or type to find or make a tag (DONE 72). */
function TagDialog({ row, unitId, onClose, onSaved }: { row: ApplicationRow; unitId?: string; onClose: () => void; onSaved: (r: ApplicationRow) => void }) {
  const [all, setAll] = useState<Named[]>([]);
  const [on, setOn] = useState<Named[]>(row.card.tags);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    api.tags().then((d) => setAll(d.items), () => setAll([]));
  }, []);
  const add = (x: Named) => setOn((xs) => (xs.some((y) => y.id === x.id) ? xs : [...xs, x]));
  const make = async (name: string) => {
    setError(null);
    try {
      const x = await calls.makeTag(name);
      setAll((xs) => [...xs, x]);
      add(x);
    } catch (e) {
      setError(e instanceof HttpError ? e.message : t('common.notSaved'));
    }
  };
  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await calls.setTags('cvs', row.card.cv_id, on.map((x) => x.id), unitId);
      toast(t('tags.saved', { name: row.card.name }));
      onSaved({ ...row, card: { ...row.card, tags: r.items } });
    } catch (e) {
      setError(e instanceof HttpError ? e.message : t('common.notSaved'));
      setBusy(false);
    }
  };
  return (
    <Dialog
      title={t('tags.title', { name: row.card.name })}
      onClose={onClose}
      footer={
        <>
          <button className="btn ghost" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button className="btn primary" onClick={save} disabled={busy}>
            {busy ? t('common.saving') : t('common.save')}
          </button>
        </>
      }
    >
      <div className="row wrap" style={{ gap: 6, marginBottom: 10, minHeight: 28 }}>
        {on.length ? (
          on.map((x) => (
            <span key={x.id} className="chip on">
              {x.name}
              <button type="button" className="chip-x" aria-label={t('tags.remove', { name: x.name })} onClick={() => setOn((xs) => xs.filter((y) => y.id !== x.id))}>
                ×
              </button>
            </span>
          ))
        ) : (
          <span className="hint">{t('tags.noneOn')}</span>
        )}
      </div>
      <TagPicker tags={all} skip={new Set(on.map((x) => x.id))} onPick={add} onCreate={make} label={t('tags.add')} autoFocus />
      <p className="hint" style={{ marginTop: 8 }}>
        {t('tags.hint', { n: all.length })}
      </p>
      {error && (
        <div className="field-msg bad" role="alert">
          {error}
        </div>
      )}
    </Dialog>
  );
}

function DecisionDialog({ act, onClose, onSaved }: { act: Act; onClose: () => void; onSaved: (r: ApplicationRow) => void }) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { row } = act;
  const cur = row.person_band || row.band;
  const at = cur ? ORDER.indexOf(cur) : -1;
  const target = act.kind === 'up' ? ORDER[at - 1] : act.kind === 'down' ? ORDER[at + 1] : null;
  const name = row.card.name;
  const left = REASON_MIN - reason.trim().length;
  const title =
    act.kind === 'reject' ? t('dec.rejectTitle', { name }) : act.kind === 'hold' ? t('dec.holdTitle', { name }) : t(act.kind === 'up' ? 'dec.upTitle' : 'dec.downTitle', { name, band: target ? BAND_LABEL[target] : '' });
  const button = act.kind === 'reject' ? t('act.reject') : act.kind === 'hold' ? t('act.hold') : act.kind === 'up' ? t('act.up') : t('act.down');

  const save = async () => {
    if (left > 0) {
      setError(t('dec.short', { min: REASON_MIN, n: left }));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const r = await api.decide(row.id, target ? { field: 'band', value: target, reason: reason.trim() } : { field: 'decision', value: act.kind, reason: reason.trim() });
      toast(act.kind === 'reject' ? t('dec.rejected', { name }) : act.kind === 'hold' ? t('dec.held', { name }) : t('dec.moved', { name, band: target ? BAND_LABEL[target] : '' }));
      onSaved(r);
    } catch (e) {
      setError(e instanceof HttpError ? e.message : t('common.notSaved'));
      setBusy(false);
    }
  };

  return (
    <Dialog
      title={title}
      onClose={onClose}
      footer={
        <>
          <button className="btn ghost" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button className={`btn ${act.kind === 'reject' ? 'danger' : 'primary'}`} onClick={save} disabled={busy}>
            {busy ? t('common.saving') : button}
          </button>
        </>
      }
    >
      <label className="field">
        <span>{t('dec.why')}</span>
        <textarea
          className={`input${error ? ' bad' : ''}`}
          rows={3}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) save();
          }}
          placeholder={act.kind === 'reject' ? t('dec.phReject') : t('dec.phMove')}
        />
      </label>
      <div className={`field-msg${error ? ' bad' : ''}`} aria-live="polite">
        {error || (left > 0 ? t('dec.toGo', { min: REASON_MIN, n: left }) : t('dec.ready'))}
      </div>
      <p className="hint" style={{ marginTop: 10 }}>
        {act.kind === 'reject' || act.kind === 'hold' ? t('dec.noteDecision') : t('dec.noteBand', { band: row.band ? BAND_LABEL[row.band] : t('result.not_checked') })}
      </p>
    </Dialog>
  );
}
