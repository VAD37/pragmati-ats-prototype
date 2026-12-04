// Shared by wire-share.mjs and wire-rest.mjs: the browser, the counters, the typed helpers.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const { chromium } = createRequire(join(root, 'tests', 'ux', 'package.json'))('playwright');
export const out = join(root, '.agents', 'local', 'wire');
mkdirSync(out, { recursive: true });

/** @typedef {any} Json  A parsed server answer: the walks read it by field name. */
/** @typedef {any} Page  Playwright is installed under tests/ux only, so the root type check cannot see its types. */
/** @typedef {any} Ctx */
/** @typedef {any} Browser */

export const args = process.argv.slice(2);
export const BASE = (args.find((a) => /^https?:/.test(a)) || 'http://localhost:8080').replace(/\/$/, '');
/** @param {string} n  @returns {string | null} */
export const opt = (n) => { const i = args.indexOf(n); return i >= 0 ? (args[i + 1] ?? null) : null; };

export const tally = { ok: 0, failed: 0 };
/** @param {unknown} ok @param {string} msg */
export const log = (ok, msg) => { console.log(ok ? '  ok  ' : '  FAIL', msg); if (ok) tally.ok++; else tally.failed++; };
/** @param {number} ms */
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** An English and a Vietnamese form of a button's words, as one pattern. @param {string} en @param {string} vi */
export const re = (en, vi) => new RegExp(`${en}|${vi}`, 'i');
export class Stop extends Error {}

/**
 * The server through the browser context's own cookies.
 * @param {Ctx} ctx
 * @returns {(m: string, path: string, body?: unknown) => Promise<{status: number, body: Json}>}
 */
export const makeApi = (ctx) => async (m, path, body) => {
  const r = await ctx.request.fetch(BASE + path, { method: m, headers: { 'X-Requested-With': 'app', 'content-type': 'application/json' }, data: body ? JSON.stringify(body) : undefined });
  let j = null;
  try { j = JSON.parse(await r.text()); } catch { j = null; }
  return { status: r.status(), body: j };
};

/** No sideways scroll and no text under 14 px on the page now. @param {Page} p */
export const smallProblems = (p) => p.evaluate(() => ({
  wide: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
  tiny: [...document.querySelectorAll('body *')]
    .filter((e) => e instanceof HTMLElement && e.offsetParent && [...e.childNodes].some((c) => c.nodeType === 3 && (c.textContent || '').trim()) && parseFloat(getComputedStyle(e).fontSize) < 14)
    .map((e) => (e.textContent || '').trim().slice(0, 24))
    .slice(0, 3),
}));

/** A context with the theme and the language set. @param {Browser} browser @param {string} theme @param {string} lang @param {{width: number, height: number}} [vp] */
export const newCtx = async (browser, theme, lang, vp = { width: 1366, height: 768 }) => {
  const ctx = await browser.newContext({ viewport: vp });
  await ctx.addInitScript((/** @type {string[]} */ [th, l]) => { try { localStorage.setItem('theme', th ?? ''); localStorage.setItem('lang', l ?? ''); } catch { /* about:blank has no storage */ } }, [theme, lang]);
  return ctx;
};

/** One flow's recorder: need() stops the flow, expect() only records. @param {Page} p @param {string} tag */
export const recorder = (p, tag) => {
  /** @param {string} m */
  const L = (m) => `${tag}: ${m}`;
  /** @param {string} n */
  const shot = (n) => p.screenshot({ path: join(out, `${tag}-${n}.png`) }).catch(() => {});
  /** @template T @param {string} what @param {() => Promise<T>} fn @returns {Promise<T>} */
  const need = async (what, fn) => {
    try { const v = await fn(); log(true, L(what)); return v; } catch (e) {
      log(false, L(`${what} :: ${String(e instanceof Error ? e.message : e).split('\n')[0]?.slice(0, 220)}`));
      await shot('fail-' + what.replace(/\W+/g, '-').slice(0, 30));
      throw new Stop();
    }
  };
  /** @param {unknown} ok @param {string} what */
  const expect = (ok, what) => { log(!!ok, L(what)); return !!ok; };
  /** @param {string} n */
  const small = async (n) => {
    const r = await smallProblems(p);
    expect(!r.wide && r.tiny.length === 0, `${n}: no sideways scroll, no text under 14 px${r.tiny.length ? ' [' + r.tiny.join(' | ') + ']' : ''}`);
  };
  /** @param {unknown} e */
  const unexpected = async (e) => {
    if (e instanceof Stop) return;
    log(false, L('unexpected: ' + String(e instanceof Error ? e.message : e).split('\n')[0]));
    await shot('fail-unexpected');
  };
  return { L, shot, need, expect, small, unexpected };
};

/** The page errors and 5xx answers a browser saw. @param {Page} p @returns {string[]} */
export const watch = (p) => {
  /** @type {string[]} */
  const errs = [];
  p.on('pageerror', (/** @type {Error} */ e) => errs.push(e.message));
  p.on('console', (/** @type {any} */ m) => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errs.push(m.text()); });
  p.on('response', (/** @type {any} */ r) => { if (r.url().includes('/api/') && r.status() >= 500) errs.push(`${r.status()} ${r.url()}`); });
  return errs;
};

/** The `items` of a list answer. @param {{body: Json}} r @returns {Json[]} */
export const items = (r) => r.body?.items ?? [];
/** A value that must be there. @template T @param {T | undefined | null} x @returns {T} */
export const must = (x) => { if (x == null) throw new Error('missing'); return x; };
/** The last part of a link's address: its code. @param {string} url */
export const codeOf = (url) => must(url.split(/[#/]/).filter(Boolean).pop());
