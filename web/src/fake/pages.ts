// Fake page images of a CV (round 004): drawn on a canvas, returned in a data URL. Same routes and codes the real server has.
type Reply = { status: number; body: unknown };
const err = (status: number, code: string, message: string): Reply => ({ status, body: { error: { code, message } } });

const W = 900;
const H = 1273;

/** The lines the sample holds for one CV, set across its pages. */
function pageLines(c: any, n: number, total: number): { name: string; contact: string[]; lines: string[] } {
  const name = String(c.card.name);
  const slug = name.normalize('NFD').replace(/[^\w]/g, '').toLowerCase().slice(0, 14) || 'person';
  const contact = [`${slug}@mail.example`, '+84 90 555 01 23', c.person?.sources?.[0]?.name ? '' : ''].filter(Boolean);
  const all: string[] = [];
  if (c.card.title) all.push(`${c.card.title}${c.card.years != null ? `, ${c.card.years} years` : ''}`);
  if (c.card.short_line) all.push(c.card.short_line);
  for (const r of c.roles || []) {
    all.push(`${r.start} to ${r.end}    ${r.title}`, `${r.employer_kind}`);
    for (const x of r.tags || []) all.push(`   - ${x}`);
    all.push('   - Reported to the head of the unit and trained new staff on the procedures.', '   - Kept the files and the records up to date for audit.');
  }
  const per = Math.max(10, Math.ceil(all.length / total));
  return { name, contact: n === 1 ? contact : [], lines: all.slice((n - 1) * per, n * per) };
}

/** What each view hides, the way the real server does it: the AI's view and the anonymous level hide name, email, phone and employer;
 *  the masked level shows the name and hides the email, the phone and the pay. */
type Look = 'original' | 'ai' | 'masked';
const HIDES: Record<Look, string[]> = { original: [], ai: ['name', 'email', 'phone', 'employer'], masked: ['email', 'phone'] };
const MARKS: Record<string, string> = { name: '[NAME]', email: '[EMAIL]', phone: '[PHONE]', employer: '[EMPLOYER]' };

function draw(c: any, n: number, total: number, look: Look): string {
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, W, H);
  const d = pageLines(c, n, total);
  const hides = HIDES[look];
  const hide = (x: number, y: number, w: number, kind: string) => {
    g.fillStyle = '#d9dde2';
    g.fillRect(x - 4, y - 28, w + 8, 38);
    g.fillStyle = '#4a5560';
    g.font = '22px sans-serif';
    g.fillText(MARKS[kind] || '', x + 4, y);
  };
  let y = 90;
  if (n === 1) {
    g.fillStyle = '#18222c';
    g.font = 'bold 44px sans-serif';
    if (hides.includes('name')) hide(70, y, 200, 'name');
    else g.fillText(d.name, 70, y);
    y += 56;
    g.font = '24px sans-serif';
    for (const [i, line] of d.contact.entries()) {
      g.fillStyle = '#18222c';
      const kind = i ? 'phone' : 'email';
      if (hides.includes(kind)) hide(70, y, 180, kind);
      else g.fillText(line, 70, y);
      y += 44;
    }
    g.fillStyle = '#a9b1b9';
    g.fillRect(70, y - 10, W - 140, 3);
    y += 50;
  }
  g.fillStyle = '#26323d';
  for (const line of d.lines) {
    if (y > H - 100) break;
    const head = /^\d{4}|^\d{2}\/\d{4}/.test(line);
    g.font = head ? 'bold 25px sans-serif' : '25px sans-serif';
    if (head && hides.includes('employer')) {
      g.fillText(line.slice(0, 18), 70, y);
      hide(330, y, 170, 'employer');
    } else g.fillText(line.length > 56 ? `${line.slice(0, 55)}...` : line, 70, y);
    y += 40;
  }
  g.fillStyle = '#6b7783';
  g.font = '20px sans-serif';
  g.fillText(`${n} / ${total}`, W / 2 - 20, H - 40);
  return cv.toDataURL('image/png');
}

const busy = new Map<number, number>();
/** GET /api/cvs/{id}/pages/{n}?view=original|masked */
export function cvPage(c: any, n: number, view: string): Reply {
  if (view !== 'original' && view !== 'masked') return err(422, 'bad_request', 'The view is "original" or "masked".');
  if (c.file?.kind !== 'pdf') return err(409, 'no_page_view', 'This file is not a PDF. Read the text instead.');
  const total = c.pages?.length || 1;
  if (!Number.isInteger(n) || n < 1 || n > total) return err(404, 'not_found', 'Nothing found.');
  // Test hooks: `fakePageFail` = a page that will not render, `fakePageHeld` = a page withheld in the identity-hidden view,
  // `fakePageBusy` = a page that answers busy for its first two asks.
  const hook = (k: string) => sessionStorage.getItem(k) === String(n);
  if (hook('fakePageFail')) return err(422, 'page_unreadable', 'This page could not be shown. Try again, or read the text.');
  if (view === 'masked' && hook('fakePageHeld')) return err(403, 'page_withheld', 'This page cannot be shown with identity hidden. Read the text below.');
  if (hook('fakePageBusy') && (busy.set(n, (busy.get(n) || 0) + 1), busy.get(n)! <= 2)) return err(503, 'busy', 'Too many pages are being prepared. Try again in a moment.');
  return { status: 200, body: { data_url: draw(c, n, total, view === 'masked' ? 'ai' : 'original') } };
}

/** The `pages` list a link shows for one person, and the image of one page. `idx` picks the state in the sample. */
const born = new Map<string, number>();
export function guestPages(c: any, token: string, idx: number): { page: number; state: 'ready' | 'pending' | 'withheld' }[] {
  if (c?.file?.kind !== 'pdf') return [];
  const total = c.pages?.length || 1;
  const force = sessionStorage.getItem('fakePages'); // 'ready' | 'pending' | 'withheld' | 'stuck' | 'none'
  if (force === 'none') return [];
  const how = force === 'stuck' ? 'pending' : force || (['ready', 'pending', 'withheld'] as const)[idx % 3];
  if (!born.has(token)) born.set(token, Date.now());
  const waiting = how === 'pending' && (force === 'stuck' || Date.now() - born.get(token)! < 7000);
  return Array.from({ length: total }, (_, i) => ({
    page: i + 1,
    state: how === 'ready' || (how === 'pending' && !waiting) ? 'ready' : how === 'pending' ? 'pending' : i === 0 && total > 1 ? 'ready' : 'withheld',
  }));
}
export function guestPage(c: any, token: string, idx: number, n: number, level: string): Reply {
  const pages = guestPages(c, token, idx);
  const p = pages.find((x) => x.page === n);
  if (!p) return err(404, 'not_found', 'Nothing found.');
  if (p.state === 'pending') return err(409, 'page_pending', 'This page is being prepared. Try again in a moment.');
  if (p.state === 'withheld') return err(403, 'page_withheld', 'This page cannot be shown with identity hidden. Read the text below.');
  return { status: 200, body: { data_url: draw(c, n, pages.length, level === 'masked' ? 'masked' : 'ai') } };
}
