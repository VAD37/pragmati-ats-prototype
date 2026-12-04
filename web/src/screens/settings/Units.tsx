import { useMemo, useState } from 'react';
import { admin, type Reviewer, type RouteItem, type SettingsUnit } from '../../api/admin';
import { useMe } from '../../session';
import { Failed, Loading } from '../../ui/kit';
import { unitsTitle } from '../../ui/brand';
import { t, tn } from '../../i18n';
import { useSettings } from './ctx';
import { ConfirmRemove, InlineText, PickSave, SaveNote, Section, useSave } from './parts';

// DONE 63 and 67: every unit with its manager and the people who check its shortlists, in order, at a level.
// Each change is saved when it is made. The sidebar and the forms read the new units at once (the session is read again).

const levelWord = (l: string) => (l === 'masked' ? t('lvl.masked') : l === 'anonymous' ? t('lvl.anonymous') : l === 'full' ? t('lvl.full') : l);

export function Units() {
  const me = useMe();
  const { load, changed } = useSettings();
  const [find, setFind] = useState('');
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [editing, setEditing] = useState<string | null>(null);
  const [removing, setRemoving] = useState<SettingsUnit | null>(null);

  const all = useMemo(() => load.data?.units || [], [load.data]);
  const kids = useMemo(() => {
    const m = new Map<string, SettingsUnit[]>();
    const ids = new Set(all.map((u) => u.id));
    for (const u of all) {
      const k = u.parent_id && ids.has(u.parent_id) ? u.parent_id : '';
      m.set(k, [...(m.get(k) || []), u]);
    }
    return m;
  }, [all]);
  const routeOf = (id: string) => load.data?.review_routes.find((r) => r.unit_id === id)?.items || [];
  const f = find.trim().toLowerCase();
  const shown = (u: SettingsUnit): boolean => !f || u.name.toLowerCase().includes(f) || (kids.get(u.id) || []).some(shown);

  // A function, not a component: a component made here would be new on every render and lose what is typed in its editor.
  function node(u: SettingsUnit, depth: number): JSX.Element {
    const sub = kids.get(u.id) || [];
    const isOpen = open.has(u.id) || !!f;
    const steps = routeOf(u.id).length;
    return (
      <li key={u.id}>
        <div className="urow" style={{ paddingLeft: depth * 24 }}>
          <button
            className="twist"
            disabled={!sub.length}
            aria-expanded={sub.length ? isOpen : undefined}
            aria-label={tn('unit.showUnder', sub.length, { name: u.name })}
            onClick={() => setOpen((s) => (s.has(u.id) ? new Set([...s].filter((x) => x !== u.id)) : new Set(s).add(u.id)))}
          >
            {isOpen ? '▾' : '▸'}
          </button>
          <button className="name" aria-expanded={editing === u.id} onClick={() => setEditing(editing === u.id ? null : u.id)}>
            {u.name}
          </button>
          <span className="chip">{u.kind_label || u.kind}</span>
          <span className="meta grow">
            {u.manager ? `${t('unit.manager')}: ${u.manager.label}` : t('unit.noManager')}
            {' · '}
            {steps ? tn('unit.routeSteps', steps) : t('unit.noRoute')}
          </span>
        </div>
        {editing === u.id && <Editor u={u} all={all} route={routeOf(u.id)} onRemove={() => setRemoving(u)} />}
        {isOpen && sub.length > 0 && <ul className="utree">{sub.filter(shown).map((c) => node(c, depth + 1))}</ul>}
      </li>
    );
  }

  return (
    <Section title={unitsTitle(me.units)} lede={t('unit.lede')}>
      {load.error ? (
        <Failed error={load.error} retry={load.reload} />
      ) : !load.data ? (
        <Loading rows={5} />
      ) : (
        <>
          <AddUnit all={all} onAdded={async (id) => { await changed(); setEditing(id); }} />
          <div className="rowline" style={{ marginBottom: 8 }}>
            <label className="sr" htmlFor="unit-find">{t('unit.find')}</label>
            <input id="unit-find" className="input" type="search" style={{ width: 300 }} placeholder={t('unit.find')} value={find} onChange={(e) => setFind(e.target.value)} />
            <span className="hint">{tn('unit.count', all.length)}</span>
          </div>
          <ul className="utree">{(kids.get('') || []).filter(shown).map((u) => node(u, 0))}</ul>
        </>
      )}
      {removing && (
        <ConfirmRemove
          title={t('unit.removeTitle', { name: removing.name })}
          onClose={() => setRemoving(null)}
          onYes={async () => {
            await admin.deleteUnit(removing.id);
            setEditing(null);
            await changed();
          }}
        >
          <p>{t('unit.removeBody')}</p>
        </ConfirmRemove>
      )}
    </Section>
  );
}

