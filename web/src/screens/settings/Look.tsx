import { useEffect, useState } from 'react';
import { Failed, Loading } from '../../ui/kit';
import { useSettings } from './ctx';
import { useMe } from '../../session';
import { contrast, onAccent } from '../../ui/brand';
import { t, tn } from '../../i18n';
import { FieldError } from '../../api/calls';
import { KINDS, kindName } from '../share/words';
import { InlineText, SaveNote, Section, useSave } from './parts';

// The client's words for its units and its next stage, the levels a link may offer, and the brand colour.
// Each is saved when changed; the session is read again so the sidebar, the forms and the colours show it at once.

const levelName = (l: string) => (l === 'masked' ? t('lvls.masked') : l === 'anonymous' ? t('lvls.anonymous') : l === 'full' ? t('lvls.full') : l);
const levelHint = (l: string) => (l === 'masked' ? t('lvls.maskedHint') : l === 'anonymous' ? t('lvls.anonymousHint') : l === 'full' ? t('lvls.fullHint') : '');

export function Words() {
  const { load, put } = useSettings();
  const s = load.data?.values;
  return (
    <Section title={t('words.title')} lede={t('words.lede')}>
      {load.error ? <Failed error={load.error} retry={load.reload} /> : !s ? <Loading rows={3} /> : (
        <div className="stack">
          <table className="plain">
            <thead>
              <tr>
                <th>{t('words.kind')}</th>
                <th>{t('words.singular')}</th>
                <th>{t('words.plural')}</th>
              </tr>
            </thead>
            <tbody>
              {s.unit_kinds.map((k) => (
                <tr key={k.kind}>
                  <td>{k.kind.replace(/_/g, ' ')}</td>
                  <td>
                    <InlineText label={t('words.singular')} value={k.word} max={30} field="value" onSave={(v) => put('unit_kinds', s.unit_kinds.map((x) => (x.kind === k.kind ? { ...x, word: v } : x)))} />
                  </td>
                  <td>
                    <InlineText label={t('words.plural')} value={k.plural} max={30} field="value" onSave={(v) => put('unit_kinds', s.unit_kinds.map((x) => (x.kind === k.kind ? { ...x, plural: v } : x)))} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div>
            <InlineText label={t('words.next')} hideLabel={false} value={s.next_stage_label} max={40} field="value" width={300} onSave={(v) => put('next_stage_label', v)} />
            <p className="hint" style={{ marginTop: 4 }}>{t('words.nextHint')}</p>
          </div>
        </div>
      )}
    </Section>
  );
}

const hidesOf = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

export function LinkLevels() {
  const { load, put } = useSettings();
  const save = useSave();
  const [floor, setFloor] = useState<{ level: string; missing: string[] } | null>(null);
  const s = load.data?.values;
  const all = s ? Object.keys(s.level_hides) : [];
  // What a level hides. The platform keeps a floor; the server says which kinds a level may not leave out (`level_below_floor`).
  const setHides = async (l: string, kind: string, on: boolean) => {
    if (!s) return;
    const now = hidesOf(s.level_hides[l]);
    const next = on ? [...now, kind] : now.filter((k) => k !== kind);
    setFloor(null);
    try {
      await put('level_hides', { ...s.level_hides, [l]: next });
    } catch (e) {
      if (e instanceof FieldError && e.code === 'level_below_floor') setFloor({ level: e.level || l, missing: e.missing || [] });
      else void save.run(() => Promise.reject(e));
    }
  };
  return (
    <Section title={t('lvls.title')} lede={t('lvls.lede')}>
      {load.error ? <Failed error={load.error} retry={load.reload} /> : !s ? <Loading rows={3} /> : (
        <fieldset style={{ border: 0, padding: 0, margin: 0 }} className="stack">
          <legend className="sr">{t('lvls.title')}</legend>
          {all.map((l) => {
            const on = s.link_levels_offered.includes(l);
            const last = on && s.link_levels_offered.length === 1;
            return (
            <div key={l} className="lvl-block">
              <label className="lvl">
                <input
                  type="checkbox"
                  checked={on}
                  disabled={last}
                  onChange={() => void save.run(() => put('link_levels_offered', all.filter((x) => (x === l ? !on : s.link_levels_offered.includes(x)))))}
                />
                <span>
                  <b>{levelName(l)}</b>
                  <span className="hint">{levelHint(l)}</span>
                  {last && <span className="hint">{t('lvls.lastOne')}</span>}
                </span>
              </label>
              <details className="hides">
                <summary>{tn('lvls.hides', hidesOf(s.level_hides[l]).length)}</summary>
                <div className="hides-list">
                  {KINDS.map((k) => (
                    <label key={k} className="lvl">
                      <input type="checkbox" checked={hidesOf(s.level_hides[l]).includes(k)} onChange={(e) => void setHides(l, k, e.target.checked)} />
                      <span>{kindName(k)}</span>
                    </label>
                  ))}
                </div>
              </details>
              {floor?.level === l && (
                <p className="field-msg bad" role="alert">
                  {t('lvls.floor', { level: levelName(l), kinds: floor.missing.map(kindName).join(', ') })}
                </p>
              )}
            </div>
            );
          })}
          <div className="rowline">
            <label htmlFor="lvl-default" className="field-label" style={{ margin: 0 }}>{t('lvls.default')}</label>
            <select id="lvl-default" className="sel" value={s.link_default_level} onChange={(e) => void save.run(() => put('link_default_level', e.target.value))}>
              {s.link_levels_offered.map((l) => (
                <option key={l} value={l}>
                  {levelName(l)}
                </option>
              ))}
            </select>
          </div>
          <p className="hint">{t('lvls.original')}</p>
          <SaveNote st={save.st} />
        </fieldset>
      )}
    </Section>
  );
}

/** Numbers the client sets for itself: how long a link lasts, wrong tries, idle time, how old a CV may be before it is hidden. */
export function Rules() {
  const { load, put } = useSettings();
  const v = load.data?.values;
  const hours = useMe().client.link_limits;
  const num = (key: 'link_hours' | 'link_max_wrong' | 'session_idle_minutes' | 'cv_max_age_months', label: string, hint: string) => (
    <div key={key}>
      <InlineText
        label={label}
        hideLabel={false}
        value={String(v![key] ?? '')}
        max={4}
        width={160}
        field="value"
        onSave={(x) => {
          if (key === 'cv_max_age_months' && x === '') return put(key, null);
          return put(key, Number(x.replace(',', '.')));
        }}
      />
      <p className="hint" style={{ marginTop: 2, maxWidth: 360 }}>{hint}</p>
    </div>
  );
  return (
    <Section title={t('rules.title')} lede={t('rules.lede')}>
      {load.error ? <Failed error={load.error} retry={load.reload} /> : !v ? <Loading rows={3} /> : (
        <div className="rowline" style={{ alignItems: 'flex-start', gap: 28 }}>
          {num('link_hours', t('rules.linkHours'), hours ? t('rules.linkHoursHint', { min: hours.hours_min.toLocaleString(), max: hours.hours_max.toLocaleString(), days: hours.days_max }) : t('rules.linkHoursPlain'))}
          {num('link_max_wrong', t('rules.linkWrong'), t('rules.linkWrongHint'))}
          {num('session_idle_minutes', t('rules.idle'), t('rules.idleHint'))}
          {num('cv_max_age_months', t('rules.maxAge'), t('rules.maxAgeHint'))}
        </div>
      )}
    </Section>
  );
}

const HEX = /^#[0-9a-f]{6}$/i;
export function Brand() {
  const { load, put } = useSettings();
  const s = load.data?.values.brand;
  const save = useSave();
  const [v, setV] = useState('');
  useEffect(() => {
    if (s) setV(s.accent);
  }, [s?.accent]);
  const valid = HEX.test(v);
  const commit = (x: string) => {
    if (s && HEX.test(x) && x.toLowerCase() !== s.accent.toLowerCase()) void save.run(() => put('brand', { ...s, accent: x.toUpperCase() }));
  };
  return (
    <Section title={t('brand.title')} lede={t('brand.lede')}>
      {load.error ? <Failed error={load.error} retry={load.reload} /> : !s ? <Loading rows={2} /> : (
        <div className="stack">
          <div className="rowline">
            <label className="sr" htmlFor="brand-pick">{t('brand.pick')}</label>
            <input id="brand-pick" type="color" className="swatch" value={valid ? v : s.accent} onChange={(e) => setV(e.target.value.toUpperCase())} onBlur={(e) => commit(e.target.value)} aria-describedby="brand-note" />
            <span className="inl">
              <label className="field-label" htmlFor="brand-hex">{t('brand.hex')}</label>
              <input
                id="brand-hex"
                className={`input${!valid && v ? ' bad' : ''}`}
                style={{ width: 130 }}
                value={v}
                maxLength={7}
                onChange={(e) => setV(e.target.value.startsWith('#') ? e.target.value : `#${e.target.value}`)}
                onBlur={() => commit(v)}
                onKeyDown={(e) => e.key === 'Enter' && commit(v)}
                aria-invalid={!valid || undefined}
              />
            </span>
            <span id="brand-note"><SaveNote st={save.st} field="accent" /></span>
          </div>
          {!valid && v && <p className="field-msg bad">{t('brand.badHex')}</p>}
          {save.st.s === 'error' && <p className="field-msg bad" role="alert">{save.st.msg}</p>}
          <Preview accent={valid ? v : s.accent} />
        </div>
      )}
    </Section>
  );
}

/** What the colour will look like: a button with its text colour, and the ratio the text holds. */
function Preview({ accent }: { accent: string }) {
  const ink = onAccent(accent);
  const ratio = contrast(accent, ink);
  return (
    <div className="preview" aria-label={t('brand.preview')}>
      <button type="button" className="pv-btn" style={{ background: accent, color: ink }} tabIndex={-1}>
        {t('brand.sampleBtn')}
      </button>
      <span className="chip" style={{ background: accent, color: ink }}>{t('brand.sampleChip')}</span>
      <span className="hint">{t('brand.ratio', { ratio: ratio.toFixed(1), ink: ink === '#000000' ? t('brand.black') : t('brand.white') })}</span>
    </div>
  );
}

