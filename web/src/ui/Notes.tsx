import { useEffect, useState } from 'react';
import { calls, FieldError, type Note } from '../api/calls';
import { t } from '../i18n';
import { useMe } from '../session';
import { unitLabel } from './brand';
import { Dialog, Loading, toast, when } from './kit';

const NOTE_MAX = 4000; // the server's cap

/** The notes on a CV or a job: read them, write one. Notes belong to the unit; other units do not see them. */
export function NotesDialog({ kind, id, name, unitId, onClose, onChanged }: { kind: 'cv' | 'job'; id: string; name: string; unitId?: string; onClose: () => void; onChanged?: (count: number) => void }) {
  const me = useMe();
  // A job's note is for the job's unit. A CV's note is for one of the user's units; asked only when there is more than one.
  const [unit, setUnit] = useState(unitId || (me.units.length === 1 ? me.units[0].id : ''));
  const [list, setList] = useState<Note[] | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    calls.notes(kind, id).then(
      (d) => live && setList(d.items),
      () => live && setList([]),
    );
    return () => {
      live = false;
    };
  }, [kind, id]);
  const save = async () => {
    const v = text.trim();
    if (!v) return setError(t('notes.empty'));
    if (kind === 'cv' && !unit && me.units.length > 1) return setError(t('notes.unitMissing'));
    setBusy(true);
    setError(null);
    try {
      await calls.addNote(kind, id, v, unit || undefined);
      const d = await calls.notes(kind, id);
      setList(d.items);
      setText('');
      onChanged?.(d.items.length);
      toast(t('notes.saved'));
    } catch (e) {
      setError(e instanceof FieldError ? e.message : t('common.notSaved'));
    }
    setBusy(false);
  };
  return (
    <Dialog
      title={t('notes.title', { name })}
      onClose={onClose}
      footer={
        <>
          <button className="btn ghost" onClick={onClose}>
            {t('common.close')}
          </button>
          <button className="btn primary" onClick={save} disabled={busy}>
            {busy ? t('common.saving') : t('notes.add')}
          </button>
        </>
      }
    >
      {kind === 'cv' && !unitId && me.units.length > 1 && (
        <label className="field">
          <span>{t('notes.unit', { unit: unitLabel(me.units) })}</span>
          <select className="input" value={unit} onChange={(e) => (setUnit(e.target.value), setError(null))}>
            <option value="">{t('notes.unitPick')}</option>
            {me.units.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <label className="field">
        <span>{t('notes.write')}</span>
        <textarea
          className={`input${error ? ' bad' : ''}`}
          rows={3}
          maxLength={NOTE_MAX}
          value={text}
          onChange={(e) => (setText(e.target.value), setError(null))}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) void save();
          }}
        />
      </label>
      <div className={`field-msg${error ? ' bad' : ''}`} aria-live="polite">
        {error || t('notes.hint')}
      </div>
      <h3 className="ql-sub">{t('notes.before')}</h3>
      {list === null ? (
        <Loading rows={2} />
      ) : list.length === 0 ? (
        <p className="hint">{t('notes.none')}</p>
      ) : (
        <ul className="plain notes-list">
          {list.map((n) => (
            <li key={n.id}>
              <p style={{ margin: 0, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{n.body}</p>
              <span className="hint">{[n.by_name || n.by_role, when(n.at)].filter(Boolean).join(', ')}</span>
            </li>
          ))}
        </ul>
      )}
    </Dialog>
  );
}