function AddUnit({ all, onAdded }: { all: SettingsUnit[]; onAdded: (id: string) => void | Promise<void> }) {
  const me = useMe();
  const kinds = me.client.unit_kinds || [];
  const [name, setName] = useState('');
  const [kind, setKind] = useState(kinds[kinds.length - 1]?.kind || '');
  const [parent, setParent] = useState('');
  const { st, run } = useSave();
  const nameBad = st.s === 'error' && st.field === 'name';
  return (
    <form
      className="add-form"
      onSubmit={async (e) => {
        e.preventDefault();
        const u = await run(() => admin.addUnit({ name, kind, parent_id: parent || null }));
        if (u) {
          setName('');
          await onAdded(u.id);
        }
      }}
    >
      <label>
        {t('unit.addName')}
        <input className={`input${nameBad ? ' bad' : ''}`} value={name} onChange={(e) => setName(e.target.value)} maxLength={80} style={{ width: 260 }} required aria-invalid={nameBad || undefined} />
        {nameBad && <span className="field-msg bad">{st.msg}</span>}
      </label>
      <label>
        {t('unit.kind')}
        <select className="sel" value={kind} onChange={(e) => setKind(e.target.value)}>
          {kinds.map((k) => (
            <option key={k.kind} value={k.kind}>
              {k.word}
            </option>
          ))}
        </select>
      </label>
      <label>
        {t('unit.under')}
        <select className="sel" value={parent} onChange={(e) => setParent(e.target.value)}>
          <option value="">{t('unit.underNone')}</option>
          {all.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name}
            </option>
          ))}
        </select>
      </label>
      <button className="btn primary" disabled={!name.trim() || st.s === 'saving'}>
        {t('unit.add')}
      </button>
      {st.s === 'error' && !nameBad && <span className="field-msg bad" role="alert">{st.msg}</span>}
    </form>
  );
}

