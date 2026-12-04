import { useState } from 'react';
import { admin, type TemplateBody, type TemplateCriterion, type TemplateFull } from '../../api/admin';
import { useMe } from '../../session';
import { Failed, Loading, useLoad } from '../../ui/kit';
import { t, tn } from '../../i18n';
import { ConfirmRemove, InlineText, PickSave, SaveNote, Section, useSave } from './parts';
import { useSettings } from './ctx';

// Job templates: a saved job to start from. Title, level and every criterion are edited where they stand; each change is saved at once.
const KINDS = ['skill', 'years', 'certificate', 'language', 'field'] as const;
const kindWord = (k: string) => t(`tpl.kind.${k}` as 'tpl.kind.skill');

export function Templates() {
  const list = useLoad(() => admin.templates(), []);
  const [open, setOpen] = useState<string | null>(null);
  const [removing, setRemoving] = useState<TemplateFull | null>(null);
  const me = useMe();
  const { load: sl, reread } = useSettings();
  const [title, setTitle] = useState('');
  const [unitId, setUnitId] = useState(me.units[0]?.id || '');
  const add = useSave();
  return (
    <Section title={t('tpl.title')} lede={t('tpl.lede')}>
      <form
        className="add-form"
        onSubmit={async (e) => {
          e.preventDefault();
          const made = await add.run(() => admin.addTemplate({ title, unit_id: unitId, criteria: [] }));
          if (made) {
            setTitle('');
            list.reload();
            await reread(); // the new template's unit comes from this read: open the editor after it
            setOpen(made.id);
          }
        }}
      >
        <label>
          {t('tpl.addTitle')}
          <input className={`input${add.st.s === 'error' ? ' bad' : ''}`} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} style={{ width: 340 }} required />
          {add.st.s === 'error' && <span className="field-msg bad" role="alert">{add.st.msg}</span>}
        </label>
        <label>
          {t('tpl.unit')}
          <select className="sel" value={unitId} onChange={(e) => setUnitId(e.target.value)}>
            {me.units.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>
        </label>
        <button className="btn primary" disabled={!title.trim() || add.st.s === 'saving'}>
          {t('set.add')}
        </button>
      </form>
      {list.error ? <Failed error={list.error} retry={list.reload} /> : !list.data ? <Loading rows={4} /> : (
        <ul className="itemlist">
          {list.data.items.map((tp) => (
            <li key={tp.id}>
              <div className="rowline">
                <button className="linkbtn" aria-expanded={open === tp.id} onClick={() => setOpen(open === tp.id ? null : tp.id)} style={{ fontWeight: 600 }}>
                  {tp.title}
                </button>
                <span className="hint grow">
                  {tp.level} · {tn('tpl.criteria', tp.criteria_count)}
                </span>
                <button className="btn small danger" onClick={() => setRemoving(tp)}>
                  {t('set.remove')}
                </button>
              </div>
              {open === tp.id && <TemplateEditor tp={tp} unit={tp.unit ?? sl.data?.templates.find((x) => x.id === tp.id)?.unit ?? null} onChanged={() => (list.reload(), void reread())} />}
            </li>
          ))}
        </ul>
      )}
      {removing && (
        <ConfirmRemove title={t('tpl.removeTitle', { name: removing.title })} onClose={() => setRemoving(null)} onYes={async () => { await admin.deleteTemplate(removing.id); list.reload(); void reread(); }}>
          <p>{t('tpl.removeBody')}</p>
        </ConfirmRemove>
      )}
    </Section>
  );
}

/** `unit`: the template's own unit, from the settings read (`GET /api/job-templates` does not carry it). It is never guessed: with none known, none is sent. */
function TemplateEditor({ tp, unit, onChanged }: { tp: TemplateFull; unit: { id: string; name: string } | null; onChanged: () => void }) {
  const me = useMe();
  const save = useSave();
  const crit = tp.criteria || [];
  /** The whole template is sent each time (`PUT` replaces it), with one part changed. */
  const body = (patch: Partial<TemplateBody>): TemplateBody => ({ title: tp.title, level: tp.level, pay_band: tp.pay_band ?? null, unit_id: unit?.id, text: tp.text, criteria: crit, ...patch });
  const send = async (patch: Partial<TemplateBody>) => {
    await admin.putTemplate(tp.id, body(patch));
    onChanged();
  };
  const put = (next: TemplateCriterion[]) => save.run(() => send({ criteria: next }));
  const edit = (i: number, patch: Partial<TemplateCriterion>) => void put(crit.map((c, k) => (k === i ? { ...c, ...patch } : c)));
  const musts = crit.filter((c) => c.must).length;
  return (
    <div className="uedit" style={{ marginLeft: 0, marginTop: 10 }}>
      <div className="rowline" style={{ alignItems: 'flex-start' }}>
        <InlineText label={t('tpl.titleField')} hideLabel={false} value={tp.title} field="title" max={120} width={380} onSave={(v) => send({ title: v })} />
        <InlineText label={t('tpl.level')} hideLabel={false} value={tp.level} field="level" max={40} width={200} onSave={(v) => send({ level: v })} />
        <span className="inl">
          <span className="field-label">{t('tpl.unit')}</span>
          <PickSave label={t('tpl.unit')} value={unit?.id || ''} options={me.units.map((u) => ({ value: u.id, label: u.name }))} onSave={(v) => send({ unit_id: v })} />
        </span>
      </div>
      <div>
        <h3>{t('tpl.criteriaTitle')}</h3>
        <p className="hint" style={{ marginBottom: 6 }}>{tn('tpl.mustCount', musts)}</p>
        {crit.map((c, i) => (
          <div className="crit" key={i}>
            <InlineText label={t('tpl.line', { n: i + 1 })} value={c.text} max={90} field="criteria" onSave={(v) => send({ criteria: crit.map((x, k) => (k === i ? { ...x, text: v } : x)) })} />
            <label className="chk" style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
              <input type="checkbox" checked={c.must} onChange={(e) => edit(i, { must: e.target.checked })} />
              {t('tpl.must')}
            </label>
            <span>
              <label className="sr" htmlFor={`k-${tp.id}-${i}`}>{t('tpl.kind')}</label>
              <select id={`k-${tp.id}-${i}`} className="sel" value={c.kind} onChange={(e) => edit(i, { kind: e.target.value })}>
                {KINDS.map((k) => (
                  <option key={k} value={k}>{kindWord(k)}</option>
                ))}
              </select>
            </span>
            <button className="btn small icon-btn" aria-label={t('tpl.removeLine', { n: i + 1 })} onClick={() => void put(crit.filter((_, k) => k !== i))}>
              ×
            </button>
          </div>
        ))}
        <div className="rowline addrow">
          <button className="btn small" onClick={() => void put([...crit, { must: false, kind: 'skill', tag: '', level: '', text: t('tpl.newLine') }])}>
            {t('tpl.addLine')}
          </button>
          <SaveNote st={save.st} />
        </div>
      </div>
    </div>
  );
}
