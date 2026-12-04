import type { AiRun } from '../api/aicalls';
import { t } from '../i18n';

/** "Mock" or "Real" in a plain chip with the model beside it, so canned replies are never taken for real scoring. Nothing when the server says nothing. */
export function AiMode({ ai, label }: { ai: AiRun | null | undefined; label?: boolean }) {
  if (!ai || !ai.mode) return null;
  const word = ai.mode === 'real' ? t('aimode.real') : t('aimode.mock');
  return (
    <span className="aimode" title={ai.mode === 'real' ? t('aimode.realHint') : t('aimode.mockHint')}>
      {label && <span className="hint">{t('aimode.label')}</span>}
      <span className={`chip aimode-${ai.mode}`}>{word}</span>
      {ai.model && <span className="hint">{ai.model}</span>}
    </span>
  );
}