function Editor({ u, all, route, onRemove }: { u: SettingsUnit; all: SettingsUnit[]; route: RouteItem[]; onRemove: () => void }) {
  const me = useMe();
  const { load, changed } = useSettings();
  const kinds = me.client.unit_kinds || [];
  const roles = load.data?.values.reviewer_roles || [];
  // The units that may sit above this one: not itself, not anything below it.
  const below = new Set<string>([u.id]);
  for (let grew = true; grew; ) {
    grew = false;
    for (const x of all) if (x.parent_id && below.has(x.parent_id) && !below.has(x.id)) (below.add(x.id), (grew = true));
  }
  const m = u.manager;
  const saveManager = async (b: { label?: string; mock_address?: string; role?: string }) => {
    await admin.setManager(u.id, { label: b.label ?? m?.label ?? '', mock_address: b.mock_address ?? m?.mock_address ?? '', role: b.role ?? m?.role });
    await changed();
  };
  return (
    <div className="uedit">
      <div className="rowline" style={{ alignItems: 'flex-start' }}>
        <InlineText label={t('unit.name')} hideLabel={false} value={u.name} field="name" width={280} onSave={async (v) => { await admin.patchUnit(u.id, { name: v }); await changed(); }} />
        <span className="inl">
          <span className="field-label">{t('unit.kind')}</span>
          <PickSave label={t('unit.kind')} value={u.kind} options={kinds.map((k) => ({ value: k.kind, label: k.word }))} onSave={async (v) => { await admin.patchUnit(u.id, { kind: v }); await changed(); }} />
        </span>
        <span className="inl">
          <span className="field-label">{t('unit.under')}</span>
          <PickSave
            label={t('unit.under')}
            value={u.parent_id || ''}
            empty={t('unit.underNone')}
            options={all.filter((x) => !below.has(x.id)).map((x) => ({ value: x.id, label: x.name }))}
            onSave={async (v) => { await admin.patchUnit(u.id, { parent_id: v || null }); await changed(); }}
          />
        </span>
        <span className="grow" />
        <button className="btn small danger" onClick={onRemove}>
          {t('unit.remove')}
        </button>
      </div>

      <div>
        <h3>{t('unit.manager')}</h3>
        {m ? (
          <div className="rowline" style={{ alignItems: 'flex-start' }}>
            <InlineText label={t('rev.name')} hideLabel={false} value={m.label} field="label" width={240} onSave={(v) => saveManager({ label: v })} />
            <InlineText label={t('rev.address')} hideLabel={false} value={m.mock_address} field="mock_address" max={120} width={280} onSave={(v) => saveManager({ mock_address: v })} />
            {roles.length > 0 && (
              <span className="inl">
                <span className="field-label">{t('rev.role')}</span>
                <PickSave label={t('rev.role')} value={m.role} options={roles.map((r) => ({ value: r.role, label: r.word }))} onSave={(v) => saveManager({ role: v })} />
              </span>
            )}
          </div>
        ) : (
          <NewManager onAdd={saveManager} />
        )}
      </div>

      <Route u={u} items={route} reviewers={load.data?.reviewers || []} />
    </div>
  );
}

function NewManager({ onAdd }: { onAdd: (b: { label: string; mock_address: string }) => Promise<void> }) {
  const [label, setLabel] = useState('');
  const [addr, setAddr] = useState('');
  const { st, run } = useSave();
  return (
    <form
      className="rowline"
      style={{ alignItems: 'flex-end' }}
      onSubmit={async (e) => {
        e.preventDefault();
        await run(() => onAdd({ label, mock_address: addr }));
      }}
    >
      <label className="inl">
        <span className="field-label">{t('rev.name')}</span>
        <input className={`input${st.s === 'error' && st.field === 'label' ? ' bad' : ''}`} value={label} onChange={(e) => setLabel(e.target.value)} maxLength={80} style={{ width: 220 }} required />
      </label>
      <label className="inl">
        <span className="field-label">{t('rev.address')}</span>
        <input className={`input${st.s === 'error' && st.field === 'mock_address' ? ' bad' : ''}`} value={addr} onChange={(e) => setAddr(e.target.value)} maxLength={120} style={{ width: 260 }} required />
      </label>
      <button className="btn small" disabled={st.s === 'saving'}>{t('unit.setManager')}</button>
      {st.s === 'error' && <span className="field-msg bad" role="alert">{st.msg}</span>}
    </form>
  );
}

