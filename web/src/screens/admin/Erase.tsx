import { useState } from 'react';
import { Link } from 'react-router-dom';
import { admin, type Receipt } from '../../api/admin';
import { Dialog } from '../../ui/kit';
import { t } from '../../i18n';
import { useSave } from '../settings/parts';

// Step 17: erase one person on that person's request. Open to every signed-in user (DONE 68); each erase writes an event
// naming who did it. The dialog says plainly what will be gone and what stays (a receipt with numbers only).

export function EraseButton({ personId, name, onDone }: { personId: string; name: string; onDone?: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="btn small danger" onClick={() => setOpen(true)}>
        {t('erase.button')}
      </button>
      {open && <EraseDialog personId={personId} name={name} onClose={() => setOpen(false)} onDone={onDone} />}
    </>
  );
}

function EraseDialog({ personId, name, onClose, onDone }: { personId: string; name: string; onClose: () => void; onDone?: () => void }) {
  const { st, run } = useSave();
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  if (receipt) {
    return (
      <Dialog
        title={t('erase.doneTitle')}
        onClose={() => (onClose(), onDone?.())}
        footer={
          <>
            <Link className="btn" to="/erasures" onClick={() => (onClose(), onDone?.())}>
              {t('erase.seeReceipts')}
            </Link>
            <button className="btn primary" onClick={() => (onClose(), onDone?.())}>
              {t('common.close')}
            </button>
          </>
        }
      >
        <p>{t('erase.doneBody')}</p>
        <ReceiptCounts counts={receipt.counts} />
      </Dialog>
    );
  }
  return (
    <Dialog
      title={t('erase.title', { name })}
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
              const r = await run(() => admin.erase(personId));
              if (r) setReceipt(r.receipt);
            }}
          >
            {st.s === 'saving' ? t('common.saving') : t('erase.confirm')}
          </button>
        </>
      }
    >
      <p>{t('erase.lede', { name })}</p>
      <ul className="erase-list">
        <li>{t('erase.l1')}</li>
        <li>{t('erase.l2')}</li>
        <li>{t('erase.l3')}</li>
        <li>{t('erase.l4')}</li>
        <li>{t('erase.l5')}</li>
      </ul>
      <p>
        <b>{t('erase.stays')}</b>
      </p>
      <p>{t('erase.noUndo')}</p>
      {st.s === 'error' && (
        <p className="field-msg bad" role="alert">
          {st.msg}
        </p>
      )}
    </Dialog>
  );
}

// What a receipt counts: a number per table, the matches replaced in other people's rows, and a few totals. A table with no word
// here shows under its own name. Numbers only: a receipt never holds a name.
const TABLE_WORDS = ['persons', 'cvs', 'cv_files', 'cv_text_lines', 'search_entries', 'ai_results', 'applications', 'notes', 'reasons', 'comments'] as const;
const tableWord = (k: string) => (TABLE_WORDS.includes(k as (typeof TABLE_WORDS)[number]) ? t(`erase.table.${k}` as 'erase.table.cvs') : (k.split('.').pop() || k).replace(/_/g, ' '));

export function ReceiptCounts({ counts }: { counts: Receipt['counts'] }) {
  const group = (title: string, m?: Record<string, number>) =>
    m && Object.keys(m).length ? (
      <div key={title}>
        <h3 style={{ margin: '10px 0 4px' }}>{title}</h3>
        <dl className="receipt-counts">
          {Object.entries(m).map(([k, n]) => (
            <div key={k}>
              <dt>{tableWord(k)}</dt>
              <dd>{n.toLocaleString()}</dd>
            </div>
          ))}
        </dl>
      </div>
    ) : null;
  const totals: [string, number | undefined][] = [
    [t('erase.rows'), counts.rows],
    [t('erase.unlinked'), counts.run_items_unlinked],
    [t('erase.work'), counts.work_removed],
    [t('erase.waiting'), counts.uploads_waiting],
  ];
  return (
    <>
      {group(t('erase.tables'), counts.tables)}
      {group(t('erase.others'), counts.erased_in_other_rows)}
      <dl className="receipt-counts" style={{ marginTop: 10 }}>
        {totals.filter(([, n]) => n !== undefined).map(([k, n]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{Number(n).toLocaleString()}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}
