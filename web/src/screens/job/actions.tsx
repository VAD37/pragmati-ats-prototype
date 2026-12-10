import { useState } from 'react';
import { api, HttpError } from '../../api/client';
import type { ApplicationRow, Band } from '../../api/types';
import { useMe } from '../../session';
import { BAND_LABEL, Dialog, Menu, toast, type MenuItem } from '../../ui/kit';
import { NotesDialog } from '../../ui/Notes';
import { TagsDialog } from '../../ui/Tags';
import { t } from '../../i18n';

const ORDER: Band[] = ['strong', 'good', 'partial', 'low'];
// The shortest reason kept with a decision (api.md, reason_too_short).
const REASON_MIN = 20;

type Act = { kind: 'up' | 'down' | 'reject' | 'hold'; row: ApplicationRow } | { kind: 'set'; row: ApplicationRow; band: Band };

/** One actions menu per CV. The same list opens from the button and from a right click. */
export function useCvActions(onSaved: (r: ApplicationRow) => void, onOpen: (r: ApplicationRow) => void, unitId?: string, onShortlist?: (r: ApplicationRow) => void) {
  const me = useMe();
  const [menu, setMenu] = useState<{ row: ApplicationRow; x: number; y: number } | null>(null);
  const [act, setAct] = useState<Act | null>(null);
  const [tagging, setTagging] = useState<ApplicationRow | null>(null);
  const [noting, setNoting] = useState<ApplicationRow | null>(null);

  const items = (row: ApplicationRow): MenuItem[] => {
    const can = (a: string) => row.actions.includes(a);
    const cur = row.person_band || row.band;
    const i = cur ? ORDER.indexOf(cur) : -1;
    const later = t('act.later');
    return [
      { label: t('act.open'), onPick: () => onOpen(row) },
      { label: t('act.nextStage', { stage: me.client.next_stage_label }), disabled: true, note: later },
      'sep',
      ...(cur ? [
      { label: i > 0 ? t('act.upTo', { band: BAND_LABEL[ORDER[i - 1]] }) : t('act.up'), disabled: !can('move_up') || i <= 0, note: i === 0 ? t('act.top') : undefined, onPick: () => setAct({ kind: 'up', row }) },
      { label: i >= 0 && i < 3 ? t('act.downTo', { band: BAND_LABEL[ORDER[i + 1]] }) : t('act.down'), disabled: !can('move_up') || i < 0 || i >= 3, onPick: () => setAct({ kind: 'down', row }) },
      ] : ORDER.map((band) => ({
        label: t('scr.setFit', { band: BAND_LABEL[band] }),
        disabled: !can('move_up'),
        onPick: () => setAct({ kind: 'set', row, band }),
      }))),
      { label: t('act.hold'), disabled: !can('reject') || row.decision === 'hold', onPick: () => setAct({ kind: 'hold', row }) },
      { label: t('act.reject'), danger: true, disabled: !can('reject') || row.decision === 'reject', note: row.decision === 'reject' ? t('decision.reject') : undefined, onPick: () => setAct({ kind: 'reject', row }) },
      'sep',
      { label: row.shortlisted ? t('sh.removeMenu') : t('sh.addMenu'), disabled: !onShortlist, onPick: () => onShortlist?.(row) },
      { label: t('act.note'), onPick: () => setNoting(row) },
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
        <TagsDialog
          kind="cvs"
          id={tagging.card.cv_id}
          name={tagging.card.name}
          initial={tagging.card.tags}
          unitId={unitId}
          onClose={() => setTagging(null)}
          onSaved={(items) => {
            const r = tagging;
            setTagging(null);
            onSaved({ ...r, card: { ...r.card, tags: items } });
          }}
        />
      )}
      {noting && <NotesDialog kind="cv" id={noting.card.cv_id} name={noting.card.name} unitId={unitId} onClose={() => setNoting(null)} onChanged={(n) => onSaved({ ...noting, card: { ...noting.card, note_count: n } })} />}
    </>
  );
  return { open, element };
}

function DecisionDialog({ act, onClose, onSaved }: { act: Act; onClose: () => void; onSaved: (r: ApplicationRow) => void }) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { row } = act;
  const cur = row.person_band || row.band;
  const at = cur ? ORDER.indexOf(cur) : -1;
  const target = act.kind === 'set' ? act.band : act.kind === 'up' ? ORDER[at - 1] : act.kind === 'down' ? ORDER[at + 1] : null;
  const name = row.card.name;
  const left = REASON_MIN - reason.trim().length;
  const title =
    act.kind === 'set' ? t('scr.setFitTitle', { name, band: BAND_LABEL[act.band] }) : act.kind === 'reject' ? t('dec.rejectTitle', { name }) : act.kind === 'hold' ? t('dec.holdTitle', { name }) : t(act.kind === 'up' ? 'dec.upTitle' : 'dec.downTitle', { name, band: target ? BAND_LABEL[target] : '' });
  const button = act.kind === 'set' ? t('scr.saveFit') : act.kind === 'reject' ? t('act.reject') : act.kind === 'hold' ? t('act.hold') : act.kind === 'up' ? t('act.up') : t('act.down');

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
        {act.kind === 'reject' || act.kind === 'hold' ? t('dec.noteDecision') : row.band ? t('dec.noteBand', { band: BAND_LABEL[row.band] }) : t('dec.noteDecision')}
      </p>
    </Dialog>
  );
}
