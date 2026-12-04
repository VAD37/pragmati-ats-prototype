import { t } from '../i18n';
import { day } from './kit';

/** Where a consent time came from (api.md, uploads): the caller named it, the source's default, or nobody. */
export type ConsentBasis = 'stated' | 'source_default' | 'not_stated';

/** One plain phrase for a consent time. A null time, or a basis of not_stated, reads "consent not stated". */
export function consentText(at: string | null | undefined, basis?: ConsentBasis | null): string {
  if (!at || basis === 'not_stated') return t('cons.not_stated');
  return t(basis === 'source_default' ? 'cons.source_default' : 'cons.stated', { day: day(at) });
}
