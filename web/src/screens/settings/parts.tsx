import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { HttpError } from '../../api/client';
import { FieldError } from '../../api/calls';
import { Dialog } from '../../ui/kit';
import { t, type Key } from '../../i18n';
import '../admin/admin.css';

/** What the last save said: nothing yet, saving, saved, or why not (with the field the server named). */
export type SaveState = { s: 'idle' | 'saving' | 'saved' | 'error'; msg?: string; field?: string };

/** One save at a time per place on the page. `run` returns the result, or undefined when the save failed (the state says why). */
export function useSave() {
  const [st, setSt] = useState<SaveState>({ s: 'idle' });
  const alive = useRef(true);
  useEffect(() => () => void (alive.current = false), []);
  async function run<T>(fn: () => Promise<T>): Promise<T | undefined> {
    setSt({ s: 'saving' });
    try {
      const r = await fn();
      if (alive.current) setSt({ s: 'saved' });
      return r;
    } catch (e) {
      if (alive.current) setSt({ s: 'error', msg: e instanceof HttpError ? e.message : t('common.notSaved'), field: e instanceof FieldError ? e.field : undefined });
      return undefined;
    }
  }
  return { st, run, clear: () => setSt({ s: 'idle' }) };
}

/** One line under a control: "Saving", "Saved at once" or the server's words. Read out when it changes. */
export function SaveNote({ st, field }: { st: SaveState; field?: string }) {
  // An error naming another field is shown by that field, not here.
  const mine = st.s !== 'error' || !st.field || !field || st.field === field;
  const text = !mine ? '' : st.s === 'saving' ? t('common.saving') : st.s === 'saved' ? t('set.saved') : st.s === 'error' ? st.msg || t('common.notSaved') : '';
  return (
    <span className={`save-note ${st.s === 'saved' ? 'ok' : st.s === 'error' && mine ? 'bad' : ''}`} role="status" aria-live="polite">
      {text}
    </span>
  );
}

/** A text box that saves when you leave it or press Enter, if the text changed. Escape puts the old text back. */
export function InlineText({
  value, onSave, label, max = 80, placeholder, field, width, hideLabel = true,
}: {
  value: string;
  onSave: (v: string) => Promise<unknown>;
  label: string;
  max?: number;
  placeholder?: string;
  field?: string;
  width?: number | string;
  hideLabel?: boolean;
}) {
  const [v, setV] = useState(value);
  const focus = useRef(false);
  const { st, run } = useSave();
  const id = useId();
  useEffect(() => {
    if (!focus.current) setV(value);
  }, [value]);
  const commit = async () => {
    const x = v.replace(/\s+/g, ' ').trim();
    if (x === value) {
      setV(value);
      return;
    }
    await run(async () => {
      await onSave(x);
      return true;
    }); // on a refusal the typed text stays, with the server's words beside it
  };
  const bad = st.s === 'error' && (!st.field || !field || st.field === field);
  return (
    <span className="inl" style={width ? { width } : undefined}>
      <label className={hideLabel ? 'sr' : 'field-label'} htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        className={`input${bad ? ' bad' : ''}`}
        value={v}
        maxLength={max}
        placeholder={placeholder}
        aria-invalid={bad || undefined}
        aria-describedby={`${id}-n`}
        onFocus={() => (focus.current = true)}
        onChange={(e) => setV(e.target.value)}
        onBlur={() => {
          focus.current = false;
          void commit();
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
          if (e.key === 'Escape') {
            setV(value);
            (e.target as HTMLInputElement).blur();
          }
        }}
      />
      <span id={`${id}-n`}>
        <SaveNote st={st} field={field} />
      </span>
    </span>
  );
}

/** A select that saves on change. */
export function PickSave({ value, options, onSave, label, empty }: { value: string; options: { value: string; label: string }[]; onSave: (v: string) => Promise<unknown>; label: string; empty?: string }) {
  const { st, run } = useSave();
  const id = useId();
  return (
    <span className="inl">
      <label className="sr" htmlFor={id}>
        {label}
      </label>
      <select id={id} className="sel" value={value} onChange={(e) => void run(() => onSave(e.target.value))}>
        {empty !== undefined && <option value="">{empty}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <SaveNote st={st} />
    </span>
  );
}

/** "Remove this?" with what will go, before any removal. */
export function ConfirmRemove({ title, children, onYes, onClose, yes }: { title: string; children: ReactNode; onYes: () => Promise<unknown>; onClose: () => void; yes?: Key }) {
  const { st, run } = useSave();
  return (
    <Dialog
      title={title}
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button
            className="btn danger"
            disabled={st.s === 'saving'}
            onClick={async () => {
              const done = await run(async () => {
                await onYes();
                return true;
              });
              if (done) onClose(); // a refusal stays in the dialog, in the server's words
            }}
          >
            {t(yes || 'set.remove')}
          </button>
        </>
      }
    >
      {children}
      {st.s === 'error' && (
        <p className="field-msg bad" role="alert">
          {st.msg}
        </p>
      )}
    </Dialog>
  );
}

export function Section({ title, lede, children }: { title: string; lede?: string; children: ReactNode }) {
  return (
    <section className="panel panel-pad" aria-labelledby="sec-h">
      <h2 id="sec-h" tabIndex={-1}>
        {title}
      </h2>
      {lede && <p className="set-lede">{lede}</p>}
      {children}
    </section>
  );
}
