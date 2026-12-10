import { useEffect, useState } from 'react';
import { t } from '../i18n';

export function PublicTelemetryLink() {
  const [available, setAvailable] = useState(false);
  useEffect(() => {
    const abort = new AbortController();
    async function check() {
      try {
        const response = await fetch('/telemetry/availability.json', {
          signal: abort.signal, credentials: 'omit', headers: { Accept: 'application/json' },
        });
        if (response.ok && response.headers.get('content-type')?.includes('application/json')) {
          const result = await response.json();
          if (!abort.signal.aborted) setAvailable(result.available === true);
        }
      } catch { /* The dashboard is optional on local deployments. */ }
    }
    void check();
    return () => abort.abort();
  }, []);
  return available ? <a href="/telemetry/">{t('insp.public')}</a> : null;
}
