// Shared parts of the story run: browser start, sign-in, API reads through the browser's own session, results.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Browser, BrowserContext, Page } from '../ux/node_modules/playwright/index.js';

export const ROOT = path.resolve(import.meta.dirname, '..', '..');
export const OUT = path.join(ROOT, '.agents', 'local', 'stories');
export const VIEW = { width: 1366, height: 768 };

export type ClientCode = 'carbon' | 'silico' | 'northwind';
export type Client = {
  code: ClientCode; name: string; card: RegExp; fixture: 'bank' | 'silico'; user: string;
  jobFile: string; jobTitle: string; shortlistRoles: string[];
  /** what the "which unit or position" list offers for the story job, a second template job and a third, file job */
  picks: { main: RegExp; tpl: RegExp; file: RegExp };
};
// What the story needs to know about each client. Everything a screen shows comes from the page, not from here.
export const CLIENTS: Client[] = [
  { code: 'carbon', name: 'Carbon Bank', card: /Open Carbon/, fixture: 'bank', user: 'u_cb_recruiter', jobFile: 'cb_ops.txt', jobTitle: 'Payment Operations Specialist', shortlistRoles: ['ops'], picks: { main: /Payment Operations/, tpl: /Teller/, file: /AML/ } },
  { code: 'silico', name: 'Silico', card: /Open Silico/, fixture: 'silico', user: 'u_si_recruiter', jobFile: 'si_frontend_react.txt', jobTitle: 'Senior Frontend Engineer (React)', shortlistRoles: ['frontend'], picks: { main: /US Core Payments/, tpl: /SG Logistics/, file: /EU Fintech/ } },
  { code: 'northwind', name: 'Northwind', card: /Open Northwind/, fixture: 'silico', user: 'u_nw_recruiter', jobFile: 'si_frontend_react.txt', jobTitle: 'Senior Frontend Engineer (React)', shortlistRoles: ['frontend'], picks: { main: /Harbour Street/, tpl: /Mill Lane/, file: /Quayside/ } },
];

export class Skip extends Error {}
/** What a server or a fixture file sends has no fixed shape here: JSON.parse gives each value its type. */
export type Json = ReturnType<typeof JSON.parse>;
/** A refused request: the status and the body the server sent. */
export class ApiError extends Error {
  status = 0;
  body: Json = null;
}
/** The words of anything thrown. */
export const msgOf = (e: unknown): string => (e instanceof Error ? e.message : String(e));

export type Ctx = {
  base: string; client: Client; page: Page; bctx: BrowserContext; browser: Browser;
  runId: string; state: Record<string, Json>;
  shot: (label: string) => Promise<string>;
  api: (method: string, p: string, body?: unknown) => Promise<Json>;
  signIn: () => Promise<void>;
};

export async function loadPlaywright(): Promise<typeof import('../ux/node_modules/playwright/index.js')> {
  const f = path.join(ROOT, 'tests', 'ux', 'node_modules', 'playwright', 'index.mjs');
  return (await import(pathToFileURL(f).href));
}

export const sleep = (ms: number): Promise<void> => new Promise(r => setTimeout(r, ms));

export function fail(msg: string): never { throw new Error(msg); }
export function eq(what: string, got: unknown, want: unknown): void {
  if (got !== want) fail(`${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
}
export function ok(what: string, cond: unknown, detail?: unknown): asserts cond {
  if (!cond) fail(`${what}${detail === undefined ? '' : ': ' + JSON.stringify(detail).slice(0, 160)}`);
}

/** The whole text of the page body, one string. */
export async function bodyText(page: Page): Promise<string> {
  return page.locator('body').innerText();
}

/** Wait until the body text matches; returns the text. Fails with the last text seen. */
export async function waitText(page: Page, re: RegExp, ms = 15000, what = ''): Promise<string> {
  const t0 = Date.now(); let last = '';
  while (Date.now() - t0 < ms) {
    last = await bodyText(page).catch(() => '');
    if (re.test(last)) return last;
    await sleep(300);
  }
  fail(`${what || 'text'} ${re} not on the page after ${Math.round(ms / 1000)} s; page says: ${last.replace(/\s+/g, ' ').slice(-200)}`);
}

export function makeApi(bctx: BrowserContext, base: string) {
  return async (method: string, p: string, body?: unknown): Promise<Json> => {
    const r = await bctx.request.fetch(base + p, {
      method, headers: { 'X-Requested-With': 'app', ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
      ...(body !== undefined ? { data: JSON.stringify(body) } : {}),
    });
    const text = await r.text();
    let out: Json = null;
    try { out = text ? JSON.parse(text) : null; } catch { out = text; }
    if (!r.ok()) { const e = new ApiError(`${method} ${p} -> ${r.status()} ${out?.error ? out.error.code + ': ' + out.error.message : text.slice(0, 100)}`); e.status = r.status(); e.body = out; throw e; }
    return out;
  };
}

export type Row = { client: ClientCode; step: string; status: 'PASS' | 'FAIL' | 'SKIP'; reason: string; shot: string; base: string; at: string; ms: number };
export const RESULTS = path.join(OUT, 'results.json');
export function readResults(): { rows: Row[] } {
  try { return JSON.parse(fs.readFileSync(RESULTS, 'utf8')); } catch { return { rows: [] }; }
}
export function saveRow(row: Row): void {
  fs.mkdirSync(OUT, { recursive: true });
  const cur = readResults();
  cur.rows = cur.rows.filter(r => !(r.client === row.client && r.step === row.step && r.base === row.base));
  cur.rows.push(row);
  fs.writeFileSync(RESULTS, JSON.stringify(cur, null, 1));
}

/** Debug aid: write what the page says to .agents/local/stories/dump.txt. */
export async function dump(page: Page, label = ''): Promise<void> {
  const t = await bodyText(page).catch(() => '');
  const b = await page.getByRole('button').allInnerTexts().catch(() => []);
  const l = await page.getByRole('link').evaluateAll(els => els.map(e => `${(e.textContent ?? '').trim().slice(0, 40)} -> ${e.getAttribute('href')}`)).catch(() => []);
  fs.writeFileSync(path.join(OUT, 'dump.txt'), `== ${label} ${page.url()}\n${t}\nBUTTONS ${JSON.stringify(b)}\nLINKS ${JSON.stringify(l)}\n`);
}

/** The story job of this client: the one step 1 made in this run, else the newest confirmed "Story" job. */
export async function storyJob(c: Ctx): Promise<{ id: string; title: string }> {
  if (c.state.jobId) return { id: c.state.jobId, title: c.state.jobTitle};
  const list = (await c.api('GET', '/api/jobs?limit=100')).items;
  const j = list.find((x: Json) => /^Story /.test(x.title) && x.status === 'confirmed' && !/same text again|from file|long CV/.test(x.title));
  if (!j) fail('no story job: run step 1 first');
  c.state.jobId = j.id; c.state.jobTitle = j.title;
  return { id: j.id, title: j.title };
}

/** Every item of a list route, page after page (a page holds 200 at most). */
export async function allItems(c: Ctx, p: string): Promise<Json[]> {
  const out: Json[] = [];
  for (let off = 0; ; off += 200) {
    const r = await c.api('GET', `${p}${p.includes('?') ? '&' : '?'}limit=200&offset=${off}`);
    out.push(...r.items);
    if (off + 200 >= r.total || r.items.length === 0) return out;
  }
}