/** Who checks a shortlist for this unit: in order, each at a level; "together" puts a person on the same step as the one above. */
function Route({ u, items, reviewers }: { u: SettingsUnit; items: RouteItem[]; reviewers: Reviewer[] }) {
  const me = useMe();
  const { changed } = useSettings();
  const offered = me.client.link_levels;
  const save = useSave();
  const [add, setAdd] = useState('');
  const put = (next: { step: number; reviewer_id: string; level: string }[]) =>
    save.run(async () => {
      await admin.setRoute(u.id, next);
      await changed();
    });
  const body = (xs: RouteItem[]) => xs.map((s) => ({ step: s.step, reviewer_id: s.reviewer_id, level: s.level }));
  /** Steps counted again from 1 in order, keeping together-groups together. */
  const renumber = (xs: { step: number; reviewer_id: string; level: string }[]) => {
    let n = 0;
    let last = -1;
    return xs.map((x) => {
      if (x.step !== last) n++;
      last = x.step;
      return { ...x, step: n };
    });
  };
  const move = (i: number, d: -1 | 1) => {
    const b = body(items);
    const j = i + d;
    if (j < 0 || j >= b.length) return;
    const stepsAt = b.map((x) => x.step);
    [b[i], b[j]] = [b[j], b[i]];
    void put(renumber(b.map((x, k) => ({ ...x, step: stepsAt[k] }))));
  };
  const together = (i: number, on: boolean) => {
    const b = body(items);
    b[i] = { ...b[i], step: on ? b[i - 1].step : b[i - 1].step + 0.5 };
    void put(renumber(b.sort((x, y) => x.step - y.step)));
  };
  const levelOptions = offered.map((l) => ({ value: l, label: levelWord(l) }));
  const used = new Set(items.map((s) => s.reviewer_id));
  const who = (id: string) => reviewers.find((r) => r.id === id);
  return (
    <div>
      <h3>{t('unit.route')}</h3>
      <p className="hint" style={{ marginBottom: 8 }}>{t('unit.routeHint')}</p>
      {items.length === 0 && <p className="warn-line">{t('unit.noRouteLong')}</p>}
      <ol className="route">
        {items.map((s, i) => {
          const sameAsAbove = i > 0 && items[i - 1].step === s.step;
          const r = who(s.reviewer_id);
          const name = r?.label || s.label || '';
          return (
            <li key={s.reviewer_id}>
              <span className="stepno">{sameAsAbove ? t('unit.together') : t('unit.step', { n: s.step })}</span>
              <b className="grow">
                {name}
                {r?.role_label && <span className="hint" style={{ fontWeight: 400 }}> · {r.role_label}</span>}
              </b>
              <label className="sr" htmlFor={`lv-${u.id}-${i}`}>{t('unit.level')}</label>
              <select
                id={`lv-${u.id}-${i}`}
                className="sel"
                value={s.level}
                onChange={(e) => void put(body(items).map((x, k) => (k === i ? { ...x, level: e.target.value } : x)))}
              >
                {(offered.includes(s.level) ? levelOptions : [{ value: s.level, label: levelWord(s.level) }, ...levelOptions]).map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
              {i > 0 && (
                <label className="chk">
                  <input type="checkbox" checked={sameAsAbove} onChange={(e) => together(i, e.target.checked)} />
                  {t('unit.togetherBox')}
                </label>
              )}
              <button className="btn small icon-btn" aria-label={t('unit.moveUp', { name })} disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
              <button className="btn small icon-btn" aria-label={t('unit.moveDown', { name })} disabled={i === items.length - 1} onClick={() => move(i, 1)}>↓</button>
              <button className="btn small icon-btn" aria-label={t('unit.removeReviewer', { name })} onClick={() => void put(renumber(body(items).filter((_, k) => k !== i)))}>×</button>
            </li>
          );
        })}
      </ol>
      <div className="rowline addrow">
        <label className="sr" htmlFor={`ar-${u.id}`}>{t('unit.addReviewer')}</label>
        <select
          id={`ar-${u.id}`}
          className="sel"
          value={add}
          onChange={(e) => {
            const v = e.target.value;
            setAdd('');
            if (v) void put([...body(items), { reviewer_id: v, level: offered[0] || 'masked', step: (items[items.length - 1]?.step || 0) + 1 }]);
          }}
        >
          <option value="">{t('unit.addReviewer')}</option>
          {reviewers.filter((r) => !used.has(r.id)).map((r) => (
            <option key={r.id} value={r.id}>
              {r.label}
              {r.role_label ? `, ${r.role_label}` : ''}
            </option>
          ))}
        </select>
        <SaveNote st={save.st} />
      </div>
    </div>
  );
}
