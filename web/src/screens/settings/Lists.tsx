import { useEffect, useId, useState } from 'react';
import { admin, type Reviewer, type SourceRow } from '../../api/admin';
import { Empty, Failed, Loading, useLoad } from '../../ui/kit';
import { t, tn } from '../../i18n';
import { useSettings } from './ctx';
import { ConfirmRemove, InlineText, PickSave, SaveNote, Section, useSave } from './parts';

// Reviewers, sources and tags: a list edited where it stands, an add line on top, a remove with a plain confirm.

function Loaded({ children }: { children: (s: NonNullable<ReturnType<typeof useSettings>['load']['data']>) => JSX.Element }) {
  const { load } = useSettings();
  if (load.error) return <Failed error={load.error} retry={load.reload} />;
  if (!load.data) return <Loading rows={4} />;
  return children(load.data);
}

// ---------- reviewers: the people a shortlist can go to ----------
export function Reviewers() {
  const { changed } = useSettings();
  const [removing, setRemoving] = useState<Reviewer | null>(null);
  return (
    <Section title={t('rev.title')} lede={t('rev.lede')}>
      <Loaded>
        {(s) => (
          <>
            <AddReviewer roles={s.values.reviewer_roles} onAdded={changed} />
            <ul className="itemlist">
              {s.reviewers.map((r) => (
                <li key={r.id}>
                  <div className="rowline" style={{ alignItems: 'flex-start' }}>
                    <InlineText label={t('rev.name')} value={r.label} field="label" width={230} onSave={async (v) => { await admin.patchReviewer(r.id, { label: v }); await changed(); }} />
                    <InlineText label={t('rev.address')} value={r.mock_address} field="mock_address" max={120} width={270} onSave={async (v) => { await admin.patchReviewer(r.id, { mock_address: v }); await changed(); }} />
                    <PickSave label={t('rev.role')} value={r.role} options={s.values.reviewer_roles.map((x) => ({ value: x.role, label: x.word }))} onSave={async (v) => { await admin.patchReviewer(r.id, { role: v }); await changed(); }} />
                    <span className="hint" style={{ marginTop: 8 }}>{r.unit_id ? s.units.find((u) => u.id === r.unit_id)?.name : t('rev.outside')}</span>
                    <span className="grow" />
                    <button className="btn small danger" onClick={() => setRemoving(r)}>
                      {t('set.remove')}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </Loaded>
      {removing && (
        <ConfirmRemove title={t('rev.removeTitle', { name: removing.label })} onClose={() => setRemoving(null)} onYes={async () => { await admin.deleteReviewer(removing.id); await changed(); }}>
          <p>{t('rev.removeBody')}</p>
        </ConfirmRemove>
      )}
    </Section>
  );
}
function AddReviewer({ roles, onAdded }: { roles: { role: string; word: string }[]; onAdded: () => Promise<void> }) {
  const [label, setLabel] = useState('');
  const [addr, setAddr] = useState('');
  const [role, setRole] = useState(roles[0]?.role || '');
  const { st, run } = useSave();
  const bad = (f: string) => st.s === 'error' && st.field === f;
  return (
    <form
      className="add-form"
      onSubmit={async (e) => {
        e.preventDefault();
        const r = await run(() => admin.addReviewer({ label, mock_address: addr, role }));
        if (r) (setLabel(''), setAddr(''), await onAdded());
      }}
    >
      <label>
        {t('rev.name')}
        <input className={`input${bad('label') ? ' bad' : ''}`} value={label} onChange={(e) => setLabel(e.target.value)} maxLength={80} style={{ width: 230 }} required />
      </label>
      <label>
        {t('rev.address')}
        <input className={`input${bad('mock_address') ? ' bad' : ''}`} value={addr} onChange={(e) => setAddr(e.target.value)} maxLength={120} style={{ width: 270 }} required />
      </label>
      <label>
        {t('rev.role')}
        <select className="sel" value={role} onChange={(e) => setRole(e.target.value)}>
          {roles.map((r) => (
            <option key={r.role} value={r.role}>
              {r.word}
            </option>
          ))}
        </select>
      </label>
      <button className="btn primary" disabled={!label.trim() || !addr.trim() || st.s === 'saving'}>
        {t('set.add')}
      </button>
      {st.s === 'error' && <span className="field-msg bad" role="alert">{st.msg}</span>}
    </form>
  );
}

// ---------- sources ----------
const SOURCE_KINDS = ['job_board', 'referral', 'other'] as const;
const kindWord = (k: string) => (SOURCE_KINDS.includes(k as (typeof SOURCE_KINDS)[number]) ? t(`src.kind.${k}` as 'src.kind.other') : k);

export function Sources() {
  const list = useLoad(() => admin.sources(), []);
  const [removing, setRemoving] = useState<SourceRow | null>(null);
  const [name, setName] = useState('');
  const [kind, setKind] = useState<string>('job_board');
  const add = useSave();
  return (
    <Section title={t('src.title')} lede={t('src.lede')}>
      <form
        className="add-form"
        onSubmit={async (e) => {
          e.preventDefault();
          const r = await add.run(() => admin.addSource({ name, kind }));
          if (r) (setName(''), list.reload());
        }}
      >
        <label>
          {t('src.add')}
          <input className={`input${add.st.s === 'error' && add.st.field === 'name' ? ' bad' : ''}`} value={name} onChange={(e) => setName(e.target.value)} maxLength={60} style={{ width: 260 }} required />
        </label>
        <label>
          {t('src.kind')}
          <select className="sel" value={kind} onChange={(e) => setKind(e.target.value)}>
            {SOURCE_KINDS.map((k) => (
              <option key={k} value={k}>
                {kindWord(k)}
              </option>
            ))}
          </select>
        </label>
        <button className="btn primary" disabled={!name.trim() || add.st.s === 'saving'}>
          {t('set.add')}
        </button>
        {add.st.s === 'error' && <span className="field-msg bad" role="alert">{add.st.msg}</span>}
      </form>
      {list.error ? <Failed error={list.error} retry={list.reload} /> : !list.data ? <Loading rows={4} /> : (
        <ul className="itemlist">
          {list.data.items.map((s) => (
            <li key={s.id}>
              <div className="rowline" style={{ alignItems: 'flex-start' }}>
                <InlineText label={t('src.name')} value={s.name} field="name" width={240} onSave={async (v) => { await admin.patchSource(s.id, { name: v }); list.reload(); }} />
                <PickSave label={t('src.kind')} value={s.kind} options={SOURCE_KINDS.map((k) => ({ value: k, label: kindWord(k) }))} onSave={async (v) => { await admin.patchSource(s.id, { kind: v }); list.reload(); }} />
                <ConsentDefault value={s.consent_default ?? null} onSave={async (v) => { await admin.patchSource(s.id, { consent_default: v }); list.reload(); }} />
                <span className="hint" style={{ marginTop: 8 }}>{tn('src.uses', s.uses ?? 0)}</span>
                <span className="grow" />
                <button className="btn small danger" onClick={() => setRemoving(s)}>
                  {t('set.remove')}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <p className="hint" style={{ marginTop: 10 }}>{t('src.consentHint')}</p>
      {removing && (
        <ConfirmRemove title={t('src.removeTitle', { name: removing.name })} onClose={() => setRemoving(null)} onYes={async () => { await admin.deleteSource(removing.id); list.reload(); }}>
          <p>{t('src.removeBody')}</p>
        </ConfirmRemove>
      )}
    </Section>
  );
}

// ---------- tags ----------
export function Tags() {
  const [typed, setTyped] = useState('');
  const [q, setQ] = useState('');
  const list = useLoad(() => admin.tags({ q, limit: 50 }), [q]);
  const [removing, setRemoving] = useState<{ id: string; name: string; uses?: number } | null>(null);
  const [name, setName] = useState('');
  const add = useSave();
  useEffect(() => {
    const id = setTimeout(() => setQ(typed.trim()), 300);
    return () => clearTimeout(id);
  }, [typed]);
  return (
    <Section title={t('tagset.title')} lede={t('tagset.lede')}>
      <form
        className="add-form"
        onSubmit={async (e) => {
          e.preventDefault();
          const r = await add.run(() => admin.addTag(name));
          if (r) (setName(''), list.reload());
        }}
      >
        <label>
          {t('tagset.add')}
          <input className={`input${add.st.s === 'error' ? ' bad' : ''}`} value={name} onChange={(e) => setName(e.target.value)} maxLength={60} style={{ width: 280 }} required />
          {add.st.s === 'error' && <span className="field-msg bad" role="alert">{add.st.msg}</span>}
        </label>
        <button className="btn primary" disabled={!name.trim() || add.st.s === 'saving'}>
          {t('set.add')}
        </button>
      </form>
      <div className="rowline" style={{ marginBottom: 8 }}>
        <label className="sr" htmlFor="tag-find">{t('tagset.find')}</label>
        <input id="tag-find" className="input" type="search" style={{ width: 300 }} placeholder={t('tagset.find')} value={typed} onChange={(e) => setTyped(e.target.value)} />
        {list.data && <span className="hint">{list.data.total > list.data.items.length ? t('tagset.first', { n: list.data.items.length, total: list.data.total }) : tn('tagset.count', list.data.total)}</span>}
      </div>
      {list.error ? <Failed error={list.error} retry={list.reload} /> : !list.data ? <Loading rows={4} /> : list.data.items.length === 0 ? (
        <Empty title={t('tagset.none')} />
      ) : (
        <ul className="itemlist">
          {list.data.items.map((x) => (
            <li key={x.id}>
              <div className="rowline" style={{ alignItems: 'flex-start' }}>
                <InlineText label={t('tagset.name')} value={x.name} field="name" width={320} onSave={async (v) => { await admin.patchTag(x.id, v); list.reload(); }} />
                <span className="hint" style={{ marginTop: 8 }}>{tn('tagset.uses', x.uses ?? 0)}</span>
                <span className="grow" />
                <button className="btn small danger" onClick={() => setRemoving(x)}>
                  {t('set.remove')}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {removing && (
        <ConfirmRemove title={t('tagset.removeTitle', { name: removing.name })} onClose={() => setRemoving(null)} onYes={async () => { await admin.deleteTag(removing.id); list.reload(); }}>
          <p>{tn('tagset.removeBody', removing.uses ?? 0)}</p>
        </ConfirmRemove>
      )}
    </Section>
  );
}

const toLocal = (iso: string | null) => {
  if (!iso) return '';
  const d = new Date(iso);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
};

/** The time the people of this source agreed, used for an upload that names none. Empty: the time of the upload. Saved when the field is left. */
function ConsentDefault({ value, onSave }: { value: string | null; onSave: (v: string | null) => Promise<unknown> }) {
  const [v, setV] = useState(toLocal(value));
  const { st, run } = useSave();
  const id = useId();
  useEffect(() => setV(toLocal(value)), [value]);
  const save = (x: string) => run(async () => { await onSave(x ? new Date(x).toISOString() : null); return true; });
  const bad = st.s === 'error';
  return (
    <span className="inl" style={{ width: 230 }}>
      <label className="field-label" htmlFor={id}>{t('src.consent')}</label>
      <span className="rowline" style={{ gap: 6 }}>
        <input
          id={id}
          type="datetime-local"
          className={`input${bad ? ' bad' : ''}`}
          value={v}
          aria-invalid={bad || undefined}
          onChange={(e) => setV(e.target.value)}
          onBlur={() => v !== toLocal(value) && void save(v)}
        />
        {v && <button type="button" className="linkbtn" onClick={() => { setV(''); void save(''); }}>{t('src.consentClear')}</button>}
      </span>
      {!v && <span className="hint">{t('src.consentNone')}</span>}
      <SaveNote st={st} />
    </span>
  );
}
