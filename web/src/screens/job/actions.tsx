import { useState } from 'react';
import { api, FAKE, HttpError } from '../../api/client';
import type { ApplicationRow, Band } from '../../api/types';
import { useMe } from '../../session';
import { BAND_LABEL, Dialog, Menu, toast, type MenuItem } from '../../ui/kit';

const ORDER: Band[] = ['strong', 'good', 'partial', 'low'];

export function downloadOriginal(cvId: string) {
  if (FAKE) {
    toast('Sample data has no CV files to download.');
    return;
  }
  const a = document.createElement('a');
  a.href = api.cvFileUrl(cvId);
  a.download = '';
  a.click();
}
type Act = { kind: 'up' | 'down' | 'reject' | 'hold' | 'pass'; row: ApplicationRow };

/** One actions menu per CV. The same list opens from the button and from a right click. */
export function useCvActions(onSaved: (r: ApplicationRow) => void, onOpen: (r: ApplicationRow) => void) {
  const me = useMe();
  const [menu, setMenu] = useState<{ row: ApplicationRow; x: number; y: number } | null>(null);
  const [act, setAct] = useState<Act | null>(null);

  const items = (row: ApplicationRow): MenuItem[] => {
    const can = (a: string) => row.actions.includes(a);
    const cur = row.person_band || row.band;
    const i = cur ? ORDER.indexOf(cur) : -1;
    const later = 'Later';
    return [
      { label: 'Open quick look', onPick: () => onOpen(row) },
      { label: `Move to ${me.client.next_stage_label}`, disabled: true, note: later },
      'sep',
      { label: i > 0 ? `Move up to ${BAND_LABEL[ORDER[i - 1]]}` : 'Move up', disabled: !can('move_up') || i <= 0, note: i === 0 ? 'Already top' : undefined, onPick: () => setAct({ kind: 'up', row }) },
      { label: i >= 0 && i < 3 ? `Move down to ${BAND_LABEL[ORDER[i + 1]]}` : 'Move down', disabled: !can('move_up') || i < 0 || i >= 3, onPick: () => setAct({ kind: 'down', row }) },
      { label: 'Put on hold', disabled: !can('reject') || row.decision === 'hold', onPick: () => setAct({ kind: 'hold', row }) },
      { label: 'Reject', danger: true, disabled: !can('reject') || row.decision === 'reject', note: row.decision === 'reject' ? 'Rejected' : undefined, onPick: () => setAct({ kind: 'reject', row }) },
      'sep',
      { label: 'Add to shortlist', disabled: true, note: later },
      { label: 'Write a note', disabled: true, note: later },
      { label: 'Add a tag', disabled: true, note: later },
      'sep',
      { label: 'Download the original CV', disabled: !can('open_original'), onPick: () => downloadOriginal(row.card.cv_id) },
      ...(me.user.role === 'admin' ? [{ label: 'Erase this person', danger: true, disabled: true, note: later } as MenuItem] : []),
    ];
  };

  const open = (row: ApplicationRow, x: number, y: number) => setMenu({ row, x, y });
  const element = (
    <>
      {menu && <Menu x={menu.x} y={menu.y} items={items(menu.row)} onClose={() => setMenu(null)} label={`Actions for ${menu.row.card.name}`} />}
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
    </>
  );
  return { open, element };
}

function DecisionDialog({ act, onClose, onSaved }: { act: Act; onClose: () => void; onSaved: (r: ApplicationRow) => void }) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { row } = act;
  const cur = (row.person_band || row.band) as Band;
  const target = act.kind === 'up' ? ORDER[ORDER.indexOf(cur) - 1] : act.kind === 'down' ? ORDER[ORDER.indexOf(cur) + 1] : null;
  const left = 20 - reason.trim().length;
  const title =
    act.kind === 'reject' ? `Reject ${row.card.name}` : act.kind === 'hold' ? `Put ${row.card.name} on hold` : `Move ${row.card.name} ${act.kind} to ${BAND_LABEL[target!]}`;
  const button = act.kind === 'reject' ? 'Reject' : act.kind === 'hold' ? 'Put on hold' : act.kind === 'up' ? 'Move up' : 'Move down';

  const save = async () => {
    if (left > 0) {
      setError(`The reason needs 20 characters or more. Add ${left} more.`);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const r = await api.decide(row.id, target ? { field: 'band', value: target, reason: reason.trim() } : { field: 'decision', value: act.kind, reason: reason.trim() });
      toast(act.kind === 'reject' ? `${row.card.name} rejected.` : act.kind === 'hold' ? `${row.card.name} on hold.` : `${row.card.name} moved to ${BAND_LABEL[target!]}.`);
      onSaved(r);
    } catch (e) {
      setError(e instanceof HttpError ? e.message : 'Not saved. Try again.');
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
            Cancel
          </button>
          <button className={`btn ${act.kind === 'reject' ? 'danger' : 'primary'}`} onClick={save} disabled={busy}>
            {busy ? 'Saving' : button}
          </button>
        </>
      }
    >
      <label className="field">
        <span>Why?</span>
        <textarea
          className={`input${error ? ' bad' : ''}`}
          rows={3}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) save();
          }}
          placeholder={act.kind === 'reject' ? 'For example: no cash handling; teller work was a 3-month internship' : 'For example: led a KYC rollout at her branch, page 2'}
        />
      </label>
      <div className={`field-msg${error ? ' bad' : ''}`} aria-live="polite">
        {error || (left > 0 ? `20 characters or more. ${left} to go.` : 'Ready to save.')}
      </div>
      <p className="hint" style={{ marginTop: 10 }}>
        {act.kind === 'reject' || act.kind === 'hold'
          ? 'The AI never rejects. Your reason is kept with this person and cannot be changed.'
          : `The AI's band (${BAND_LABEL[row.band as Band]}) stays beside yours. Your reason cannot be changed.`}
      </p>
    </Dialog>
  );
}
