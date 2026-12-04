import { useState } from 'react';
import { t } from '../../i18n';
import { day } from '../../ui/kit';
import { QuickDate, dateIn } from '../../ui/QuickDate';

// When the link ends: quick choices beside a calendar (DONE 89), by the shared control. The server takes `expires_in_days` (api.md, step 13).
const MAX_DAYS = 60;
const DAY = 86400000;

export function EndPicker({ days, onChange }: { days: number; onChange: (n: number) => void }) {
  const [date, setDate] = useState(dateIn(days));
  const endsOn = day(new Date(Date.now() + days * DAY).toISOString());
  return (
    <fieldset className="endpick">
      <legend>{t('send.endLabel')}</legend>
      <QuickDate
        value={date}
        min={dateIn(1)}
        max={dateIn(MAX_DAYS)}
        onChange={(v) => {
          setDate(v);
          if (v) onChange(Math.min(MAX_DAYS, Math.max(1, Math.round((Date.parse(`${v}T00:00:00`) - Date.parse(`${dateIn(0)}T00:00:00`)) / DAY))));
        }}
      />
      <p className="hint" role="status">
        {t('send.endsOn', { at: endsOn })}
      </p>
    </fieldset>
  );
}
