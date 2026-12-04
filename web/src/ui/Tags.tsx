import { useEffect, useState } from 'react';
import { api, HttpError } from '../api/client';
import { calls } from '../api/calls';
import type { Named } from '../api/types';
import { t } from '../i18n';
import { Dialog, toast } from './kit';
import { TagPicker } from './TagPicker';

/** Tags on one CV or one job: remove a chip, or type to find or make a tag (DONE 72). Tags are kept for one unit. */
export function TagsDialog({ kind, id, name, initial, unitId, onClose, onSaved }: { kind: 'cvs' | 'jobs'; id: string; name: string; initial: Named[]; unitId?: string; onClose: () => void; onSaved: (items: Named[]) => void }) {
  const [all, setAll] = useState<Named[]>([]);
  const [on, setOn] = useState<Named[]>(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    api.tags().then((d) => setAll(d.items), () => setAll([]));
  }, []);
  const add = (x: Named) => setOn((xs) => (xs.some((y) => y.id === x.id) ? xs : [...xs, x]));
  const make = async (nm: string) => {
    setError(null);
    try {
      const x = await calls.makeTag(nm);
      setAll((xs) => [...xs, x]);
      add(x);
    } catch (e) {
      setError(e instanceof HttpError ? e.message : t('common.notSaved'));
    }
  };
  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await calls.setTags(kind, id, on.map((x) => x.id), unitId);
      toast(t('tags.saved', { name }));
      onSaved(r.items);
    } catch (e) {
      setError(e instanceof HttpError ? e.message : t('common.notSaved'));
      setBusy(false);
    }
  };
  return (
    <Dialog
      title={t('tags.title', { name })}
      onClose={onClose}
      footer={
        <>
          <button className="btn ghost" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button className="btn primary" onClick={save} disabled={busy}>
            {busy ? t('common.saving') : t('common.save')}
          </button>
        </>
      }
    >
      <div className="row wrap" style={{ gap: 6, marginBottom: 10, minHeight: 28 }}>
        {on.length ? (
          on.map((x) => (
            <span key={x.id} className="chip on">
              {x.name}
              <button type="button" className="chip-x" aria-label={t('tags.remove', { name: x.name })} onClick={() => setOn((xs) => xs.filter((y) => y.id !== x.id))}>
                ×
              </button>
            </span>
          ))
        ) : (
          <span className="hint">{t(kind === 'jobs' ? 'tags.noneOnJob' : 'tags.noneOn')}</span>
        )}
      </div>
      <TagPicker tags={all} skip={new Set(on.map((x) => x.id))} onPick={add} onCreate={make} label={t('tags.add')} autoFocus />
      <p className="hint" style={{ marginTop: 8 }}>
        {t('tags.hint', { n: all.length })}
      </p>
      {error && (
        <div className="field-msg bad" role="alert">
          {error}
        </div>
      )}
    </Dialog>
  );
}
