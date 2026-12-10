import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, HttpError } from '../../api/client';
import type { RunItem } from '../../api/types';
import { isKey, t } from '../../i18n';
import { useMe } from '../../session';

export function FileTriage({ runId, item, reload }: { runId: string; item: RunItem; reload: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const limit = useMe().client.upload_limits?.file_mb;
  const key = `fileReason.${item.fail_code}`;
  const reason = isKey(key) && (item.fail_code !== 'file_too_large' || limit)
    ? t(key, { mb: limit ?? '' }) : item.message || t('run.reasonUnknown');

  async function mark(action: 'ignore' | 'report') {
    setBusy(true);
    setError('');
    try {
      await api.triageItem(runId, item.no, action);
      reload();
    } catch (e) {
      setError(e instanceof HttpError ? e.message : t('common.notSaved'));
    } finally {
      setBusy(false);
    }
  }

  return <>
    <div>{reason}</div>
    {item.original_stored != null && <small>{t(item.original_stored ? 'run.originalKept' : 'run.originalAbsent')}</small>}
    <div className="row wrap" style={{ marginTop: 4 }}>
      {item.ignored ? <span>{t('run.fileIgnored')}</span> : <button className="linkbtn" disabled={busy} onClick={() => void mark('ignore')}>{t('run.ignoreFile')}</button>}
      {item.reported ? <Link to={`/activity?run=${runId}`}>{t('run.fileReported')}</Link> : <button className="linkbtn" disabled={busy} onClick={() => void mark('report')}>{t('run.reportFile')}</button>}
    </div>
    {error && <div className="field-msg bad" role="alert">{error}</div>}
  </>;
}
