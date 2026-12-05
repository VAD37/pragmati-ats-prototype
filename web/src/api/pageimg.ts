// Page images of a CV (round 004). One helper for both modes: the recruiter's `GET /api/cvs/{id}/pages/{n}` and the
// reviewer's `GET /api/guest/people/{token}/pages/{n}`. Real mode: the path itself is the image address, a plain <img>
// request that carries the session cookie. Fake mode: the fake server makes a data URL. No download, no file link.
import { FAKE } from './client';
import { reportStatus } from './signout';

export type CvView = 'original' | 'masked';
const enc = encodeURIComponent;

export const cvPagePath = (cvId: string, n: number, view: CvView) => `/api/cvs/${enc(cvId)}/pages/${n}?view=${view}`;
export const guestPagePath = (token: string, n: number) => `/api/guest/people/${enc(token)}/pages/${n}`;

export class PageError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const bag = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' ? Object.fromEntries(Object.entries(v)) : {});
const text = (v: unknown) => (typeof v === 'string' ? v : '');

/** What goes in the `src` of an <img>: an object URL made from the answer (real mode) or a data URL (fake mode).
 *  The answer is read with `fetch` (session cookie included) so a refusal keeps its code: `page_withheld`, `page_pending`, `busy`.
 *  Give an object URL back with `release` when the image goes away. */
export async function pageSrc(path: string): Promise<string> {
  if (FAKE) {
    const fake = await import('../fake/server');
    const r = await fake.handle('GET', path);
    const body = bag(r.body);
    if (r.status === 200 && typeof body.data_url === 'string') return body.data_url;
    const e = bag(body.error);
    throw new PageError(r.status, text(e.code) || 'server_error', text(e.message));
  }
  let res: Response;
  try {
    res = await fetch(path, { headers: { Accept: 'image/png' }, credentials: 'same-origin' });
  } catch {
    throw new PageError(0, 'offline', 'The server is not answering. Check your connection and try again.');
  }
  if (!res.ok) {
    // A guest has no staff session: a 401 on a guest route is the guest page's own business, never a sign-out.
    if (!path.startsWith('/api/guest/')) reportStatus(res.status, path);
    let e: Record<string, unknown> = {};
    try {
      e = bag(bag(await res.json()).error);
    } catch {
      /* not JSON */
    }
    throw new PageError(res.status, text(e.code) || 'server_error', text(e.message));
  }
  return URL.createObjectURL(await res.blob());
}

/** Free the memory of an object URL made by `pageSrc`. */
export const release = (src: string | null) => {
  if (src && src.startsWith('blob:')) URL.revokeObjectURL(src);
};
