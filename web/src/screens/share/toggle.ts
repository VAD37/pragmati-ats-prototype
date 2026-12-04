import type { ApplicationRow } from '../../api/types';

/** Puts one person on the shortlist or takes them off (api.md, step 12). The screens' code loads on first use. */
export async function setShortlist(row: ApplicationRow, on: boolean): Promise<ApplicationRow> {
  const { share } = await import('../../api/share');
  return share.setShortlist(row.id, on);
}
