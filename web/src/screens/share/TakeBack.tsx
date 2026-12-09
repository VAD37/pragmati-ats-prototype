import { useState } from 'react';
import { share, type LinkRow } from '../../api/share';
import { t } from '../../i18n';
import { Dialog, toast } from '../../ui/kit';
import { msg } from './words';

/** "Take back this link?": names who loses access and that answers already given stay. The danger button is the last one. */
export function TakeBack({ link, onClose, onDone }: { link: LinkRow; onClose: () => void; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const name = link.reviewer.label.split(',')[0] || link.reviewer.label;
  return (
    <Dialog
      title={t('lk.takeBackTitle')}
      onClose={onClose}
      modal={busy}
      footer={
        <>
          <button className="btn ghost" onClick={onClose} disabled={busy}>
            {t('common.cancel')}
          </button>
          <button
            className="btn danger"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setError(null);
              try {
                await share.takeBack(link.id);
                toast(t('lk.takenBack'));
                onDone();
              } catch (e) {
                setError(msg(e));
                setBusy(false);
              }
            }}
          >
            {t('lk.takeBack')}
          </button>
        </>
      }
    >
      <p>{t('lk.takeBackBody', { name })}</p>
      <p className="hint" style={{ marginTop: 8 }}>
        {link.job.title}
      </p>
      {error && (
        <p className="field-msg bad" role="alert">
          {error}
        </p>
      )}
    </Dialog>
  );
}
