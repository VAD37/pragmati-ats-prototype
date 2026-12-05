// Page images of a CV (round 004). One helper for both modes: the recruiter's `GET /api/cvs/{id}/pages/{n}` and the
// reviewer's `GET /api/guest/people/{token}/pages/{n}`. Real mode: the path itself is the image address, a plain <img>
// request that carries the session cookie. Fake mode: the fake server makes a data URL. No download, no file link.
import { FAKE } from './client';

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

/** What goes in the `src` of an <img>. Resolves at once in real mode; in fake mode when the fake page is drawn. */
export async function pageSrc(path: string): Promise<string> {
  if (!FAKE) return path;
  const fake = await import('../fake/server');
  const r = await fake.handle('GET', path);
  const body = r.body && typeof r.body === 'object' ? Object.fromEntries(Object.entries(r.body)) : {};
  if (r.status === 200 && typeof body.data_url === 'string') return body.data_url;
  const e = body.error && typeof body.error === 'object' ? Object.fromEntries(Object.entries(body.error)) : {};
  throw new PageError(r.status, typeof e.code === 'string' ? e.code : 'server_error', typeof e.message === 'string' ? e.message : '');
}
