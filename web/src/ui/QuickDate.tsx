import { useId } from 'react';
import { t, tn } from '../i18n';

// DONE 89: a date is picked with quick choices ("In 3 days", "In 7 days", "In 14 days") beside a native date input.
// The value is a date as "YYYY-MM-DD" (the input's own form), or "" for none. Keyboard: Tab to a choice or the input, Enter or Space picks.
// Props stay small on purpose: `value`, `onChange`, `choices` (days from today), and optional `label`, `min`, `disabled`.

const two = (n: number) => String(n).padStart(2, '0');
/** A local date as "YYYY-MM-DD", `days` from today. */
export function dateIn(days: number, from: Date = new Date()) {
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + days);
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}

export function QuickDate({
  value,
  onChange,
  choices = [3, 7, 14],
  label,
  min,
  max,
  disabled,
}: {
  value: string;
  onChange: (v: string) => void;
  choices?: number[];
  label?: string;
  min?: string;
  max?: string;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <div className="quickdate">
      {label && (
        <label className="field-label" htmlFor={id}>
          {label}
        </label>
      )}
      <div className="row wrap">
        <div className="seg" role="group" aria-label={t('qd.quick')}>
          {choices.map((n) => (
            <button key={n} type="button" aria-pressed={value === dateIn(n)} disabled={disabled} onClick={() => onChange(dateIn(n))}>
              {tn('qd.days', n)}
            </button>
          ))}
        </div>
        <input id={id} className="input quickdate-input" type="date" value={value} min={min ?? dateIn(0)} max={max} disabled={disabled} aria-label={label ? undefined : t('qd.date')} onChange={(e) => onChange(e.target.value)} />
      </div>
    </div>
  );
}
